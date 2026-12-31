// Everything the editor and the creation flow show for one video, read together.
import { stepState } from "./steps";
import { chatDefaults } from "../agents/chat";
import fs from "node:fs";
import path from "node:path";
import { dir, getSettings, getJob, readJSON, type Project } from "../core/server";
import { voiceLane } from "../sound/voice";
import { hasScene, getVersions } from "../scene/sceneVersions";
import { listRefs } from "./refs";
import { sfxOf } from "../sound/sfx";
import { ensureMeasured, gains, levelsOf } from "../sound/mix";
import { brandKit } from "../core/brand";
import { ffmpegPath } from "../core/ffmpeg";
import { cinematicAllowed } from "../scene/cinematic";
import { soundDefaults } from "../sound/soundSources";
import { musicSilences, musicOf, musicPath } from "../sound/music";
import { hasPackage } from "./sourcePackage";

const txt = (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");

// what the script process has produced so far, for the writing screen's "So far" panel
function storyProgress(d: string) {
  const sp = (f: string) => path.join(d, "story_panel", f),
    n = (f: string) => readJSON<unknown[]>(sp(f), []).length;
  const facts = txt(path.join(d, "FACTS.md"))
    .split("\n")
    .filter((l) => /^\|\s*F?\d+\s*\|/.test(l)).length;
  const lead = readJSON<{ ranking?: { item: string }[] }>(sp("t_hooks/ranking.json"), {}).ranking?.[0]?.item ?? "";
  return {
    facts,
    hooks: n("hooks.json"),
    frames: n("frames.json"),
    hooksKept: n("hooks_kept.json"),
    framesKept: n("frames_kept.json"),
    leadHook: /Narrator:\s*"?([^"\n]+)/.exec(lead)?.[1] ?? "",
    openings: n("openings.json"),
    variants: n("full.json"),
  };
}

/** the state the editor polls */
export async function projectState(p: Project, id: string) {
  const d = dir(id);
  const words = readJSON<{ word: string; start: number; end: number }[]>(path.join(d, "words.json"), []);
  // Polling must not write the loudness cache while a job owns the project.
  // Check again after ffmpeg, since a job can start during measurement.
  const idle = () => getJob(id)?.status !== "running";
  if (idle()) await ensureMeasured(id, ffmpegPath(), idle).catch(() => {});
  const state = stepState(p);
  return {
    project: { ...p, cinematicAllowed: cinematicAllowed(p), brandColors: brandKit().colors },
    job: getJob(id),
    music: { ...musicOf(id), silences: musicSilences(id) },
    sfx: sfxOf(id).filter((x) => fs.existsSync(path.join(d, "audio", "sfx", x.file))),
    levels: levelsOf(id),
    gains: gains(id),
    versions: getVersions(id),
    refs: listRefs(d),
    camera: readJSON(path.join(d, "edit", "camera.json"), { shots: [] }),
    chatDefaults: chatDefaults(getSettings()),
    soundDefaults: soundDefaults(getSettings()),
    hasKey: !!getSettings().elevenKey,
    chat: readJSON(path.join(d, "chat.json"), []),
    script: txt(path.join(d, "SCRIPT.md")),
    narration: state.narration,
    beats: readJSON<{ beats: unknown[] }>(path.join(d, "story_panel", "script.json"), { beats: [] }).beats,
    story: storyProgress(d),
    words,
    duration: words.at(-1)?.end ?? 0,
    voiceAt: fs.existsSync(path.join(d, "audio", "voice.wav"))
      ? Math.round(fs.statSync(path.join(d, "audio", "voice.wav")).mtimeMs)
      : 0, // a new take: the editor reloads it
    voice: voiceLane(d, words),
    has: {
      source: hasPackage(p),
      timing: state.timing,
      script: fs.existsSync(path.join(d, "narration.txt")),
      voice: fs.existsSync(path.join(d, "audio", "voice.wav")),
      scene: hasScene(id),
      video: fs.existsSync(path.join(d, "output.mp4")),
      video4k: fs.existsSync(path.join(d, "output-4k.mp4")),
      music: !!musicPath(id),
      // the text was edited after the voice was made: the voice (and the scene timing) is out of date
      voiceStale: state.voiceStale,
    },
  };
}
