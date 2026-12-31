// The stage has already resolved peak frames. Keep key lists, meshes, camera
// positions and measurement data out of the editor message.
import { directionMeta, validId } from './direction.js';
import { unwarp } from './timewarp.js';

const maxFrames = 24 * 3600 * 30;
const lengthOK = n => Number.isSafeInteger(n) && n > 0 && n <= maxFrames;
const kinds = ['Dissolve', 'Shake', 'Kick', 'Plan hold', 'Wash', 'Flash', 'Emphasis'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// Used on both sides of postMessage. A scene can send its own ready message.
export function readTimelineDirection(raw, voiceFrames) {
  try {
    if (!record(raw) || !lengthOK(raw.frames) || !lengthOK(voiceFrames)) return;
    const { frames, accents } = raw;
    if (!Array.isArray(accents) || accents.length > 512) return;
    const spans = [];
    for (const a of accents) {
      if (!record(a) || !kinds.includes(a.kind) || !Number.isInteger(a.from) || !Number.isInteger(a.to) ||
          a.from < 0 || a.to < a.from || a.to >= frames || (a.subject !== undefined && !validId(a.subject))) return;
      spans.push({ kind: a.kind, from: a.from, to: a.to, subject: a.subject });
    }
    const map = raw.map == null ? null : [];
    if (map) {
      if (!Array.isArray(raw.map) || !raw.map.length || raw.map.length > 16384) return;
      for (const p of raw.map) {
        const prev = map.at(-1);
        if (!Array.isArray(p) || p.length !== 2 || ![0, 1].every(i =>
          Number.isFinite(p[i]) && p[i] >= 0 && p[i] <= 86400 && (!prev || p[i] > prev[i]))) return;
        map.push([p[0], p[1]]);
      }
    }
    if ((map ? Math.ceil(unwarp(map, frames / 30) * 30) : frames) !== voiceFrames) return;
    const { direction } = directionMeta({ events: raw.events, silences: raw.silences }, frames);
    return { frames, map, accents: spans, events: direction.events, silences: direction.silences };
  } catch {
    // A broken optional overlay must not prevent camera recovery.
    return;
  }
}

function cameraAccents(meta, frames) {
  const accents = [];
  const collect = (list, add) => {
    if (!Array.isArray(list)) return;
    for (let i = 0; i < Math.min(512, list.length) && accents.length < 512; i++) {
      const item = list[i];
      if (item && typeof item === 'object') add(item);
    }
  };
  const span = (kind, from, to, subject) => {
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < -frames || to >= 2 * frames ||
        from > to || to < 0 || from >= frames) return;
    accents.push({ kind, from: Math.max(0, from), to: Math.min(frames - 1, to), subject });
  };
  const burst = (kind, start, n) => {
    if (Number.isSafeInteger(start) && lengthOK(n)) span(kind, start, start + n - 1);
  };
  collect(meta.dissolves, d => burst('Dissolve', d.from, d.frames));
  collect(meta.shakes, s => burst('Shake', s.from, s.frames));
  collect(meta.kicks, k => burst('Kick', k.frame, k.frames));
  collect(meta.holds, h => { if (Array.isArray(h) && h.length === 2) span('Plan hold', h[0], h[1]); });
  collect(meta.washes, w => {
    if (w.amp == null && Number.isSafeInteger(w.frame) && lengthOK(w.frames)) span('Wash', w.frame - w.frames, w.frame);
    else if (Number.isFinite(w.amp)) burst('Flash', w.frame, w.frames);
  });
  collect(meta.emphasis, e => span('Emphasis', e.from, e.to, validId(e.mesh) ? e.mesh : undefined));
  return accents;
}

export function timelineDirection(meta, frames, map, voiceFrames) {
  try {
    if (!record(meta?.direction) || !lengthOK(frames)) return;
    const { events, silences = [] } = meta.direction;
    const accents = cameraAccents(meta, frames);
    return readTimelineDirection({ frames, map, accents, events, silences }, voiceFrames);
  } catch {
    // Custom camera metadata can contain throwing accessors.
    return;
  }
}
