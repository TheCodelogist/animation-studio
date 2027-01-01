// Directed scenes supply their own cues. For older scenes the agent infers them. Sounds are found free on
// Openverse, synthesised locally or generated with ElevenLabs (uses credit).
// Stored on the project: sfx = [{ id, t, name, file, source, credit, volume }], files in audio/sfx/.
import { checkStopped, stopSignal } from "../core/stop";
import { RECORD, withRollback } from "../projects/steps";
import fs from "node:fs";
import path from "node:path";
import { defaultAgentName, dir, getProject, getSettings, run, saveProject } from "../core/server";
import { agentCall } from "../agents/agents";
import { sceneTiming } from "../scene/sceneVersions";
import {
  type Cue,
  type SceneAudio,
  deletedEvents,
  mergeEffects,
  pendingCues,
  placement,
  restoreSync,
  syncEffects,
} from "./soundSync";
import { downloadAudio, searchAudio } from "./openverse";
import { ffmpegPath } from "../core/ffmpeg";
import { STANDARD, loudness } from "./mix";
import { validId } from "../../../kit/direction.js";
import { describedEffect, effectFor, synthEffect } from "./proceduralSound";
import type { SfxSource } from "./soundSources";
export type { SfxSource } from "./soundSources";

export class NoMatchingEffects extends Error {}

// len: seconds played; off: seconds skipped at the start of the file (the part that plays is off .. off+len);
// full: the file's own length (read from it, not stored); volume: own % of standard (overrides the lane); lufs: measured
export type Sfx = {
  eventId?: string;
  syncOffset?: number;
  manual?: boolean;
  id: string;
  t: number;
  len?: number;
  off?: number;
  full?: number;
  name: string;
  file: string;
  source: SfxSource;
  credit?: string;
  volume?: number;
  lufs?: number;
};
export const sfxDir = (id: string) => path.join(dir(id), "audio", "sfx");
/** seconds of audio in a WAV file (its data chunk / byte rate); null when it is not a readable WAV */
export function wavSeconds(file: string): number | null {
  try {
    const b = fs.readFileSync(file);
    if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") return null;
    let byteRate = 0;
    for (let i = 12; i + 8 <= b.length; i += 8 + b.readUInt32LE(i + 4) + (b.readUInt32LE(i + 4) % 2)) {
      const id = b.toString("ascii", i, i + 4);
      if (id === "fmt ") byteRate = b.readUInt32LE(i + 16);
      if (id === "data" && byteRate) return Math.min(b.readUInt32LE(i + 4), b.length - i - 8) / byteRate;
    }
  } catch {
    /* missing or unreadable */
  }
  return null;
}
/** the repo carries no sound files: an effect made by code whose file is missing is made again, the same as before */
function remake(id: string, s: Sfx) {
  const file = path.join(sfxDir(id), path.basename(s.file)),
    kind = effectFor(s.name);
  if (s.source !== "procedural" || !kind || fs.existsSync(file)) return;
  try {
    const seconds = Math.max(0.5, Math.min(4, (s.off ?? 0) + (s.len ?? 1)));
    fs.mkdirSync(sfxDir(id), { recursive: true });
    fs.writeFileSync(
      file,
      synthEffect(kind, { ...describedEffect(s.name, s.eventId ?? s.id), seconds, syncOffset: s.syncOffset }).wav,
    );
  } catch {
    /* settings the synthesiser refuses: the effect stays silent */
  }
}
export function sfxOf(id: string): Sfx[] {
  const { audio, map } = sceneTiming(id);
  const list = (getProject(id)?.sfx ?? []).map((s) => {
    remake(id, s);
    const full = wavSeconds(path.join(sfxDir(id), path.basename(s.file)));
    return full ? { ...s, full: Math.round(full * 1000) / 1000 } : s;
  });
  return syncEffects(list, audio, map);
}
/** the effects whose files exist, with absolute paths (for the render) */
export const sfxFiles = (id: string) =>
  sfxOf(id)
    .map((s) => ({ ...s, path: path.join(sfxDir(id), s.file) }))
    .filter((s) => fs.existsSync(s.path));

type Cand = { title: string; seconds: number; url: string; credit: string };
async function openverse(q: string, maxSec: number): Promise<Cand[]> {
  const d = (await searchAudio({ q, license: "cc0,pdm" })) as {
    results?: {
      title?: string;
      duration?: number;
      url?: string;
      license?: string;
      creator?: string;
      source?: string;
    }[];
  };
  return (
    (d.results ?? [])
      // the licence is checked again on every row: only sounds that need no attribution
      .filter(
        (x) =>
          ["cc0", "pdm"].includes(String(x.license).toLowerCase()) &&
          String(x.url).startsWith("https://") &&
          (x.duration ?? 0) > 0 &&
          (x.duration ?? 0) <= maxSec * 1000,
      )
      .slice(0, 6)
      .map((x) => ({
        title: String(x.title ?? "Sound").slice(0, 80),
        seconds: (x.duration ?? 0) / 1000,
        url: String(x.url),
        credit: `${x.creator ?? "unknown"} · ${x.source ?? "openverse"} · ${String(x.license).toUpperCase()}`,
      }))
  );
}

async function download(url: string) {
  const buf = await downloadAudio(url, 20e6, 8000);
  const ext = /\.(mp3|ogg|wav|flac)(\?|$)/i.exec(url)?.[1].toLowerCase() ?? "mp3";
  return { buf, ext };
}

async function eleven(prompt: string, seconds: number) {
  const key = getSettings().elevenKey;
  if (!key) throw new Error("No ElevenLabs key: add it in Settings, or use free sounds.");
  const r = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
    method: "POST",
    signal: stopSignal(),
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      text: prompt,
      duration_seconds: Math.max(0.5, Math.min(8, seconds)),
      prompt_influence: 0.5,
    }),
  });
  if (!r.ok) throw new Error(`ElevenLabs sound effects ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return { buf: Buffer.from(await r.arrayBuffer()), ext: "mp3" };
}

const PLAN = {
  type: "object",
  required: ["effects"],
  properties: {
    effects: {
      type: "array",
      items: {
        type: "object",
        required: ["t", "name", "queries", "prompt", "seconds"],
        properties: {
          t: { type: "number" },
          name: { type: "string" },
          queries: { type: "array", items: { type: "string" } },
          prompt: { type: "string" },
          seconds: { type: "number" },
        },
      },
    },
  },
};
const PICK = {
  type: "object",
  required: ["picks"],
  properties: { picks: { type: "array", items: { type: "integer" } } },
};

type Effect = { t: number; name: string; queries: string[]; prompt: string; seconds: number; cue?: Cue };
async function inferEffects(
  id: string,
  step: (s: string) => void,
  notes: string,
  add: boolean,
  duration?: number,
): Promise<Effect[]> {
  const d = dir(id),
    p = getProject(id)!;
  const words = JSON.parse(
    fs.existsSync(path.join(d, "words.json")) ? fs.readFileSync(path.join(d, "words.json"), "utf8") : "[]",
  ) as { word: string; start: number; end: number }[];
  if (!words.length) throw new Error("No timed narration yet: make the voice (or build the scene) first.");
  const len = duration ?? words.at(-1)!.end;
  const timed = words.map((w) => `${w.start.toFixed(1)} ${w.word}`).join("\n");
  const code = ["shotplan.js", "scene.js"]
    .map((f) => path.join(d, "scene", f))
    .filter((f) => fs.existsSync(f))
    .map((f) => fs.readFileSync(f, "utf8"))
    .join("\n")
    .slice(0, 60000);
  step(`${defaultAgentName()} places the sound effects`);
  const plan = await agentCall<{ effects: Effect[] }>("animation", {
    what: "helper:sfx-plan",
    cwd: d,
    tools: "",
    schema: PLAN,
    prompt:
      `You place sound effects under a ${Math.round(len)} s animated explainer about "${p.topic ?? p.title}". Below is every narrated word with its start time (s).\n` +
      (add
        ? `ADD ONLY what the user asks below (usually one sound at the time they name); other sounds are already in place and stay. `
        : "") +
      `Pick ${add ? "1-3" : `3-${Math.max(3, Math.min(14, Math.round(len / 4)))}`} moments where a short real-world sound makes the action land (a click, a whoosh, water, a thud, a beep). ` +
      `Only physical sounds of things on screen, never music or voices; at least 2 s apart. ` +
      (notes ? `The user asked for these sounds: ${notes}\n` : "") +
      `t is the exact second the action HAPPENS ON SCREEN (the impact, the click, the start of the movement), read from the scene code below: ` +
      `find where that object moves and work out its time (the code usually times things from the WORDS list or with plain seconds). Not when the narrator says it.\n` +
      `For each: t (s), name (2-4 words), queries (3 search phrases for a sound-effects library, from specific to generic: 2 words, then 1-2 words, then ONE plain sound word like "whoosh", "click", "thud", "boing", "beep", "splash"), prompt (for an AI sound generator: one or two sentences naming the exact object and material, the action and its speed, the size and weight, the acoustic space - close-up, dry, studio, no room echo - and "single sound, no music, no voices"; e.g. "Close-up of a small plastic syringe plunger pressed slowly by a finger: soft rubber squeak and a gentle hiss of liquid, dry studio recording, single sound, no music, no voices."), seconds (0.5-4, how long the sound itself lasts).\n\nNARRATION (start time, word):\n${timed}` +
      (code ? `\n\nSCENE CODE (what is on screen when):\n${code}` : ""),
  });
  const effects = (Array.isArray(plan.data?.effects) ? plan.data.effects : [])
    .slice(0, 64)
    .filter(
      (e) =>
        e &&
        Number.isFinite(e.t) &&
        e.t >= 0 &&
        e.t < len &&
        Number.isFinite(e.seconds) &&
        typeof e.name === "string" &&
        e.name.length <= 120 &&
        typeof e.prompt === "string" &&
        e.prompt.length <= 2000 &&
        Array.isArray(e.queries) &&
        e.queries.slice(0, 3).every((q) => typeof q === "string" && q.length <= 120),
    )
    .map(({ t, name, queries, prompt, seconds }) => ({ t, name, queries, prompt, seconds }))
    .sort((a, b) => a.t - b.t)
    .slice(0, 16);
  if (!effects.length) throw new NoMatchingEffects(`${defaultAgentName()} found no good moments for sound effects.`);
  return effects;
}

// A directed scene may be intentionally quiet, including after the last clip is deleted.
export function needsEffects(id: string) {
  const { audio } = sceneTiming(id);
  if (sfxFiles(id).length || getProject(id)?.effectsCleared) return false;
  return !audio || pendingCues(audio, [], getProject(id)?.sfxDeleted).length > 0;
}

async function freeRecordings(
  d: string,
  search: Effect[],
  directed: boolean,
  log: (s: string) => void,
  step: (s: string) => void,
) {
  const got = new Map<Effect, Cand>();
  if (!search.length) return got;
  step("Searching free sounds (Openverse)");
  const lists: Cand[][] = [];
  for (const e of search) {
    // candidates from all three phrases (specific ones first), so a plain "whoosh" is there when the specific search is off
    const c: Cand[] = [];
    try {
      for (const q of e.queries.slice(0, 3))
        for (const x of (await openverse(q, 30)).slice(0, 4)) if (!c.some((y) => y.url === x.url)) c.push(x);
    } catch {
      log("Openverse unavailable. Using offline sounds where possible.");
      lists.push(c);
      break;
    }
    lists.push(c);
  }
  if (directed) {
    for (const [i, list] of lists.entries()) {
      const fit = list.find((c) => c.seconds > (search[i].cue?.syncOffset ?? 0));
      if (fit) got.set(search[i], fit);
    }
  } else if (lists.some((list) => list.length)) {
    // the search order is noisy: the agent picks the best-sounding title per effect (or none)
    const menu = search
      .slice(0, lists.length)
      .map(
        (e, i) =>
          `${i}. wanted: ${e.name} (${e.prompt})\n` +
          (lists[i].map((c, k) => `   ${k}: "${c.title}" ${c.seconds.toFixed(1)}s`).join("\n") || "   (no results)"),
      )
      .join("\n");
    const pick = await agentCall<{ picks: number[] }>("animation", {
      what: "helper:sfx-pick",
      cwd: d,
      tools: "",
      schema: PICK,
      prompt: `For each wanted sound effect pick the index of the result whose title most plausibly is that sound (a close kind of sound is fine: any click for a click, any flush for a flush); -1 only if none is even close. Length does not matter (it gets trimmed). Return one integer per effect, in order.\n\n${menu}`,
    });
    const picks = pick.data?.picks ?? [];
    log(
      `found ${lists.filter((l) => l.length).length}/${search.length} with results; picked ${picks.filter((x) => x >= 0).length}`,
    );
    lists.forEach((list, i) => {
      if (list[picks[i]]) got.set(search[i], list[picks[i]]);
    });
  }
  return got;
}

function validateCues(audio: SceneAudio) {
  const ids = new Set<string>();
  if (
    !Number.isSafeInteger(audio.frames) ||
    audio.frames < 1 ||
    audio.frames > 30 * 86400 ||
    !Array.isArray(audio.cues) ||
    audio.cues.length > 16
  )
    throw new Error("Invalid scene sound cues.");
  for (const c of audio.cues) {
    if (
      !c ||
      !validId(c.eventId) ||
      ids.has(c.eventId) ||
      !Number.isSafeInteger(c.frame) ||
      c.frame < 0 ||
      c.frame >= audio.frames ||
      typeof c.name !== "string" ||
      !(validId(c.name) || /^[a-z0-9][a-z0-9 '-]{0,39}$/i.test(c.name)) ||
      !Number.isFinite(c.seconds) ||
      c.seconds < 0.5 ||
      c.seconds > 4 ||
      !Number.isFinite(c.syncOffset) ||
      c.syncOffset < 0 ||
      c.syncOffset >= c.seconds
    )
      throw new Error("Invalid scene sound cue.");
    ids.add(c.eventId);
  }
}

export async function makeSfx(
  id: string,
  source: SfxSource,
  log: (s: string) => void,
  step: (s: string) => void,
  notes = "",
  add = false,
  eventIds?: unknown,
  options?: { cuesOnly: boolean },
) {
  const p = getProject(id)!;
  const timing = sceneTiming(id);
  const { audio, map, duration } = timing;
  if (!audio && options?.cuesOnly) throw new NoMatchingEffects("No scene sound cues.");
  const previous = p.sfx ?? [];
  if (audio) validateCues(audio);
  const effects: Effect[] = audio
    ? pendingCues(audio, previous, p.sfxDeleted, add)
        .filter(
          (c) =>
            !add ||
            eventIds === undefined ||
            (Array.isArray(eventIds) && eventIds.length <= 16 && eventIds.includes(c.eventId)),
        )
        .map((c) => ({
          t: placement(c, map).t,
          name: c.name,
          cue: c,
          seconds: c.seconds,
          queries: [...new Set([c.name, c.name.split(" ").at(-1)!])],
          prompt: `Single dry close-up sound of ${c.name}, no music or voices. Accent at ${c.syncOffset} seconds.`,
        }))
    : await inferEffects(id, step, notes, add, duration);
  if (!effects.length) {
    log("No new sound cues. Manual edits kept.");
    return;
  }
  log(`${effects.length} effects planned: ${effects.map((e) => `${e.t.toFixed(1)}s ${e.name}`).join(", ")}`);

  // A replacement can fail after saving the new list or deleting old files.
  return withRollback(id, [RECORD, "audio/sfx"], () =>
    writeEffects(id, source, log, step, add, effects, previous, timing),
  );
}

async function writeEffects(
  id: string,
  source: SfxSource,
  log: (s: string) => void,
  step: (s: string) => void,
  add: boolean,
  effects: Effect[],
  previous: Sfx[],
  { audio, map }: ReturnType<typeof sceneTiming>,
) {
  const hasKey = source !== "procedural" && !!getSettings().elevenKey;
  const local = effects.map((e) => effectFor(e.name) ?? e.queries.slice(0, 3).map(effectFor).find(Boolean));
  const search = effects.filter((_, i) => source === "free" && (hasKey || !local[i]));
  const got = await freeRecordings(dir(id), search, !!audio, log, step);

  const out: Sfx[] = [],
    sd = sfxDir(id);
  fs.mkdirSync(sd, { recursive: true });
  // new numbers never reuse one an effect or a file (kept for Undo) already has
  const n0 = Math.max(
    0,
    ...[...previous.map((x) => x.id), ...fs.readdirSync(sd)].map((x) => Number(x.replace(/\D/g, "")) || 0),
  );
  for (const [i, e] of effects.entries()) {
    step(`Sound ${i + 1}/${effects.length}: ${e.name}`);
    try {
      const c = got.get(e),
        kind = local[i];
      const base = String(n0 + i + 1).padStart(2, "0"),
        file = `${base}.wav`;
      const len = Math.max(0.5, Math.min(4, e.seconds));
      const clip = {
        id: `fx${n0 + i + 1}`,
        t: audio ? e.t : Math.round(e.t * 100) / 100,
        eventId: e.cue?.eventId,
        syncOffset: e.cue?.syncOffset,
        len,
        name: e.name.slice(0, 40),
        file,
      };
      let remote;
      try {
        if (c) remote = await download(c.url);
        else if (source === "elevenlabs" && hasKey) remote = await eleven(e.prompt, len);
      } catch (error) {
        if (!kind) throw error;
        log(`Could not fetch ${e.name}. Using the offline library.`);
      }
      if (!remote) {
        if (!kind) {
          log(`Skipped ${e.name}. No matching sound.`);
          continue;
        }
        const sound = synthEffect(kind, {
          ...describedEffect(e.name, e.cue?.eventId ?? clip.id),
          seconds: len,
          syncOffset: e.cue?.syncOffset,
        });
        // Write the complete WAV, including its lead-in. The mixer measures
        // loudness with the other new audio files on preview or export.
        fs.writeFileSync(path.join(sd, file), sound.wav);
        out.push({
          ...clip,
          source: "procedural",
          syncOffset: sound.syncOffset,
          len: sound.seconds,
          t: e.cue ? placement(e.cue, map, sound.syncOffset).t : clip.t,
        });
        log(`${e.name} · offline ${kind}`);
        continue;
      }
      const { buf, ext } = remote,
        ff = ffmpegPath(),
        raw = path.join(sd, `${base}.src.${ext}`);
      fs.writeFileSync(raw, buf);
      // the sound starts at its first audible sample (library files often begin with silence), so it lands on time
      const r = await run(
        ff,
        [
          "-y",
          "-protocol_whitelist",
          "file",
          "-format_whitelist",
          "wav,mp3,ogg,flac,aac,mov",
          "-i",
          raw,
          "-af",
          `silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:${len.toFixed(2)},afade=t=out:st=${Math.max(0, len - 0.25).toFixed(2)}:d=0.25`,
          "-ar",
          "44100",
          "-ac",
          "2",
          path.join(sd, file),
        ],
        sd,
      );
      fs.rmSync(raw, { force: true });
      if (r.code) throw new Error("could not read the sound file");
      if (e.cue && (wavSeconds(path.join(sd, file)) ?? 0) <= e.cue.syncOffset)
        throw new Error("sound ends before its sync point");
      // bring the file itself to the effects standard, so the preview matches the render. A boost stops 1 dB under full
      // scale (no clipping, and no limiter: its look-ahead swallows very short clicks).
      let m = await loudness(ff, path.join(sd, file));
      const db = Math.max(-40, Math.min(24, STANDARD.effects - m.lufs, -1 - m.peak));
      if (Math.abs(db) > 1) {
        const tmp = path.join(sd, `${base}.tmp.wav`);
        const n = await run(ff, ["-y", "-i", path.join(sd, file), "-af", `volume=${db.toFixed(1)}dB`, tmp], sd);
        if (!n.code) {
          fs.renameSync(tmp, path.join(sd, file));
          m = await loudness(ff, path.join(sd, file));
        }
      }
      const lufs = m.lufs;
      out.push({ ...clip, source, credit: c?.credit, lufs });
      log(`${e.t.toFixed(1)}s ${e.name}: ${c ? `"${c.title}" (${c.credit})` : "ElevenLabs"}`);
    } catch (x) {
      log(`skipped ${e.name}: ${(x as Error).message}`);
    }
  }
  checkStopped();
  if (!out.length) throw new NoMatchingEffects("No sound effect could be added.");
  const q = getProject(id)!;
  delete q.effectsCleared;
  q.sfx = audio
    ? mergeEffects(audio, q.sfx ?? [], q.sfxDeleted, add, out)
    : [...(add ? previous : []), ...out].sort((a, b) => a.t - b.t);
  saveProject(q);
  // A failed replacement must leave the old clips playable.
  if (!add && !audio)
    for (const old of previous) {
      if (/^\d+\.wav$/.test(old.file)) fs.rmSync(path.join(sd, old.file), { force: true });
    }
  log(add ? `${out.length} sound effect(s) added; ${previous.length} kept` : `${out.length} sound effects in`);
}

/** move / re-level / remove / copy one effect, or remove all. copy: a new clip with its own file at `t` (default 1 s later) */
export function setSfx(
  id: string,
  o: {
    id?: string;
    t?: number;
    off?: number;
    len?: number;
    volume?: number | null;
    remove?: boolean;
    clear?: boolean;
    copy?: boolean;
    restore?: unknown;
  },
) {
  const p = getProject(id)!;
  const list = sfxOf(id),
    { audio } = sceneTiming(id);
  const save = (next: Sfx[]) => {
    const deleted = deletedEvents(p.sfxDeleted, list, next);
    if (deleted.length) p.sfxDeleted = deleted;
    else delete p.sfxDeleted;
    // Keep files for movements absent from this version, so version undo can reactivate them.
    const dormant = (p.sfx ?? []).filter(
      (s) =>
        !list.some((x) => x.id === s.id) && !next.some((x) => x.id === s.id || (s.eventId && x.eventId === s.eventId)),
    );
    p.sfx = [...next, ...dormant].map(({ full: _full, ...x }) => x);
    saveProject(p);
    return sfxOf(id);
  };
  if (o.clear) {
    if (audio) return save([]);
    p.sfx = [];
    p.effectsCleared = true;
    saveProject(p);
    return p.sfx;
  }
  if (o.restore !== undefined) return save(restoredList(id, o.restore, list));
  const s = list.find((x) => x.id === o.id);
  if (!s) throw new Error("No such sound effect.");
  if (o.remove) return save(list.filter((x) => x !== s));
  else if (o.copy) {
    // its own file, so removing one copy never deletes the other's sound
    // a number no effect and no file uses yet: a removed effect's file stays for Undo and must not be overwritten
    const used = [...list.map((x) => x.id), ...fs.readdirSync(sfxDir(id))].map(
      (x) => Number(x.replace(/\D/g, "")) || 0,
    );
    const n = 1 + Math.max(0, ...used),
      file = `${String(n).padStart(2, "0")}${path.extname(s.file)}`;
    fs.copyFileSync(path.join(sfxDir(id), path.basename(s.file)), path.join(sfxDir(id), file));
    const t = typeof o.t === "number" && Number.isFinite(o.t) ? o.t : s.t + 1;
    return save(
      [
        ...list,
        {
          ...s,
          eventId: undefined,
          syncOffset: undefined,
          manual: audio ? true : undefined,
          id: `fx${n}`,
          file,
          t: Math.max(0, Math.round(t * 100) / 100),
        },
      ].sort((a, b) => a.t - b.t),
    );
  } else {
    if (audio && [o.t, o.off, o.len].some(Number.isFinite)) s.manual = true;
    if (typeof o.t === "number" && Number.isFinite(o.t)) s.t = Math.max(0, Math.round(o.t * 100) / 100);
    // trim: which part of the file plays (kept inside the file, at least 0.05 s)
    const full = s.full ?? s.len ?? 4,
      r2 = (x: number) => Math.round(x * 100) / 100;
    if (typeof o.off === "number" && Number.isFinite(o.off)) s.off = r2(Math.max(0, Math.min(full - 0.05, o.off)));
    if (typeof o.len === "number" && Number.isFinite(o.len)) s.len = r2(Math.max(0.05, o.len));
    if (s.off != null || s.len != null) s.len = r2(Math.min(s.len ?? full, full - (s.off ?? 0)));
    if (o.volume === null)
      delete s.volume; // follow the Effects lane again
    else if (typeof o.volume === "number") s.volume = Math.max(0, Math.min(200, Math.round(o.volume)));
    return save(list);
  }
}

/** an undo / redo snapshot of the effects list, checked: only effects whose file is still in audio/sfx; an effect that
 *  exists now keeps its current volume (a volume change is not part of this history) */
export function restoredList(id: string, snap: unknown, now: Sfx[]): Sfx[] {
  if (!Array.isArray(snap)) throw new Error("restore: expected a list of sound effects");
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : undefined),
    out: Sfx[] = [];
  const used = new Set<string>();
  for (const x of snap as Record<string, unknown>[]) {
    const file = path.basename(String(x?.file ?? "")),
      sid = String(x?.id ?? "");
    if (!/^fx\d+$/.test(sid) || !file || !fs.existsSync(path.join(sfxDir(id), file)) || out.some((y) => y.id === sid))
      continue;
    const cur = now.find((y) => y.id === sid);
    out.push({
      ...restoreSync(x, used),
      id: sid,
      t: Math.max(0, num(x.t) ?? 0),
      len: num(x.len),
      off: num(x.off),
      name: String(x.name ?? "Sound").slice(0, 40),
      file,
      source: x.source === "elevenlabs" || x.source === "procedural" ? x.source : "free",
      credit: typeof x.credit === "string" ? x.credit.slice(0, 200) : undefined,
      lufs: num(x.lufs),
      volume: cur ? cur.volume : num(x.volume),
    });
  }
  return out
    .sort((a, b) => a.t - b.t)
    .map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as Sfx);
}
