// Sound levels. Every sound file is measured once (integrated loudness, LUFS - the broadcast / YouTube measure) and
// brought to its lane's standard, so 100 % = "standard level" for narration, music and effects alike.
// Volume = a clip's own % if it has one (it overrides its lane), else the lane's %.
import fs from "node:fs";
import path from "node:path";
import { dir, getProject, run, saveProject } from "../core/server";
import { sentenceSpans } from "./voice";

export const STANDARD = { narration: -16, music: -28, effects: -28 } as const; // LUFS targets: music 12 dB under the voice (the Big Ben ratio: music held to -12 dB vs the voice at every moment), effects 12 dB under
export type Lane = keyof typeof STANDARD;
/** % of standard per lane, plus per-sentence narration overrides (sentence index -> %) */
export type Levels = { narration: number; music: number; effects: number; sentences: Record<string, number> };
export const levelsOf = (id: string): Levels => ({
  narration: 100,
  music: 100,
  effects: 100,
  ...(getProject(id)?.levels ?? {}),
  sentences: { ...(getProject(id)?.levels?.sentences ?? {}) },
});

const clampPct = (v: unknown) => Math.max(0, Math.min(200, Math.round(Number(v))));
/** set a lane (lane + volume), a narration sentence (sentence index + volume, null = follow the lane) */
export function setLevel(id: string, o: { lane?: Lane; sentence?: number; volume?: number | null }) {
  const p = getProject(id)!,
    l = levelsOf(id);
  if (o.lane && o.lane in STANDARD && o.volume != null && Number.isFinite(Number(o.volume)))
    l[o.lane] = clampPct(o.volume);
  else if (Number.isInteger(o.sentence)) {
    if (o.volume == null) delete l.sentences[o.sentence!];
    else l.sentences[o.sentence!] = clampPct(o.volume);
  } else throw new Error("Nothing to set.");
  p.levels = l;
  saveProject(p);
  return l;
}

/** integrated loudness of a file (or its first `seconds`). Very short sounds have no gated loudness: fall back to the peak. */
export async function measure(ff: string, file: string, seconds?: number): Promise<number> {
  return (await loudness(ff, file, seconds)).lufs;
}
export async function loudness(ff: string, file: string, seconds?: number): Promise<{ lufs: number; peak: number }> {
  // two passes: in one chain, volumedetect would hear loudnorm's output instead of the file
  const pass = (af: string) =>
    run(
      ff,
      [
        "-hide_banner",
        "-nostats",
        ...(seconds ? ["-t", seconds.toFixed(2)] : []),
        "-i",
        file,
        "-af",
        af,
        "-f",
        "null",
        "-",
      ],
      path.dirname(file),
    );
  const both = await Promise.all([pass("loudnorm=print_format=json"), pass("volumedetect")]);
  const r = { out: both[0].out + both[1].out };
  const i = Number(/"input_i"\s*:\s*"(-?[\d.]+|-inf)"/.exec(r.out)?.[1]);
  const peak = Number(/max_volume:\s*(-?[\d.]+) dB/.exec(r.out)?.[1]);
  if (Number.isFinite(i) && i > -70) return { lufs: i, peak: Number.isFinite(peak) ? peak : 0 };
  return Number.isFinite(peak) ? { lufs: peak - 9, peak } : { lufs: STANDARD.effects, peak: 0 }; // a short click: peak ~9 dB above its loudness
}

/** linear gain for a file of loudness `lufs` at `pct` % of its lane's standard (boost limited to +24 dB) */
export const gainOf = (lufs: number | undefined, lane: Lane, pct: number, target: number = STANDARD[lane]) =>
  (pct / 100) * (lufs == null ? 1 : 10 ** (Math.max(-40, Math.min(24, target - lufs)) / 20));

/** measure what is not measured yet (voice again when the file changed); cached on the project */
export async function ensureMeasured(id: string, ff: string, canCache = () => true) {
  const p = getProject(id)!,
    d = dir(id);
  let changed = false;
  const voice = path.join(d, "audio", "voice.wav");
  if (fs.existsSync(voice)) {
    const m = fs.statSync(voice).mtimeMs;
    if (p.voiceLufs?.mtime !== m) {
      p.voiceLufs = { mtime: m, lufs: await measure(ff, voice) };
      changed = true;
    }
  }
  if (p.music?.file && p.music.lufs == null && fs.existsSync(path.join(d, "audio", p.music.file))) {
    p.music.lufs = await measure(ff, path.join(d, "audio", p.music.file));
    changed = true;
  }
  const known = new Map<string, number>(); // one recording is often used many times
  for (const s of p.sfx ?? []) {
    const f = path.join(d, "audio", "sfx", s.file);
    if (s.lufs == null && fs.existsSync(f)) {
      const key = `${s.file} ${s.len}`;
      if (!known.has(key)) known.set(key, await measure(ff, f, s.len));
      s.lufs = known.get(key);
      changed = true;
    }
  }
  if (changed && canCache()) saveProject(p);
}

/** the gain of every sound (preview and render use the same numbers) */
export function gains(id: string) {
  const p = getProject(id)!,
    l = levelsOf(id),
    d = dir(id);
  const words = fs.existsSync(path.join(d, "words.json"))
    ? JSON.parse(fs.readFileSync(path.join(d, "words.json"), "utf8"))
    : [];
  const vl = p.voiceLufs?.lufs;
  const sentences = sentenceSpans(words).map((s, i) => ({
    start: s.from,
    end: s.to,
    gain: gainOf(vl, "narration", l.sentences[i] ?? l.narration),
  }));
  return {
    voice: gainOf(vl, "narration", l.narration),
    sentences,
    music: gainOf(p.music?.lufs, "music", p.music?.volume ?? l.music, STANDARD.music),
    sfx: Object.fromEntries(
      (p.sfx ?? []).map((s) => [s.id, gainOf(s.lufs, "effects", s.volume ?? l.effects)]),
    ) as Record<string, number>,
  };
}
