// Server-side core: project folders, settings and background jobs. The agents are in src/lib/agents/agents.ts.
import { checkStopped, endOnStop, isStopped, Stopped, withStop } from "./stop";
import { dir, PROJECTS, readJSON, ROOT, STORY, writeJSON } from "./paths";
import { saveJob, storedJob } from "../projects/projectStore";
import { selectedValues } from "../styles/lookBrief";
import { defaultCaptions, isCaptionSize, isCaptionFont, type Captions } from "../styles/lookProfile";
import { normaliseLook, type Look } from "../styles/look";
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { type Agent, type SavedAgents, agents, isAgent } from "../agents/chat";
export {
  SCRIPT_MODEL,
  CLAUDE_MODEL,
  CLAUDE_MODELS,
  CLAUDE_EFFORTS,
  CODEX_MODELS,
  CODEX_EFFORTS,
  codexEffortFor,
} from "../agents/chat";

export { dir, PROJECTS, readJSON, ROOT, STORY, writeJSON };

export type AgentSession = { agent: Agent; id: string };
export type Project = {
  id: string;
  title: string;
  topic: string;
  pasted?: boolean;
  style: string;
  seconds: number;
  notes?: string;
  styleNotes?: string;
  editNotes?: string;
  sceneSession?: string | AgentSession; // style "custom" = no preset, only notes and refs/ images
  // animation brief: styleNotes = Style, setting = Setting, editNotes = Story
  setting?: string;
  format?: "shorts" | "long";
  wpm?: number;
  manual?: boolean;
  depth?: "lite" | "fast" | "thorough";
  method?: string;
  captions?: CaptionStyle;
  music?: import("../sound/music").Music;
  stale?: { voice?: boolean; scene?: boolean; effects?: boolean; video?: boolean; video4k?: boolean };
  cinematic?: boolean;
  effectsCleared?: boolean;
  sfxDeleted?: string[]; // movement ids muted by deleting their clips
  sfx?: import("../sound/sfx").Sfx[]; // sound effects (src/lib/sound/sfx.ts), optional
  levels?: Partial<import("../sound/mix").Levels>;
  voiceLufs?: { mtime: number; lufs: number }; // sound levels (src/lib/sound/mix.ts)   // background music (src/lib/sound/music.ts)   // manual: an empty starter scene, built up in editor chat
  created: string;
  stage?: "new" | "script" | "voice" | "scene" | "render" | "done";
  look?: Look;
  suggestedStyle?: boolean;
  remixSuggestions?: import("../projects/createFlow").RemixSuggestions;
  captionsBeforeLook?: CaptionStyle | null;
  sample?: boolean; // came with the app (src/lib/projects/samples.ts): listed under Samples, not under Animations
  baseVideo?: string; // another video whose finished scene this one builds on (Review & look step)
};
export type Job = {
  agent?: Agent;
  quality?: "1080p" | "4k";
  kind: string;
  status: "running" | "done" | "error";
  step: string;
  log: string[];
  error?: string;
  stopped?: boolean; // by the user, with the Stop button: status is "error"
  started: string;
};

export const frameOf = (p: Pick<Project, "format">) =>
  p.format === "long" ? { W: 1920, H: 1080 } : { W: 1080, H: 1920 };
export { getProject, listProjects, recordSpend, saveProject, spendsOf, type Spend } from "../projects/projectStore";

// ---- settings (ElevenLabs key etc.), kept out of git in settings.local.json
const settingsFile = () => process.env.APP_SETTINGS ?? path.join(ROOT, "settings.local.json");
export const isReviewRounds = (value: unknown): value is 1 | 2 => value === 1 || value === 2;
export type Settings = SavedAgents & {
  reviewRounds?: 1 | 2;
  soundSource?: import("../sound/soundSources").SoundPreference;
  defaultAgent?: Agent;
  elevenKey?: string;
  voiceId?: string;
  voiceName?: string;
  elevenModel?: string;
};
export const getSettings = () => readJSON<Settings>(settingsFile(), {});
// owner-only file (the ElevenLabs key is plain text in it; chmod is a no-op on Windows, where the user profile protects it)
export const saveSettings = (s: Settings) => {
  writeJSON(settingsFile(), s);
  try {
    fs.chmodSync(settingsFile(), 0o600);
  } catch {
    /* not supported */
  }
};

// ---- jobs: survive Next's module reloads in dev by living on globalThis
const g = globalThis as unknown as { __jobs?: Map<string, Job>; __stops?: Map<string, AbortController> };
const jobs = (g.__jobs ??= new Map());
const stops = (g.__stops ??= new Map());
// not in memory but "running" in the database = the app was closed mid-job: report it as interrupted so the user can retry
export const getJob = (id: string): Job | null => {
  const j = jobs.get(id) ?? storedJob(id);
  return j && !jobs.has(id) && j.status === "running"
    ? { ...j, status: "error", error: "Interrupted: the app was closed while this was running. Press Try again." }
    : j;
};

// Pin the choice across subsequent agent turns, including repairs and audio helpers.
const jobAgent = new AsyncLocalStorage<Agent>();
export function startJob(
  id: string,
  kind: string,
  run: (log: (s: string) => void, step: (s: string) => void) => Promise<void>,
  agent = defaultAgent(),
) {
  if (jobs.get(id)?.status === "running") throw new Error("A job is already running for this project.");
  const job: Job = { agent, kind, status: "running", step: "starting", log: [], started: new Date().toISOString() };
  jobs.set(id, job);
  const stop = new AbortController();
  stops.set(id, stop);
  const persist = () => saveJob(id, job);
  persist();
  const log = (s: string) => {
    job.log.push(s);
    if (job.log.length > 500) job.log.splice(0, 100);
    fs.appendFileSync(path.join(dir(id), "jobs.log"), s + "\n");
  };
  const step = (s: string) => {
    if (stop.signal.aborted) throw new Stopped();
    job.step = s;
    log(`== ${s}`);
    persist();
  };
  withStop(stop.signal, () => jobAgent.run(agent, async () => run(log, step)))
    .then(
      () => {
        job.status = "done";
        job.step = "done";
        persist();
      },
      (e) => {
        job.status = "error";
        job.stopped = stop.signal.aborted;
        job.error = job.stopped ? new Stopped().message : String(e?.message ?? e);
        log(job.stopped ? job.error : "ERROR: " + job.error);
        persist();
      },
    )
    .finally(() => stops.delete(id));
  return job;
}

/** false: nothing was running. The job itself ends a moment later, when its programs are closed and its files are back. */
export function stopJob(id: string) {
  const stop = stops.get(id);
  stop?.abort();
  return !!stop;
}

export function defaultAgent(s = getSettings()): Agent {
  return jobAgent.getStore() ?? (isAgent(s.defaultAgent) ? s.defaultAgent : "claude");
}
export const defaultAgentName = () => agents[defaultAgent()];

// python: python3 on macOS/Linux, often "py -3" or "python" on Windows. UTF-8 forced (Windows defaults to cp1252).
let py: string[] | null = null;
export function python(): string[] {
  if (py) return py;
  for (const c of [["python3"], ["py", "-3"], ["python"]]) {
    try {
      if (
        execFileSync(c[0], [...c.slice(1), "-c", "import sys; print(sys.version_info[0])"], {
          encoding: "utf8",
        }).trim() === "3"
      )
        return (py = c);
    } catch {
      /* try next */
    }
  }
  throw new Error("Python 3 not found. Install it from python.org (tick 'Add to PATH') and restart the app.");
}
export const runPy = (args: string[], cwd: string) => {
  const [cmd, ...pre] = python();
  return run(cmd, [...pre, ...args], cwd);
};
export function run(cmd: string, args: string[], cwd: string): Promise<{ code: number; out: string }> {
  return new Promise((resolve, reject) => {
    checkStopped();
    endOnStop(
      execFile(
        cmd,
        args,
        { cwd, maxBuffer: 1 << 26, env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" } },
        (e, stdout, stderr) =>
          isStopped()
            ? reject(new Stopped())
            : resolve({
                code: e ? (typeof e.code === "number" ? e.code : 1) : 0,
                out: String(stdout) + String(stderr),
              }),
      ),
    );
  });
}

export function slug(s: string) {
  const base =
    s
      .toLowerCase()
      .replace(/\u0131/g, "i")
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 40) || "video";
  let id = base,
    n = 2;
  while (fs.existsSync(path.join(PROJECTS, id))) id = `${base}-${n++}`;
  return id;
}

// Caption look for one video, applied when its scene page is served (editor preview and render alike): no rebuild needed
// lower: above the bottom 35 % that Reels / Shorts cover with their text; bottom: under that text (for other platforms)
export const CAPTION_POS = { top: 0.2, middle: 0.5, lower: 0.62, bottom: 0.86 } as const;
export type CaptionStyle = Captions;
export function captionStyle(x: unknown): CaptionStyle | undefined {
  const c = x as Partial<CaptionStyle> | null;
  if (!c || typeof c !== "object" || Array.isArray(c)) return undefined;
  return {
    on: c.on !== false,
    pos: typeof c.pos === "string" && Object.hasOwn(CAPTION_POS, c.pos) ? c.pos : defaultCaptions.pos,
    color: typeof c.color === "string" && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : defaultCaptions.color,
    ...(isCaptionSize(c.size) && { size: c.size }),
    ...(isCaptionFont(c.font) && { font: c.font }),
  };
}

// The editor, renderer and standalone player all initialise the same kit globals.
/** open fonts for the ones this computer lacks; runs before the scene's own module. An import, not src: only then does the
    sandboxed page name itself in the request, which proxy.ts asks for */
export const FONTS = `<script type="module">import "kit/fonts.js";</script>`;

export function sceneGlobals(captions: unknown, map: unknown, edits?: unknown) {
  const c = captionStyle(captions);
  const js =
    (c
      ? `window.CAPTION_STYLE = ${JSON.stringify({ on: c.on, y: CAPTION_POS[c.pos], color: c.color, font: c.font, size: c.size })};`
      : "") +
    (Array.isArray(map) ? `window.TIMEWARP = ${JSON.stringify(map)};` : "") +
    (edits ? `window.CAPTION_EDITS = ${JSON.stringify(edits)};` : "");
  return js ? `<script>${js.replaceAll("<", "\\u003c")}</script>` : "";
}

// A disabled category restores the target's own caption settings, even after
// Create saved a different selection. Only the runtime fields go to the player.
export function applyLookCaptions(p: Project) {
  const captions = selectedValues(normaliseLook(p)).captions;
  if (captions) {
    if (p.captionsBeforeLook === undefined) p.captionsBeforeLook = p.captions ?? null;
    p.captions = captionStyle(captions);
  } else if (p.captionsBeforeLook !== undefined) {
    p.captions = p.captionsBeforeLook ?? undefined;
    delete p.captionsBeforeLook;
  }
}

export function editProjectCaptions(p: Project, input: unknown) {
  const next = captionStyle(input);
  // Older editors send only visibility, position and colour. Keep the last
  // approved face if an edit contains no usable font.
  if (next && !next.font && isCaptionFont(p.captions?.font)) next.font = p.captions.font;
  p.captions = next;
  const look = normaliseLook(p);
  const current = selectedValues(look).captions;
  if (!current || !p.captions) return;
  const captions = { ...current, ...p.captions };
  if (look.source === "remix") look.overrides = { ...look.overrides, captions };
  if (look.source === "saved" && look.profile) look.profile.captions = captions;
  p.captionsBeforeLook = p.captions;
}
