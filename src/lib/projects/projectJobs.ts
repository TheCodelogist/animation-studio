// The long jobs of one video (voice, build, music, render, chat). The route checks the request, these do the work.
import { checkStopped, isStopped } from "../core/stop";
import { stepState, videoFiles, markRendered, markChanged, withRollback, RECORD } from "./steps";
import { type ChatEntry, type ChatRun } from "../agents/chat";
import fs from "node:fs";
import path from "node:path";
import {
  defaultAgentName,
  dir,
  getSettings,
  getProject,
  isReviewRounds,
  readJSON,
  saveProject,
  writeJSON,
  type Project,
} from "../core/server";
import { gate } from "../script/story";
import { makeVoice, syntheticVoice } from "../sound/voice";
import { hasScene } from "../scene/sceneVersions";
import { editScene, generateScene, writeStarter } from "../scene/scene";
import { render, removeUnfinished, makePoster } from "../scene/render";
import { finishBuild } from "./finishBuild";
import { makeSfx, NoMatchingEffects, needsEffects } from "../sound/sfx";
import { beds, isSoundPreference, soundDefaults } from "../sound/soundSources";
import { generateBed, generateMusic } from "../sound/music";
import { makeOpenverseMusic } from "../sound/openverseMusic";
import { planMusic } from "../sound/musicBrief";

type Job = {
  id: string;
  p: Project;
  body: Record<string, unknown>; // the request, checked by the route
  base: string;
  log: (s: string) => void;
  step: (s: string) => void;
};

export function effectsJob(
  id: string,
  source: unknown,
  log: (s: string) => void,
  step: (s: string) => void,
  notes = "",
  add = false,
  eventIds?: unknown,
) {
  const src = isSoundPreference(source) ? source : soundDefaults(getSettings()).effects;
  return makeSfx(id, src, log, step, notes, add, eventIds);
}

/** No ElevenLabs key: the words get an estimated timing and the video has captions and effects, but no voice.
 *  A timing that still fits the text is never thrown away. */
function silentTiming(p: Project, log: (s: string) => void, step: (s: string) => void) {
  const { timing, voiceStale } = stepState(p);
  if (timing && !voiceStale) throw new Error("Add your ElevenLabs key in Settings to record the narrator.");
  step("Estimated word timing (no voice)");
  syntheticVoice(p.id, log);
}

/** the narrator: all of it, or only some sentences */
export async function voiceJob({ id, p, body, log, step }: Job) {
  const d = dir(id);
  const only = Array.isArray(body.only) && body.only.length ? body.only.slice(0, 200).map(Number) : undefined; // checked in makeVoice
  step(
    only
      ? `Voice: sentence ${only.map((i: number) => i + 1).join(", ")} again`
      : body.fit
        ? "Voice, fitted to the scene"
        : body.tight
          ? "Voice, natural pace"
          : "Voice",
  );
  if (!body.external && !getSettings().elevenKey) silentTiming(p, log, step);
  else
    await makeVoice(id, log, {
      only,
      fit: !!body.fit,
      tight: !!body.tight,
      external: !!body.external,
      tones:
        body.tones && typeof body.tones === "object"
          ? Object.fromEntries(
              Object.entries(body.tones as Record<string, unknown>)
                .map(([k, v]) => [
                  Number(k),
                  String(v ?? "")
                    .replace(/[^A-Za-z ,-]/g, "")
                    .trim()
                    .slice(0, 40),
                ])
                .filter(([k, v]) => Number.isInteger(k) && v),
            )
          : undefined,
      model: /^eleven_[a-z0-9_]{1,40}$/.test(String(body.model ?? "")) ? String(body.model) : undefined,
    });
  // The pace report is optional once the voice is recorded.
  if (fs.existsSync(path.join(d, "story_panel", "script.json"))) {
    try {
      log((await gate(d, p.seconds, true)).out);
    } catch (e) {
      checkStopped();
      log("Voice pace check failed: " + (e as Error).message);
    }
  }
  if (p.stage !== "scene" && p.stage !== "done") {
    saveProject({ ...getProject(id)!, stage: "voice" });
  }
}

/** "Generate animation" on the review screen: voice, then the scene (or the empty starter for Manual) */
export async function buildJob({ id, p, body, base, log, step }: Job) {
  const initialStage = p.stage;
  // a retry after a failed scene keeps the voice when the narration did not change since (no second ElevenLabs charge)
  const previous = hasScene(id);
  const voice = async () => {
    const state = stepState(p),
      key = !!getSettings().elevenKey;
    if (body.synthetic) {
      step("Estimated word timing (no voice)");
      syntheticVoice(id, log);
    } else if ((!key || (!body.forceVoice && state.voice)) && state.timing && !state.voiceStale)
      log("voice and timing are up to date: kept");
    else if (!key) silentTiming(p, log, step);
    else {
      step("Making the voice (ElevenLabs)");
      await makeVoice(id, log);
    }
    p.sfx = getProject(id)?.sfx;
    p.stage = "voice";
    saveProject(p);
    markChanged(id, "voice");
    p.stale = getProject(id)?.stale;
  };
  const build = async () => {
    if (p.manual) {
      step("Writing the empty starter scene");
      writeStarter(p);
    } else {
      step(`Writing the scene (${defaultAgentName()})`);
      await generateScene(p, base, log, isReviewRounds(body.reviewRounds) ? body.reviewRounds : undefined);
    }
    await finishBuild(p, base, initialStage, log, step);
  };
  if (previous) {
    await voice();
    await build();
  } else {
    // Keep a successful first recording if the following scene fails.
    await withRollback(id, [RECORD, "words.json", "scene", "audio", "edit"], voice);
    await withRollback(id, [RECORD, "scene", "versions.json", "versions", "narration.txt", "brand"], build);
  }
}

/** background music from the chosen source */
export async function musicJob({ id, p, body, log, step }: Job) {
  const source = body.source ?? soundDefaults(getSettings()).music;
  if (source === "free") return makeOpenverseMusic(id, log, step);
  if (source === "procedural") {
    step("Making an offline music loop");
    return generateBed(id, beds.find((b) => b === body.bed) ?? "warm", log);
  }
  if (source !== "elevenlabs") throw new Error("Invalid music source.");
  if (!getSettings().elevenKey) throw new Error("No ElevenLabs key: add it in Settings.");
  if (stepState(p).voiceStale) throw new Error("The narration changed. Make the voice again before fitting music.");
  step("Choosing the theme and turning words");
  const notes = String(body.prompt ?? "")
    .trim()
    .slice(0, 400);
  const plan = await planMusic(id, notes, log);
  step("Making the music (ElevenLabs)");
  await generateMusic(id, plan, notes, log, step);
}

/** the MP4, with sound effects first when the scene asks for them */
export async function renderJob({ id, p, body, base, log, step, cinematic }: Job & { cinematic?: boolean }) {
  if (cinematic !== undefined && cinematic !== (p.cinematic === true)) {
    p.cinematic = cinematic;
    p.stale = { ...p.stale, video: true, video4k: true };
    saveProject(p);
  }
  // Quiet scenes and manually deleted cues stay quiet. Missing optional
  // sounds should not prevent the animation from rendering.
  if (needsEffects(id)) {
    const source = soundDefaults(getSettings()).effects;
    try {
      await effectsJob(id, source, log, step);
    } catch (e) {
      checkStopped();
      log(
        e instanceof NoMatchingEffects
          ? `No matching sound effects from ${source}.`
          : `Rendering without new sound effects: ${(e as Error).message}`,
      );
    }
  }
  const quality = body.quality === "4k" ? "4k" : "1080p";
  const before = videoFiles(p);
  try {
    await render(id, base, log, step, quality);
  } catch (e) {
    if (isStopped()) removeUnfinished(id, quality);
    throw e;
  }
  const now = getProject(id) ?? p;
  now.stage = "done";
  markRendered(now, quality, before);
  saveProject(now);
}

/** one message to the editor agent, then the voice and sound jobs it asked for */
export async function chatJob({
  id,
  body,
  base,
  log,
  step,
  run,
  images,
  t,
}: Job & { run: ChatRun; images: string[]; t: number }) {
  const d = dir(id),
    text = String(body.text);
  const file = path.join(d, "chat.json");
  const chat = readJSON<ChatEntry[]>(file, []);
  const append = (entry: ChatEntry) => {
    chat.push({ ...entry, at: new Date().toISOString() });
    writeJSON(file, chat);
  };
  append({ role: "user", ...run, text, image: !!images.length, t });
  const reply = (run: ChatRun, text: string, version?: number) => append({ role: run.agent, ...run, text, version });
  await editScene(id, base, { text, images, t, camera: body.camera }, run, log, step, reply);
  await makePoster(id, base).catch(() => {});
  // the editor agent leaves edit/request.json and the app runs the sound effects job
  const reqF = path.join(d, "edit", "request.json"),
    want = readJSON<{ sfx?: string; eventIds?: unknown; mode?: string; notes?: string; voice?: unknown }>(reqF, {});
  fs.rmSync(reqF, { force: true });
  const say = (text: string) => {
    chat[chat.length - 1].text += "\n" + text;
    writeJSON(file, chat);
  };
  if (want.voice === "all" || (Array.isArray(want.voice) && want.voice.length)) {
    // "all", or sentence numbers from 1
    const only = Array.isArray(want.voice) ? want.voice.map((n) => Number(n) - 1) : undefined;
    step(only ? `Voice: sentence ${only.map((i) => i + 1).join(", ")} again` : "Voice: all of it again");
    try {
      await makeVoice(id, log, { only, tight: fs.existsSync(path.join(d, "words.json")) });
      checkStopped();
      say(
        only
          ? `Voice made again for sentence ${only.map((i) => i + 1).join(", ")}; the rest is unchanged.`
          : "The whole voice is made again at its natural pace; the scene follows it.",
      );
    } catch (e) {
      checkStopped();
      say("Voice failed: " + (e as Error).message);
    }
  }
  if (want.sfx === "elevenlabs" || want.sfx === "free" || want.sfx === "procedural" || want.sfx === "auto") {
    const src = want.sfx;
    const add = want.mode !== "replace"; // only an explicit "replace" removes the effects already there
    try {
      await effectsJob(
        id,
        src,
        log,
        step,
        `${String(want.notes ?? "").slice(0, 1000)} (playhead at ${t.toFixed(1)} s)`,
        add,
        want.eventIds,
      );
    } catch (e) {
      checkStopped();
      say(
        e instanceof NoMatchingEffects
          ? "No matching sound effects were found."
          : "Sound effects failed: " + (e as Error).message,
      );
      return;
    }
    checkStopped();
    say(`Sound effects ${add ? "added" : "remade"}. See the Effects lane.`);
  }
}
