// Review runs on the exported 30 fps timeline. Only data crosses the browser boundary.
import { sceneAudio, type SceneAudio, type Silence, type Sound } from "../sound/soundSync";
import { directionMeta } from "../../../kit/direction.js";
import { unwarp } from "../../../kit/timewarp.js";

type Span = { from: number; to: number };
type Movement = Span & {
  id: string;
  subject: string;
  peak?: number;
  contact?: number;
  sound?: boolean | Sound;
  track?: string;
  target?: string;
  effect?: boolean;
  chars?: number;
};
type Text = Span & { chars: number; box: number[] };
export type ReviewPlan = {
  frames: number;
  audio?: SceneAudio;
  payoff?: number;
  events: Movement[];
  tracks: string[];
  targets: Set<string>;
  effects: Span[];
  text: Text[];
};
export type Sample = { frame: number; brightness: number[]; boxes?: Map<string, number[] | null> };

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const integer = (v: unknown, min: number, max: number): v is number =>
  Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const time = (f: number) => +(f / 30).toFixed(2) + "s";
const ascending = (a: number, b: number) => a - b;
const box = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === 4 && v.every(Number.isFinite) && v[0] <= v[2] && v[1] <= v[3];

export function validateReview(raw: unknown, frames: number): ReviewPlan {
  if (
    !object(raw) ||
    !integer(frames, 1, 30 * 3600 * 24) ||
    !integer(raw.frames, 1, 30 * 3600 * 24) ||
    !object(raw.direction)
  )
    throw new Error("Invalid direction metadata or scene length");
  // Validate again here even though stage normally publishes a clean copy.
  const {
    events,
    tracks = [],
    silences,
  } = directionMeta(raw.direction, raw.frames).direction as {
    events: Movement[];
    silences?: Silence[];
    tracks?: { id: string }[];
  };
  const audio = sceneAudio(raw.frames, events, silences);
  const names = new Set(events.map((e) => e.target ?? e.subject));
  if (!Array.isArray(raw.targets) || raw.targets.length > 512 || !raw.targets.every((t) => names.has(t)))
    throw new Error("Invalid direction targets");
  const targets = new Set<string>(raw.targets),
    trackIds = tracks.map((t) => t.id);
  const map = raw.map;
  if (
    map != null &&
    (!Array.isArray(map) ||
      !map.length ||
      map.length > 16384 ||
      !map.every(
        (p, i) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every((v, j) => Number.isFinite(v) && v >= 0 && v <= 86400 && (!i || v > map[i - 1][j])),
      ))
  )
    throw new Error("Invalid review time map");
  const expected = map ? Math.ceil(unwarp(map, raw.frames / 30) * 30) : raw.frames;
  if (expected !== frames) throw new Error("Direction metadata does not match the scene duration");
  const voice = (f: number) => Math.max(0, Math.min(frames - 1, Math.round(unwarp(map, f / 30) * 30)));
  const effects: Span[] = [],
    text: Text[] = [];
  for (const e of events) {
    if (e.target && !targets.has(e.target)) throw new Error(`Movement ${e.id} references missing target ${e.target}`);
    if (e.track && !trackIds.includes(e.track)) throw new Error(`Movement ${e.id} references missing track ${e.track}`);
    e.from = voice(e.from);
    e.to = voice(e.to);
    if (e.peak != null) e.peak = voice(e.peak);
    if (e.contact != null) e.contact = voice(e.contact);
    if (e.effect) effects.push(e);
  }
  if (!Array.isArray(raw.effects) || raw.effects.length > 1024 || !Array.isArray(raw.text) || raw.text.length > 4096)
    throw new Error("Invalid review measurements");
  for (const e of raw.effects) {
    if (object(e) && integer(e.from, -raw.frames, raw.frames - 1) && integer(e.to, Math.max(0, e.from), raw.frames * 2))
      effects.push({ from: voice(e.from), to: voice(e.to) });
  }
  for (const t of raw.text) {
    if (
      object(t) &&
      integer(t.from, 0, raw.frames - 1) &&
      integer(t.to, t.from, raw.frames) &&
      integer(t.chars, 1, 1024) &&
      box(t.box)
    )
      text.push({ from: voice(t.from), to: voice(t.to), chars: t.chars, box: t.box });
  }
  const payoff = integer(raw.payoff, 0, raw.frames - 1) ? voice(raw.payoff) : undefined;
  return { frames, audio, events, tracks: trackIds, targets, effects, text, payoff };
}

function spread(frames: number[], limit: number) {
  const sorted = [...new Set(frames)].sort(ascending);
  if (sorted.length <= limit) return sorted;
  return Array.from({ length: limit }, (_, i) => sorted[Math.round((i * (sorted.length - 1)) / (limit - 1))]);
}

export function reviewFrames({ frames, events, payoff }: ReviewPlan) {
  const count = Math.max(6, Math.min(12, Math.round(frames / 150)));
  const stills = new Set([0, frames - 1]);
  if (payoff != null) stills.add(payoff);
  for (let i = 0; i < count; i++) stills.add(Math.floor(((i + 0.5) * frames) / count));
  const accents = events.flatMap((e) => [e.contact, e.peak].filter((f): f is number => f != null));
  const moves = events.flatMap((e) => [e.from, Math.round((e.from + e.to) / 2), e.to]);
  // Keep the image budget bounded, even for hundreds of overlapping events.
  for (const f of spread(accents, 8)) stills.add(f);
  for (const f of spread(moves, 8)) if (stills.size < count + 11) stills.add(f);
  const scan = new Set([...stills, ...spread(moves, 120), ...spread(accents, 60)]);
  for (const f of stills) {
    if (f > 0) scan.add(f - 1);
    if (f + 1 < frames) scan.add(f + 1);
  }
  for (let f = 15; f < frames; f += Math.max(15, Math.ceil(frames / 240))) scan.add(f);
  return { stills: [...stills].sort(ascending), scan: [...scan].sort(ascending) };
}

export function readSample(raw: unknown, frame: number, names: string[]) {
  if (
    !object(raw) ||
    !Array.isArray(raw.pixels) ||
    raw.pixels.length !== 32 * 32 * 4 ||
    !raw.pixels.every((p) => integer(p, 0, 255)) ||
    !Array.isArray(raw.boxes) ||
    raw.boxes.length !== names.length
  )
    throw new Error(`Invalid frame measurements at ${time(frame)}`);
  const pixels: number[] = raw.pixels,
    brightness = [],
    boxes = new Map<string, number[] | null>();
  for (let i = 0; i < pixels.length; i += 4)
    brightness.push(0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]);
  for (const [i, b] of raw.boxes.entries()) {
    if (b !== null && !box(b)) throw new Error(`Invalid subject bounds at ${time(frame)}`);
    boxes.set(names[i], b);
  }
  return { frame, brightness, boxes, pixels };
}

const difference = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;

// Two independent seek-away/return pairs. Ignore tiny GPU differences and one-off warm-up changes.
export function seekError(frame: number, first: number[], back: number[], second: number[], again: number[]) {
  const changed = (a: number[], b: number[]) => difference(a, b) > 0.5 || a.some((v, i) => Math.abs(v - b[i]) > 24);
  return changed(first, back) && changed(second, again)
    ? `Seeking back to ${time(frame)} repeatedly changes the picture. Make updates independent of playback history.`
    : "";
}

export function pictureWarnings(samples: Sample[], effects: Span[]) {
  const warnings: string[] = [];
  const means = samples.map(({ brightness: b }) => b.reduce((sum, v) => sum + v, 0) / b.length);
  const declared = (a: number, b: number) => effects.some((e) => e.from <= b && e.to >= a);
  let staticStart = 0,
    reported = false,
    flash = -1;
  for (const [i, { frame, brightness: b }] of samples.entries()) {
    const prev = samples[i - 1],
      next = samples[i + 1];
    if (!declared(frame, frame)) {
      if (Math.max(...b) - Math.min(...b) < 4) warnings.push(`${time(frame)} blank or nearly uniform frame`);
      else if (b.filter((v) => v <= 3 || v >= 252).length / b.length > 0.85)
        warnings.push(`${time(frame)} severe shadow or highlight clipping`);
    }
    if (!prev) continue;
    if (difference(b, samples[staticStart].brightness) > 0.6 || frame - prev.frame > 30) {
      staticStart = i;
      reported = false;
    } else if (!reported && frame - samples[staticStart].frame >= 60) {
      warnings.push(`${time(samples[staticStart].frame)}–${time(frame)} unexpectedly static picture`);
      reported = true;
    }
    if (i === flash + 1 || frame - prev.frame > 15 || declared(prev.frame, frame)) continue;
    const jump = means[i] - means[i - 1];
    if (Math.abs(jump) < 65) continue;
    if (
      next &&
      next.frame - prev.frame <= 6 &&
      Math.abs(means[i + 1] - means[i - 1]) < 20 &&
      !declared(frame, next.frame)
    ) {
      flash = i;
      warnings.push(`${time(frame)} possible accidental flash`);
    } else warnings.push(`${time(prev.frame)}–${time(frame)} abrupt lighting change`);
  }
  return warnings;
}

// Objects that pass through each other: one line per pair, with the first time it happens and where.
export function overlapWarnings(raw: { frame: number; found: unknown }[]) {
  const pairs = new Map<string, { frame: number; at: number[]; count: number }>();
  for (const { frame, found } of raw) {
    if (!Array.isArray(found) || found.length > 20) throw new Error("Invalid overlap data");
    const names = new Set<string>();
    for (const o of found) {
      if (
        !object(o) ||
        typeof o.a !== "string" ||
        typeof o.b !== "string" ||
        o.a.length > 64 ||
        o.b.length > 64 ||
        !Array.isArray(o.at) ||
        o.at.length !== 3 ||
        !o.at.every(Number.isFinite)
      )
        throw new Error("Invalid overlap data");
      const key = `${o.a} and ${o.b}`.replace(/[^\w .:-]/g, "");
      const seen = pairs.get(key);
      if (!seen) pairs.set(key, { frame, at: o.at, count: 1 });
      else if (!names.has(key)) seen.count++;
      names.add(key);
    }
  }
  return [...pairs].map(
    ([key, { frame, at, count }]) =>
      `${key} pass through each other at ${time(frame)}${count > 1 ? ` and ${count - 1} more frames` : ""}, near [${at.join(", ")}]`,
  );
}

export function reviewWarnings(plan: ReviewPlan, samples: Sample[], style: string, landscape: boolean) {
  const warnings: string[] = [];
  const wide =
    /^(isometric|miniature|globe|paper-map|factory-flow|exploded-view|science-figure|blueprint|pixel-diorama)$/.test(
      style,
    );
  const close = /^(microscope|teardown|x-ray)$/.test(style);
  const starts = new Map<number, number>();
  function checkText({ from, to }: Span, chars: number, bounds?: number[] | null) {
    if (bounds) {
      const [x, y, r, b] = bounds;
      const outside = landscape
        ? x < 0.05 || y < 0.05 || r > 0.95 || b > 0.95
        : x < 65 / 1080 || y < 270 / 1920 || r > 960 / 1080 || b > 1250 / 1920;
      if (outside) warnings.push(`${time(from)} text outside the safe area`);
    }
    // Allow 20 characters per second, with a five-frame minimum even for one symbol.
    if (to - from + 1 < Math.max(5, chars * 1.5)) warnings.push(`${time(from)} text may be too brief to read`);
  }
  let cursor = 0;
  const gap = (end: number) => {
    if (end - cursor >= 90) warnings.push(`${time(cursor)}–${time(end)} inactive span with no planned movement`);
  };
  for (const id of plan.tracks)
    if (!plan.events.some((e) => e.track === id)) warnings.push(`Unused movement track ${id}`);
  for (const e of [...plan.events].sort((a, b) => a.from - b.from)) {
    gap(e.from);
    cursor = Math.max(cursor, e.to + 1);
    starts.set(e.from, (starts.get(e.from) ?? 0) + 1);
    if (e.contact != null && (!e.sound || (e.sound !== true && e.sound.at !== "contact")))
      warnings.push(`${time(e.contact)} ${e.id} has no planned contact sound`);
    const active = samples.filter((s) => s.frame >= e.from && s.frame <= e.to);
    if (
      !e.chars &&
      !e.effect &&
      active.length >= 3 &&
      active.every((s) => difference(s.brightness, active[0].brightness) < 0.1)
    )
      warnings.push(`${time(e.from)} ${e.id} may be unused, no visible movement in sampled frames`);
    const name = e.target ?? e.subject;
    const focus = e.contact ?? e.peak ?? (e.from + e.to) / 2;
    const s = active
      .filter((s) => s.boxes?.has(name))
      .sort((a, b) => Math.abs(a.frame - focus) - Math.abs(b.frame - focus))[0];
    const bounds = s?.boxes?.get(name);
    if (e.chars) checkText(e, e.chars, bounds);
    if (!s || bounds === undefined) continue;
    if (!bounds) {
      warnings.push(`${time(s.frame)} ${name} is out of view`);
      continue;
    }
    const [x, y, r, b] = bounds,
      w = r - x,
      h = b - y;
    const visible = Math.max(0, Math.min(r, 1) - Math.max(x, 0)) * Math.max(0, Math.min(b, 1) - Math.max(y, 0));
    if (visible < w * h * (close ? 0.25 : 0.8)) warnings.push(`${time(s.frame)} ${name} appears cropped`);
    else if (Math.max(w, h) < (wide ? 0.04 : 0.12)) warnings.push(`${time(s.frame)} ${name} may be too small`);
  }
  gap(plan.frames);
  for (const [frame, count] of starts)
    if (count > 3) warnings.push(`${time(frame)} ${count} simultaneous movement starts`);
  for (const t of plan.text) checkText(t, t.chars, t.box);
  return [...warnings, ...pictureWarnings(samples, plan.effects)];
}

// Retain the full probe schedule. Give the most useful frames larger tiles,
// and put every remaining sample on a second sheet for continuity checks.
export function reviewSheets(frames: number[], plan?: Pick<ReviewPlan, "events" | "payoff">, blocked: number[] = []) {
  const key = new Set([frames[0], frames.at(-1)!]);
  if (plan?.payoff != null) key.add(plan.payoff);
  const accents = plan?.events.flatMap((e) => [e.contact, e.peak]) ?? [];
  const moves = plan?.events.flatMap((e) => [e.from, Math.round((e.from + e.to) / 2), e.to]) ?? [];
  for (const candidates of [blocked, accents, moves, frames]) {
    const pool = frames.filter((f) => candidates.includes(f) && !key.has(f));
    while (pool.length && key.size < 6) {
      // Farthest first avoids spending all the large tiles on adjacent events.
      const distance = (f: number) => Math.min(...[...key].map((k) => Math.abs(f - k)));
      pool.sort((a, b) => distance(b) - distance(a));
      key.add(pool.shift()!);
    }
  }
  return [frames.filter((f) => key.has(f)), frames.filter((f) => !key.has(f))].filter((group) => group.length);
}

export function sheetLayout(count: number, landscape: boolean) {
  const columns = Math.min(count, Math.round(Math.sqrt(count * (landscape ? 9 / 16 : 16 / 9))));
  const rows = Math.ceil(count / columns);
  const unit = Math.min(48, Math.floor(1536 / Math.max(columns * (landscape ? 16 : 9), rows * (landscape ? 9 : 16))));
  return { columns, rows, width: unit * (landscape ? 16 : 9), height: unit * (landscape ? 9 : 16) };
}
