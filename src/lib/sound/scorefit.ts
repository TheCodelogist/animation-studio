// Fit one continuous performance to timed narration. All time values are
// seconds except where the report explicitly says ms. Word indices are zero based.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ffmpegPath } from "../core/ffmpeg";
import {
  ANALYSIS_RATE,
  FLUX_OFFSET,
  HOP,
  densityCheck,
  estimateTempo,
  fold,
  median,
  onsetEnvelope,
  onsetsPerSecond,
  wrap,
} from "./musicAnalysis";
import type { Word } from "./voice";

const RATE = 44100,
  FRAME = 1 / 30,
  CROSSFADE = Math.round(0.015 * RATE);
const round = (value: number, places = 3) => +value.toFixed(places);
export type Accent = { i: number; word: string; w?: number };
type Range = [number, number];
export type FitSpec = { accents: Accent[]; hush?: Range; chorus?: Range };
export const ARC_CHANGES = ["rise", "fall", "hold", "drop", "hit"] as const;
export type ArcSection = {
  from_word: number;
  to_word: number;
  situation: string;
  emotion: string;
  energy: number;
  change: (typeof ARC_CHANGES)[number];
  music: string;
};

// Inclusive word spans, just like sentenceSpans. A pause belongs to the
// preceding section, until the first word of the next turn.
export function timedArc(arc: ArcSection[], words: Word[], seconds: number) {
  return arc.map((s) => {
    const start = s.from_word === 0 ? 0 : words[s.from_word].start;
    const end = s.to_word === words.length - 1 ? seconds : words[s.to_word + 1].start;
    if (end <= start) throw new Error(`Empty arc section at word ${s.from_word}.`);
    if (!Number.isInteger(s.energy) || s.energy < 1 || s.energy > 10) throw new Error("Invalid arc energy.");
    return { ...s, start, end, gain_db: round(((s.energy - 5.5) * 3) / 4.5) };
  });
}
type TimedArc = ReturnType<typeof timedArc>;

export function validateWords(words: Word[]) {
  if (!Array.isArray(words) || !words.length) throw new Error("Make the narration timing before fitting music.");
  for (const [i, w] of words.entries()) {
    if (
      !w ||
      typeof w.word !== "string" ||
      !w.word.trim() ||
      !Number.isFinite(w.start) ||
      w.start < 0 ||
      !Number.isFinite(w.end) ||
      w.end < w.start ||
      (i && w.start < words[i - 1].start)
    )
      throw new Error(`Invalid timing for word ${i} in words.json.`);
  }
}

export function validateFit(words: Word[], spec: FitSpec) {
  validateWords(words);
  const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const validIndex = (i: number) => Number.isInteger(i) && i >= 0 && i < words.length;
  if (!Array.isArray(spec?.accents) || !spec.accents.length) throw new Error("Choose at least one accent word.");
  const seen = new Set<number>();
  for (const a of spec.accents) {
    if (!a || !validIndex(a.i) || seen.has(a.i)) throw new Error("Invalid or duplicate accent word index.");
    if (typeof a.word !== "string" || !key(a.word) || key(a.word) !== key(words[a.i].word))
      throw new Error(`Accent word mismatch at index ${a.i}. Expected "${words[a.i].word}".`);
    if (a.w !== undefined && (!Number.isFinite(a.w) || a.w <= 0)) throw new Error("Invalid accent weight.");
    seen.add(a.i);
  }
  for (const name of ["hush", "chorus"] as const) {
    const range = spec[name];
    if (
      range !== undefined &&
      (!Array.isArray(range) ||
        range.length !== 2 ||
        !validIndex(range[0]) ||
        (range[1] !== words.length && (!validIndex(range[1]) || words[range[0]].start >= words[range[1]].start)))
    )
      throw new Error(`Invalid ${name} word range.`);
  }
  const { hush, chorus } = spec;
  if (hush && chorus && hush[0] < chorus[1] && chorus[0] < hush[1]) throw new Error("Hush and chorus overlap.");
  return spec;
}

// For any two words, their separation must be within two frames of an
// integer number of periods. Intersect those intervals instead of sampling
// BPM/phase at fixed steps (which can miss a narrow solution on long films).
export function searchGrid(times: number[], takeBpm: number, span = 0.03, tolerance = FRAME) {
  if (
    !times.length ||
    !times.every((t) => Number.isFinite(t) && t >= 0) ||
    !Number.isFinite(takeBpm) ||
    takeBpm <= 0 ||
    span < 0 ||
    span >= 1
  )
    throw new Error("Invalid beat grid inputs.");
  const period = 60 / takeBpm,
    sorted = [...times].sort((a, b) => a - b);
  let intervals: Range[] = [[period / (1 + span), period / (1 - span)]];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = sorted.length - 1; j > i; j--) {
      const dt = sorted[j] - sorted[i];
      if (dt <= 2 * tolerance) continue;
      const next: Range[] = [];
      for (const [lo, hi] of intervals) {
        const min = Math.max(1, Math.ceil((dt - 2 * tolerance) / hi));
        const max = Math.floor((dt + 2 * tolerance) / lo);
        for (let n = min; n <= max; n++) {
          // The first hit must also be audible (never before film zero).
          const end = dt + tolerance + Math.min(tolerance, sorted[i]);
          const left = Math.max(lo, (dt - 2 * tolerance) / n),
            right = Math.min(hi, end / n);
          if (left <= right) next.push([left, right]);
        }
      }
      intervals = next;
      if (!intervals.length)
        throw new Error(`No grid within ${span * 100}% of ${takeBpm} BPM fits every accent within one frame.`);
    }
  }
  const candidates = intervals.map(([lo, hi]) => Math.max(lo, Math.min(hi, period)));
  const p = candidates.sort((a, b) => Math.abs(Math.log(a / period)) - Math.abs(Math.log(b / period)))[0];
  const first = sorted[0],
    offsets = sorted.map((t) => wrap(t - first, p));
  const center = Math.max(0, first + (Math.min(...offsets) + Math.max(...offsets)) / 2);
  const phase = center % p,
    worst = Math.max(...times.map((t) => Math.abs(wrap(t - phase, p))));
  if (worst > tolerance + 1e-8) throw new Error("Accent words do not share a beat grid.");
  return { bpm: 60 / p, phase, worst };
}

async function decode(file: string, mono: boolean, rate = 1) {
  const { stdout } = await promisify(execFile)(
    ffmpegPath(),
    [
      "-v",
      "error",
      "-nostdin",
      "-i",
      file,
      "-vn",
      ...(rate === 1 ? [] : ["-af", `atempo=${rate.toFixed(8)}`]),
      "-ac",
      mono ? "1" : "2",
      "-ar",
      String(mono ? ANALYSIS_RATE : RATE),
      "-f",
      mono ? "f32le" : "s16le",
      "pipe:1",
    ],
    { encoding: "buffer", maxBuffer: 128 * 1024 * 1024 },
  );
  if (!stdout.length) throw new Error(`No audio in ${path.basename(file)}.`);
  return stdout;
}

async function monoAudio(file: string) {
  const buf = await decode(file, true);
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
}

export async function voiceOnsets(file: string) {
  return onsetsPerSecond(await monoAudio(file));
}

function downmix(stereo: Int16Array) {
  const mono = new Float32Array(Math.floor(stereo.length / 4));
  for (let i = 0, j = 0; i < mono.length; i++, j += 4)
    mono[i] = (stereo[j] + stereo[j + 1] + stereo[j + 2] + stereo[j + 3]) / 131072;
  return mono;
}

function level(x: Float32Array, t: number, duration: number) {
  const a = Math.max(0, Math.round(t * ANALYSIS_RATE)),
    end = Math.min(x.length, Math.round((t + duration) * ANALYSIS_RATE));
  let sum = 0;
  for (let i = a; i < end; i++) sum += x[i] ** 2;
  return 10 * Math.log10(sum / Math.max(1, end - a) + 1e-12);
}

// Use the same integrated loudness meter as the mixer. A section shorter
// than a 400 ms gating block may have no reading.
async function integrated(file: string, start: number, duration: number) {
  const { stderr } = await promisify(execFile)(ffmpegPath(), [
    "-hide_banner",
    "-nostats",
    "-nostdin",
    "-ss",
    String(start),
    "-t",
    String(duration),
    "-i",
    file,
    "-af",
    "loudnorm=print_format=json",
    "-f",
    "null",
    "-",
  ]);
  const value = Number(/"input_i"\s*:\s*"(-?[\d.]+)"/.exec(stderr)?.[1]);
  return Number.isFinite(value) ? value : null;
}

async function checkArc(file: string, arc: TimedArc, mono: Float32Array, seconds: number, warnings: string[]) {
  const overall = await integrated(file, 0, seconds);
  const rms = level(mono, 0, seconds);
  const measured: (TimedArc[number] & { lufs: number | null; relative_db: number; direction_ok: boolean })[] = [];
  for (const s of arc) {
    const duration = s.end - s.start;
    const lufs = await integrated(file, s.start, duration);
    const relative_db = round(
      lufs != null && overall != null ? lufs - overall : level(mono, s.start, duration) - rms,
      2,
    );
    const prev = measured.at(-1);
    const wrong = prev && (s.energy - prev.energy) * (relative_db - prev.relative_db) < 0;
    if (wrong)
      warnings.push(
        `Arc ${prev.emotion} -> ${s.emotion} at ${round(s.start)} s: energy ${prev.energy} -> ${s.energy}, loudness ${prev.relative_db} -> ${relative_db} dB`,
      );
    measured.push({ ...s, lufs, relative_db, direction_ok: !wrong });
  }
  // Normalizing the whole song can lift an already loud chorus above
  // standard +3 dB. Reduce the global mix gain just enough to avoid that.
  const trim = Math.max(0, ...measured.map((s) => s.relative_db - 3));
  return { arc: measured, lufs: overall, normalization_lufs: overall == null ? null : round(overall + trim, 2) };
}

function trackBeats(mono: Float32Array, period: number) {
  const env = onsetEnvelope(mono);
  const phase = fold(env, period).phase;
  const count = Math.floor((mono.length / ANALYSIS_RATE - phase) / period);
  if (count < 5) throw new Error("Music take is too short to fit.");
  const beats = Array.from({ length: count }, (_, i) => {
    const t = phase + i * period,
      center = Math.round(t / HOP - FLUX_OFFSET);
    let strength = 0;
    for (let j = Math.max(0, center - 3); j <= center + 3; j++) strength = Math.max(strength, env[j]);
    const drift = wrap(fold(env, period, t - 2, t + 2).phase - phase, period);
    // Include the attack even when it anticipates the clock by a few ms.
    return { t, strength, offGrid: Math.abs(drift) > 0.06, db: level(mono, t - FRAME, period) };
  });
  const usual = median(beats.map((b) => b.db)),
    normal = median(beats.map((b) => b.strength));
  if (usual < -90 || !normal) throw new Error("The music take has no sustained pulse.");
  for (const b of beats) {
    b.db -= usual;
    b.strength /= normal;
  }
  return { beats, usual };
}

type Beat = ReturnType<typeof trackBeats>["beats"][number];
type Cue = { beat: number; weight: number };

// One DP state per possible source beat at the beginning of a film bar.
// Staying costs nothing. A skip costs 4, revisiting earlier music costs 10.
function chooseBars(
  beats: Beat[],
  energy: Float64Array,
  cues: Cue[],
  hush: Range,
  chorus: Range,
  intro: (s: number) => number,
) {
  const count = energy.length;
  const weights = new Float64Array(count);
  for (const c of cues) weights[c.beat] += c.weight;
  const gain = (b: number, s: number) => {
    const hit = beats[s];
    if (!hit || hit.db < -15) return -Infinity;
    let score = weights[b] * 4 * Math.min(hit.strength, 4) - (hit.offGrid ? 1 : 0);
    // Match relative levels across the whole arc. Bound each contribution
    // so one transient alone cannot pay for a cut.
    score += 0.4 * energy[b] * Math.max(-6, Math.min(hit.db, 6));
    if (b >= hush[0] && b < hush[1]) score -= 0.3 * Math.min(hit.db, 6);
    // Reward sustained chorus energy. An isolated sting must not make
    // replaying the same loud bar more profitable than playing through.
    if (b >= chorus[0] && b < chorus[1]) score += 0.6 * Math.min(hit.db, 6);
    return score;
  };
  const back: Int32Array[] = [];
  let scores = new Float64Array(beats.length);
  for (let b = 0; b < count; b += 4) {
    const next = new Float64Array(beats.length),
      prev = new Int32Array(beats.length);
    for (let s = 0; s < beats.length; s++) {
      next[s] = b ? -Infinity : intro(s);
      if (b) {
        for (let k = -10; k <= 10; k++) {
          if (k === -1) continue; // never loop the same bar
          const j = s - 4 - k * 4;
          if (j < 0 || j >= beats.length) continue;
          const score = scores[j] - (k === 0 ? 0 : k < 0 ? 10 : 4);
          if (score > next[s]) {
            next[s] = score;
            prev[s] = j;
          }
        }
      }
      for (let i = 0; i < 4 && b + i < count; i++) next[s] += gain(b + i, s + i);
    }
    back.push(prev);
    scores = next;
  }
  const best = Math.max(...scores);
  if (!Number.isFinite(best)) throw new Error("No continuous path through the take without a gap.");
  let s = scores.indexOf(best);
  const src = new Int32Array(count);
  for (let bar = back.length - 1; bar >= 0; bar--) {
    for (let j = 0; j < 4 && 4 * bar + j < count; j++) src[4 * bar + j] = s + j;
    s = back[bar][s];
  }
  return src;
}

function automate(out: Int16Array, arc: TimedArc) {
  if (!arc.length) return;
  // Leave headroom for the maximum boost without clipping stereo peaks.
  // The mixer measures the finished WAV and restores the lane's standard.
  let peak = 0;
  for (const sample of out) peak = Math.max(peak, Math.abs(sample));
  const headroom = Math.min(1, 32767 / (peak * 10 ** (3 / 20)));
  let frame = 0,
    gain = headroom * 10 ** (arc[0].gain_db / 20);
  function rampTo(time: number, target: number) {
    const end = Math.min(out.length / 2, Math.round(time * RATE));
    const step = (target - gain) / Math.max(1, end - frame);
    for (; frame < end; frame++, gain += step) {
      out[2 * frame] = Math.round(out[2 * frame] * gain);
      out[2 * frame + 1] = Math.round(out[2 * frame + 1] * gain);
    }
    gain = target;
  }
  for (let i = 1; i < arc.length; i++) {
    const { start, end, gain_db } = arc[i];
    const half = Math.min(0.25, (start - arc[i - 1].start) / 2, (end - start) / 2);
    rampTo(start - half, gain);
    rampTo(start + half, headroom * 10 ** (gain_db / 20));
  }
  rampTo(out.length / 2 / RATE, gain);
}

function assemble(
  x: Int16Array,
  beats: Beat[],
  src: Int32Array,
  phase: number,
  period: number,
  seconds: number,
  arc: TimedArc,
) {
  const frames = Math.ceil(seconds * RATE);
  const wav = Buffer.alloc(44 + frames * 4);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(4 * RATE, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(frames * 4, 40);
  const out = new Int16Array(wav.buffer, wav.byteOffset + 44, frames * 2);
  const segments = [];
  for (let a = 0, b = 1; b <= src.length; b++) {
    if (b < src.length && src[b] === src[b - 1] + 1) continue;
    const t = a ? phase + a * period : 0,
      end = Math.min(seconds, phase + b * period);
    const source = beats[src[a]].t - (a ? 0 : phase);
    const start = Math.round(t * RATE),
      offset = Math.round(source * RATE);
    const n = (b === src.length ? frames : Math.round(end * RATE)) - start;
    if (n <= 0 || offset < 0 || (offset + n) * 2 > x.length) throw new Error("The take does not cover the film.");
    // Crossfade *into* the bar line, keeping the new downbeat at full strength.
    const fade = a ? Math.min(CROSSFADE, offset, start) : 0;
    for (let i = 0; i < 2 * fade; i++) {
      const j = (start - fade) * 2 + i,
        f = Math.floor(i / 2) / fade;
      out[j] = Math.round((1 - f) * out[j] + f * x[(offset - fade) * 2 + i]);
    }
    out.set(x.subarray(offset * 2, (offset + n) * 2), start * 2);
    segments.push({ film_s: [round(t), round(end)], take_s: round(source), beats: b - a, take_beat: src[a] });
    a = b;
  }
  automate(out, arc);
  return { wav, segments, mono: downmix(out) };
}

function continuity(mono: Float32Array, joins: number[], period: number, phase: number) {
  const env = onsetEnvelope(mono);
  const ms = (delta: number) => Math.round(1000 * wrap(delta, period)) || 0;
  const windows = [];
  for (let t = 0; t < Math.max(0.1, mono.length / ANALYSIS_RATE - 4); t += 2)
    windows.push([t, ms(fold(env, period, t, t + 4).phase - phase)]);
  const across = joins.map((t) => [t, ms(fold(env, period, t, t + 2).phase - fold(env, period, t - 2, t).phase)]);
  return {
    method:
      "Onset phase relative to the film grid in 4 s windows. Join steps compare the 2 s before and after each cut.",
    phase_ms_per_window: windows,
    across_joins_ms: across,
    max_abs_join_ms: Math.max(0, ...across.map((j) => Math.abs(j[1]))),
  };
}

export async function fitScore(options: {
  take: string;
  words: Word[];
  spec: FitSpec;
  arc?: ArcSection[];
  out: string;
  seconds?: number;
  voice?: string | number;
  expectedBpm?: number;
}) {
  const { take, words, spec, out, voice, expectedBpm } = options;
  validateFit(words, spec);
  const seconds = options.seconds ?? words.at(-1)!.end + 1;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds < words.at(-1)!.end)
    throw new Error("Invalid film duration.");
  const arc = timedArc(options.arc ?? [], words, seconds);
  const raw = await monoAudio(take);
  if (raw.length / ANALYSIS_RATE < seconds) throw new Error("The music take is shorter than the film.");
  const takeBpm = estimateTempo(onsetEnvelope(raw), expectedBpm);
  const times = spec.accents.map((a) => words[a.i].start);
  let grid = searchGrid(times, takeBpm);
  // Leave half a frame for transient drift from atempo when possible.
  if (grid.worst > FRAME / 2) {
    const span = Math.min(0.03, Math.abs(grid.bpm / takeBpm - 1) + 0.002);
    try {
      grid = searchGrid(times, takeBpm, span, FRAME / 2);
    } catch {
      /* only the full one-frame tolerance has a solution */
    }
  }
  const { bpm, phase } = grid;
  const period = 60 / bpm,
    rate = Math.abs(bpm - takeBpm) < 1e-8 ? 1 : bpm / takeBpm;
  const pcm = await decode(take, false, rate);
  const stereo = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2),
    mono = downmix(stereo);
  const { beats, usual } = trackBeats(mono, period);
  const filmBeat = (i: number) => Math.round((words[i].start - phase) / period);
  const cues = spec.accents.map((a) => ({ beat: filmBeat(a.i), weight: a.w ?? 1 }));
  const count = Math.max(1, Math.ceil((seconds - phase) / period), ...cues.map((c) => c.beat + 1));
  const boundary = (i: number) => (i === 0 ? 0 : i === words.length ? count : Math.max(0, filmBeat(i)));
  const span = (r?: Range): Range => (r ? [boundary(r[0]), boundary(r[1])] : [0, 0]);
  const energy = new Float64Array(count);
  for (const s of arc) energy.fill(s.gain_db / 3, boundary(s.from_word), boundary(s.to_word + 1));
  const src = chooseBars(beats, energy, cues, span(spec.hush), span(spec.chorus), (s) => {
    const t = beats[s].t - phase;
    if (t < 0) return -Infinity; // never pad the opening with silence
    const head = level(mono, t, 0.25) - usual,
      start = level(mono, t, 2) - usual;
    return Math.min(0, head + 6) + Math.min(0, start + 3);
  });
  const result = assemble(stereo, beats, src, phase, period, seconds, arc);
  const accents = spec.accents.map(({ i }, k) => {
    const beat = cues[k].beat,
      time = phase + beat * period,
      delta = words[i].start - time;
    const hit = beats[src[beat]];
    return {
      i,
      word: words[i].word,
      beat,
      beat_s: round(time),
      word_s: round(words[i].start),
      offset_ms: Math.round(1000 * delta) || 0,
      ok: Math.abs(delta) <= FRAME + 1e-8,
      take_accent: round(hit.strength, 1),
      take_level_db: round(hit.db, 1),
    };
  });
  const pace = typeof voice === "string" ? await voiceOnsets(voice) : (voice ?? null);
  const density = densityCheck(pace, onsetsPerSecond(result.mono), bpm);
  const pulse = continuity(
    result.mono,
    result.segments.slice(1).map((s) => s.film_s[0]),
    period,
    phase,
  );
  const warnings = [...density.warnings];
  if (pulse.max_abs_join_ms > 100) warnings.push("Check the pulse at joins over 100 ms");
  for (const a of accents) {
    if (a.take_accent <= 1) warnings.push(`Accent on "${a.word}" is no stronger than the median beat`);
  }
  fs.writeFileSync(out, result.wav);
  const levels = arc.length
    ? await checkArc(out, arc, result.mono, seconds, warnings)
    : { arc: [], lufs: null, normalization_lufs: null };
  const report = {
    take: path.basename(take),
    take_bpm: takeBpm,
    grid_bpm: round(bpm),
    grid_phase_s: round(phase),
    atempo: round(rate, 6),
    accents,
    accents_ok: accents.every((a) => a.ok),
    accent_median: round(median(beats.map((b) => b.strength)), 1),
    segments: result.segments,
    continuity: pulse,
    density,
    warnings,
    spec,
    ...levels,
  };
  fs.writeFileSync(out.replace(/\.wav$/i, "") + ".fit.json", JSON.stringify(report, null, 2));
  return report;
}
