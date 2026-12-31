// Scene time is in frames at 30 fps. Build tracks once, then seek with .at(frame), including fractional frames.
import { pchip } from './camera.js';

const smooth = (u) => u * u * (3 - 2 * u);
const easing = {
  soft: smooth,
  snap: (u) => smooth(smooth(u)),
  launch: (u) => 1 - (1 - u) ** 3,
  fall: (u) => u * u,
  settle: (u) => 1 + (u - 1) ** 2 * (2.5 * u - 1),
  hold: () => 0, // change on the destination frame
};

export const validId = (s) => typeof s === 'string' && /^[a-z][a-z0-9_-]{0,63}$/i.test(s) && !Object.hasOwn(Object.prototype, s);
const vector = (v, n) => Array.isArray(v) && v.length === n && Array.from(v).every(Number.isFinite);
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (channels) => '#' + channels.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');

function keyFrames(keys) {
  if (!Array.isArray(keys) || !keys.length || keys.length > 4096) throw new Error('Expected 1 to 4096 keys');
  const frames = [];
  for (const key of keys) {
    const f = key?.frame;
    if (!Number.isSafeInteger(f) || f <= (frames.at(-1) ?? -1)) throw new Error('Keys need strictly increasing non-negative integer frames');
    frames.push(f);
  }
  return frames;
}

// Last key reached, clamped at either end. No cursor to invalidate on a backwards seek.
function keyAt(frames, frame) {
  if (!Number.isFinite(frame)) throw new Error('Expected a finite frame');
  let lo = 0, hi = frames.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid] <= frame) lo = mid;
    else hi = mid;
  }
  return lo;
}

// track([{ frame: 0, value: 0 }, { frame: 30, value: 1, ease: 'launch', anticipate: true }])
// Use numbers, 2-4 component arrays or #rrggbb strings. Options describe the move INTO a key.
export function track(keys) {
  const frames = keyFrames(keys), first = keys[0].value;
  const colour = typeof first === 'string', scalar = typeof first === 'number';
  const values = keys.map(({ value }) => {
    if (scalar && Number.isFinite(value)) return [value];
    if (colour && typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)) return rgb(value);
    if (Array.isArray(first) && first.length >= 2 && first.length <= 4 && vector(value, first.length)) return value.slice();
    throw new Error('Track values must be matching finite numbers, vectors or #rrggbb colours');
  });
  const moves = keys.map(({ ease, anticipate = false }) => {
    if (ease !== undefined && (typeof ease !== 'string' || !Object.hasOwn(easing, ease))) throw new Error('Unknown track easing');
    if (typeof anticipate !== 'boolean' || (anticipate && ease === 'hold')) throw new Error('Invalid track anticipation');
    return { ease, anticipate };
  });
  const curves = values[0].map((_, j) => pchip(frames, values.map((v) => v[j])));
  const sample = (frame) => {
    const i = keyAt(frames, frame);
    if (frame <= frames[i] || i === frames.length - 1) return values[i].slice();
    const { ease, anticipate } = moves[i + 1];
    if (!ease && !anticipate) return curves.map((curve) => curve(frame));
    const u = (frame - frames[i]) / (frames[i + 1] - frames[i]);
    const shape = easing[ease ?? 'soft'];
    // Reserve the first fifth of the move for a reverse wind-up of 1/8 of the travel.
    let progress = shape(u);
    if (anticipate) progress = u < 0.2 ? -0.125 * smooth(5 * u) : 1.125 * shape((u - 0.2) / 0.8) - 0.125;
    return mix(values[i], values[i + 1], progress);
  };
  return { at(frame) {
    const v = sample(frame);
    if (!v.every(Number.isFinite)) throw new Error('Non-finite track sample');
    return scalar ? v[0] : colour ? hex(v) : v;
  } };
}

// Damped secondary motion for a numeric or vector track. Each recent displacement contributes
// the remaining spring response to that step. The envelope reaches zero at the end of the window.
export function follow(source, { frames = 18 } = {}) {
  if (!Number.isInteger(frames) || frames < 4 || frames > 120) throw new Error('follow needs 4 to 120 frames');
  const residual = Array.from({ length: frames }, (_, i) => {
    const u = i / frames, w = 3 * Math.PI;
    return (1 - smooth(u)) * Math.exp(-5 * u) * (Math.cos(w * u) + 5 / w * Math.sin(w * u));
  });
  const sample = (f) => {
    const value = source.at(f);
    if (Array.isArray(value)) return value;
    if (typeof value === 'number') return [value];
    throw new Error('follow needs a number or vector track');
  };
  return { at(frame) {
    let current = sample(frame);
    const result = current.slice();
    for (let i = 0; i < frames; i++) {
      const previous = sample(frame - i - 1);
      for (let j = 0; j < result.length; j++) result[j] += (previous[j] - current[j]) * residual[i];
      current = previous;
    }
    return result.length === 1 ? result[0] : result;
  } };
}

// stagger(move, i, 3) starts item i three frames after its predecessor.
export function stagger(source, index, gap) {
  if (![index, gap].every((v) => Number.isSafeInteger(v) && v >= 0) || !Number.isSafeInteger(index * gap))
    throw new Error('stagger needs a non-negative integer index and frame gap');
  return { at: (frame) => source.at(frame - index * gap) };
}

// Pass directly to cameraPath() or .key(). Width is the visible world width at look,
// aspect is W/H, fov is vertical in degrees and direction points from the camera to look.
export function frameSubject({ look, width, aspect, fov = 50, direction = [0, 0, -1] }) {
  if (!vector(look, 3) || !vector(direction, 3) || ![width, aspect, fov].every((v) => Number.isFinite(v) && v > 0) || fov >= 180)
    throw new Error('frameSubject needs a 3D target and direction, positive width and aspect, and a vertical FOV between 0 and 180');
  const length = Math.hypot(...direction), distance = width / (2 * aspect * Math.tan(fov * Math.PI / 360));
  if (!length || !Number.isFinite(length) || !Number.isFinite(distance) || distance <= 0) throw new Error('Invalid view direction or distance');
  const pos = look.map((x, i) => x - direction[i] / length * distance);
  if (!pos.every(Number.isFinite)) throw new Error('Invalid camera position');
  return { pos, look: look.slice(), fov, distance };
}

// focusTrack({ latch: [0,1,0], gear: movingTrack }, [{ frame: 0, subject: 'latch' }, ...])
// Blend both targets at the requested time so the camera can follow moving subjects through a handover.
export function focusTrack(subjects, keys) {
  const frames = keyFrames(keys);
  const targets = keys.map(({ subject }) => {
    if (!validId(subject) || !Object.hasOwn(subjects, subject)) throw new Error('Unknown focus subject');
    const target = subjects[subject];
    if (vector(target, 3)) {
      const point = target.slice();
      return () => point.slice();
    }
    if (typeof target !== 'object' || Array.isArray(target) || typeof target?.at !== 'function') throw new Error('Expected a 3D focus point or track');
    return (f) => {
      const point = target.at(f);
      if (!vector(point, 3)) throw new Error('Expected a 3D focus point');
      return point;
    };
  });
  return { at(frame) {
    const i = keyAt(frames, frame), point = targets[i](frame);
    if (frame <= frames[i] || i === frames.length - 1) return point;
    return mix(point, targets[i + 1](frame), smooth((frame - frames[i]) / (frames[i + 1] - frames[i])));
  } };
}

// Read own data fields only. Keep accessors, prototypes and unrecognised scene objects out of META.
const field = (obj, key) => Object.getOwnPropertyDescriptor(obj, key)?.value;
const record = (obj) => obj !== null && typeof obj === 'object' && !Array.isArray(obj);
// Sample displacement between consecutive rendered frames. A jump lands on
// the destination frame. Equal speeds use the earliest arrival.
export function peakSpeed(keys, from, to) {
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from || to - from > 18000)
    throw new Error('For moves longer than ten minutes specify the peak frame');
  const move = track(keys);
  const sample = f => {
    const v = move.at(f);
    if (typeof v === 'string') throw new Error('Peak speed needs a numeric movement track');
    return Array.isArray(v) ? v : [v];
  };
  let prev = sample(from), best = 0, peak = from;
  for (let f = from + 1; f <= to; f++) {
    const next = sample(f), speed = Math.hypot(...next.map((x, i) => x - prev[i]));
    if (!Number.isFinite(speed)) throw new Error('Invalid movement speed');
    if (speed > best * (1 + 1e-10)) { peak = f; best = speed; }
    prev = next;
  }
  return peak;
}

function soundCue(value, event) {
  const at = field(value, 'at'), name = field(value, 'name');
  const seconds = Object.hasOwn(value, 'seconds') ? field(value, 'seconds') : 1;
  const syncOffset = Object.hasOwn(value, 'syncOffset') ? field(value, 'syncOffset') : 0;
  if (!['start', 'peak', 'contact'].includes(at) ||
      (at === 'contact' && event.contact == null) || (at === 'peak' && event.peak == null && !event.track) ||
      typeof name !== 'string' || name.length > 40 || !/^[a-z0-9][a-z0-9 '-]*$/i.test(name) ||
      !Number.isFinite(seconds) || seconds < 0.5 || seconds > 4 ||
      !Number.isFinite(syncOffset) || syncOffset < 0 || syncOffset >= seconds)
    throw new Error(`Invalid sound for movement ${event.id}`);
  return { at, name, seconds, syncOffset };
}

export function directionMeta(direction, frames) {
  if (direction === undefined) return {};
  const input = record(direction) && field(direction, 'events');
  const count = Array.isArray(input) ? input.length : -1;
  if (!Number.isSafeInteger(frames) || frames < 1 || !Number.isInteger(count) || count < 0 || count > 512)
    throw new Error('plan.direction needs an events array of at most 512 entries and a valid scene length');
  const events = [], ids = new Set();
  let cues = 0;
  for (let i = 0; i < count; i++) {
    const event = field(input, i);
    if (!record(event)) throw new Error(`Invalid plan.direction event ${i}`);
    const id = field(event, 'id'), subject = field(event, 'subject'), from = field(event, 'from'), to = field(event, 'to');
    if (!validId(id) || ids.has(id) || !validId(subject) ||
        !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > to || to >= frames)
      throw new Error(`Invalid plan.direction event ${i}: expected a unique id, subject and inclusive scene frame range`);
    ids.add(id);
    const move = { id, subject, from, to };
    for (const key of ['peak', 'contact', 'target', 'effect', 'track', 'chars']) {
      if (!Object.hasOwn(event, key)) continue;
      const value = field(event, key);
      const ok = key === 'peak' || key === 'contact' ? Number.isInteger(value) && value >= from && value <= to
        : key === 'chars' ? Number.isInteger(value) && value > 0 && value <= 1024
        : key === 'target' || key === 'track' ? validId(value) : typeof value === 'boolean';
      if (!ok) throw new Error(`Invalid plan.direction event ${i} ${key}`);
      move[key] = value;
    }
    if (Object.hasOwn(event, 'sound')) {
      const value = field(event, 'sound');
      if (typeof value === 'boolean') move.sound = value; // earlier review flag
      else if (record(value) && ++cues <= 16) move.sound = soundCue(value, move);
      else throw new Error('Invalid sound or more than 16 sound cues');
    }
    events.push(move);
  }
  // Optional named key lists can also be passed to track(). Never publish live samplers.
  const result = { events };
  if (Object.hasOwn(direction, 'silences')) {
    const input = field(direction, 'silences');
    if (!Array.isArray(input) || input.length > 16) throw new Error('Invalid music silences');
    result.silences = Array.from({ length: input.length }, (_, i) => {
      const span = field(input, i);
      if (!record(span)) throw new Error('Invalid music silence');
      const from = field(span, 'from'), to = field(span, 'to'), recovery = field(span, 'recovery');
      if (![from, to, recovery].every(Number.isSafeInteger) || from < 0 || from >= to || to >= frames ||
          to - from > 300 || recovery < 1 || recovery > 300) throw new Error('Invalid music silence frames');
      return { from, to, recovery };
    });
  }
  const hasTracks = Object.hasOwn(direction, 'tracks');
  const lists = hasTracks ? field(direction, 'tracks') : [], tracks = [], names = new Set();
  if (!Array.isArray(lists) || lists.length > 512) throw new Error('Invalid direction tracks');
  let total = 0;
  for (let i = 0; i < lists.length; i++) {
    const list = field(lists, i), id = record(list) && field(list, 'id'), input = record(list) && field(list, 'keys');
    if (!validId(id) || names.has(id) || !Array.isArray(input) || total + input.length > 4096)
      throw new Error(`Invalid direction track ${i} or more than 4096 keys in total`);
    total += input.length;
    names.add(id);
    const keys = [];
    for (let j = 0; j < input.length; j++) {
      const key = field(input, j);
      if (!record(key)) throw new Error('Invalid direction track key');
      const frame = field(key, 'frame'), v = field(key, 'value');
      if (!Number.isInteger(frame) || frame >= frames || (Array.isArray(v) && v.length > 4)) throw new Error('Invalid direction track key');
      const value = Array.isArray(v) ? Array.from({ length: v.length }, (_, k) => field(v, k)) : v;
      keys.push({ frame, value, ease: field(key, 'ease'), anticipate: field(key, 'anticipate') });
    }
    track(keys); // same validation as the animation itself
    tracks.push({ id, keys });
  }
  if (hasTracks) result.tracks = tracks;
  for (const event of events) {
    if (event.sound?.at !== 'peak' || event.peak != null) continue;
    const movement = tracks.find(t => t.id === event.track);
    if (!movement) throw new Error(`Movement ${event.id} references missing track ${event.track}`);
    event.peak = peakSpeed(movement.keys, event.from, event.to);
  }
  return { direction: result };
}
