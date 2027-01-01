import { checkStopped } from "../core/stop";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { dir, getProject, readJSON, saveProject, startJob, type Project } from "../core/server";
import { putRecord, recordOf } from "./projectStore";
import { hasScene, sceneTiming } from "../scene/sceneVersions";
import { freshVideos } from "./createFlow";
import { pendingCues } from "../sound/soundSync";

export function stepState(p: Project) {
  const d = dir(p.id);
  const time = (name: string) => fs.statSync(path.join(d, name), { throwIfNoEntry: false })?.mtimeMs ?? 0;
  const voice = time("audio/voice.wav"),
    text = time("narration.txt");
  const narration = text ? fs.readFileSync(path.join(d, "narration.txt"), "utf8") : "";
  const timing = !!time("scene/words.js") && !!readJSON<unknown[]>(path.join(d, "words.json"), []).length;
  const voiceStale = !!(voice || timing) && (!!p.stale?.voice || text > (voice || time("words.json")));
  return { narration, timing, voiceStale, voice: !!voice, scene: hasScene(p.id) };
}

export function stepProblem(p: Project, action: string, body: Record<string, unknown>) {
  const { narration, timing, voiceStale, voice, scene } = stepState(p);
  if (["voice", "build", "scene", "reading"].includes(action) && !narration.trim()) return "Write the narration first.";
  if (action === "scene" && !timing) return "Make the voice first.";
  if (["sfx", "render", "export", "improve", "chat", "lines"].includes(action) && !scene)
    return "Build the scenes first.";
  if (action === "sfx" && !timing) return "Make the voice first.";
  if (
    voiceStale &&
    (["scene", "sfx", "render", "export"].includes(action) ||
      (action === "voice" && Array.isArray(body.only) && body.only.length))
  )
    return "The narration changed. Make the whole voice again first.";
  if (action === "sfx") {
    if (p.stale?.scene) return "Rebuild the scenes for the new narration first.";
    const { audio } = sceneTiming(p.id);
    if (audio && !pendingCues(audio, p.sfx ?? [], p.sfxDeleted).length)
      return "No automatic cues left. Undo the removal or ask in chat to add a sound.";
  }
  if (
    body.confirmed !== true &&
    ((action === "script" && narration.trim()) ||
      (action === "voice" && voice) ||
      (["scene", "build"].includes(action) && scene) ||
      action === "lines" ||
      (["music", "music-upload"].includes(action) && p.music?.file) ||
      (action === "music-options" && body.remove) ||
      (action === "sfx-options" && body.clear) ||
      (action === "sfx" && p.sfx?.length))
  )
    return "Confirm the replacement or removal first.";
}

/** in a list of files to put back: the video's record in the database */
export const RECORD = "record";

// Keep the previous files playable after an exception. Logs and usage always
// survive. Use a private temporary directory outside the agent's workspace.
export async function withRollback<T>(id: string, names: string[], work: () => Promise<T>) {
  if (!names.length) return work();
  const root = dir(id);
  if (fs.realpathSync(root) !== root) throw new Error("Linked project folders are not supported.");
  const backup = fs.mkdtempSync(path.join(os.tmpdir(), "studio-step-"));
  const copy = (from: string, to: string) =>
    fs.cpSync(from, to, {
      recursive: true,
      preserveTimestamps: true,
      verbatimSymlinks: true,
      mode: fs.constants.COPYFILE_FICLONE,
    });
  const record = names.includes(RECORD) ? recordOf(id) : undefined;
  let restored = true;
  try {
    for (const name of names) {
      const file = path.join(root, name);
      if (fs.lstatSync(file, { throwIfNoEntry: false })) copy(file, path.join(backup, name));
    }
    try {
      return await work();
    } catch (error) {
      restored = false;
      for (const name of names) {
        const saved = path.join(backup, name);
        fs.rmSync(path.join(root, name), { force: true, recursive: true });
        if (fs.lstatSync(saved, { throwIfNoEntry: false })) copy(saved, path.join(root, name));
      }
      if (record) putRecord(id, record);
      restored = true;
      throw error;
    }
  } finally {
    if (restored) fs.rmSync(backup, { recursive: true, force: true });
  }
}

export function videoFiles(p: Project) {
  const hd = fs.statSync(path.join(dir(p.id), "output.mp4"), { throwIfNoEntry: false }),
    k4 = fs.statSync(path.join(dir(p.id), "output-4k.mp4"), { throwIfNoEntry: false }),
    video4kNewer = !!k4 && (!hd || k4.mtimeMs > hd.mtimeMs);
  // Older projects had one mark. Only the last render is known to be current.
  let stale = !!p.stale?.video,
    stale4k = p.stale?.video4k ?? stale;
  if (p.stale?.video4k === undefined && !stale && hd && k4) {
    stale = video4kNewer;
    stale4k = !stale;
  }
  return {
    video: !!hd,
    video4k: !!k4,
    video4kNewer,
    videoStale: !!hd && stale,
    video4kStale: !!k4 && stale4k,
  };
}

export const videoState = (p: Project) => freshVideos(videoFiles(p));

export function markRendered(p: Project, quality: "1080p" | "4k", before = videoFiles(p)) {
  const stale = (p.stale ??= {});
  stale.video4k ??= !!stale.video || before.video4kStale;
  if (before.videoStale) stale.video = true;
  stale[quality === "4k" ? "video4k" : "video"] = false;
}

export function markChanged(id: string, action: string) {
  const p = getProject(id)!;
  const stale = (p.stale ??= {});
  if (action !== "render") stale.video = stale.video4k = true;
  if (action === "narration" || action === "script") {
    stale.voice = true;
    stale.scene = hasScene(id);
  }
  if (["voice", "build", "lines"].includes(action)) stale.voice = false;
  if (["scene", "build", "lines"].includes(action)) stale.scene = false;
  if (["script", "narration", "voice", "scene", "build", "version"].includes(action)) stale.effects = !!p.sfx?.length;
  if (action === "sfx" || !p.sfx?.length) stale.effects = false;
  saveProject(p);
}

export const startStep: typeof startJob = (id, kind, run, agent) => {
  const names = [RECORD];
  if (kind === "script") names.push("story_panel", "FACTS.md", "SCRIPT.md", "narration.txt");
  if (["scene", "voice", "build", "chat", "improve"].includes(kind))
    names.push("scene", "versions.json", "versions", "brand", "edit", "narration.txt", "words.json", "poster.jpg");
  if (["voice", "build", "chat", "sfx"].includes(kind)) names.push("audio");
  // Keep a paid raw take even if fitting fails. Restore the playable track
  // and its matching report/brief together.
  if (kind === "music")
    names.push(
      "audio/music.wav",
      "audio/music.mp3",
      "audio/music.m4a",
      "audio/music.fit.json",
      "audio/music.brief.json",
      "audio/scorefit.json",
    );
  const previous = hasScene(id);
  if ((kind === "build" && !previous) || kind === "lines") names.length = 0; // these keep a paid recording when a later step fails
  return startJob(
    id,
    kind,
    (log, step) =>
      withRollback(id, names, async () => {
        await run(log, step);
        if (names.length) checkStopped(); // a stop that an optional step took for its own failure
        markChanged(id, kind);
        if (kind === "build" && !previous) {
          // The first build's optional effects were made for this very scene.
          const project = getProject(id)!;
          if (project.stale) {
            project.stale.effects = false;
            saveProject(project);
          }
        }
      }),
    agent,
  );
};
