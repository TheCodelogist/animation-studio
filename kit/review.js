// Installed only in the sealed review page. Return numbers and bounded identifiers,
// never scene objects, caption strings or executable callbacks.
import { CAPTION, captionBounds } from './captions.js';
import { TW, warp } from './timewarp.js';
import { findOverlaps } from './overlap.js';

// Camera metadata uses the end of a wash and the start of a flash or dissolve.
export function cameraEffects(meta, frames) {
  const effects = [];
  for (const w of (Array.isArray(meta.washes) ? meta.washes.slice(0, 512) : [])) {
    if (Number.isInteger(w?.frame) && Number.isInteger(w.frames) && w.frames > 0 && w.frames <= frames)
      effects.push({ from: w.amp == null ? w.frame - w.frames : w.frame, to: w.amp == null ? w.frame : w.frame + w.frames - 1 });
  }
  for (const d of (Array.isArray(meta.dissolves) ? meta.dissolves.slice(0, 512) : [])) {
    if (Number.isInteger(d?.from) && Number.isInteger(d.frames) && d.frames > 0 && d.frames <= frames)
      effects.push({ from: d.from, to: d.from + d.frames - 1 });
  }
  return effects;
}

export function createReview({ scene, camera, THREE, renderer, overlay, frames }, meta, captions) {
  const objects = new Map();
  for (const e of meta.direction.events) {
    const name = e.target ?? e.subject;
    if (objects.has(name)) continue;
    const obj = scene.getObjectByName(name);
    if (obj) objects.set(name, obj);
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const text = [];
  function info() {
    text.length = 0;
    if (CAPTION.on) for (const c of captions.slice(0, 4096)) {
      if (typeof c.text !== 'string' || c.text.length > 1024) continue;
      text.push({ from: c.from, to: c.to, chars: c.text.trim().length, box: captionBounds(g, c.text) });
    }
    return { frames, map: TW, direction: meta.direction, payoff: meta.payoff, targets: [...objects.keys()], text, effects: cameraEffects(meta, frames) };
  }

  // Project the unclipped world bounds after the saved camera and module updates.
  function bounds(name) {
    const obj = objects.get(name);
    for (let o = obj; o; o = o.parent) if (!o.visible) return null;
    const b = new THREE.Box3().setFromObject(obj);
    if (b.isEmpty()) return null;
    const xs = [], ys = [];
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
      p.applyMatrix4(camera.matrixWorldInverse);
      if (p.z >= -camera.near) continue;
      p.applyMatrix4(camera.projectionMatrix);
      xs.push((p.x + 1) / 2);
      ys.push((1 - p.y) / 2);
    }
    return xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null;
  }

  function sample(frame, names, compare) {
    window.__edit.seek(frame / 30);
    if (![...camera.matrixWorld.elements, ...camera.projectionMatrix.elements].every(Number.isFinite))
      throw new Error('Non-finite camera transform');
    g.clearRect(0, 0, 32, 32);
    g.drawImage(renderer.domElement, 0, 0, 32, 32);
    // Caption swaps can hide a frozen or blank scene. Keep them in the seek comparison.
    const f = Math.floor(warp(TW, frame / 30) * 30 + 1e-6);
    const caption = !compare && text.find(t => t.from <= f && t.to >= f);
    g.save();
    if (caption) {
      const [l, t, r, b] = caption.box;
      g.beginPath();
      g.rect(0, 0, 32, 32);
      g.rect(l * 32 - 1, t * 32 - 1, (r - l) * 32 + 2, (b - t) * 32 + 2);
      g.clip('evenodd');
    }
    g.drawImage(overlay, 0, 0, 32, 32);
    g.restore();
    const pixels = g.getImageData(0, 0, 32, 32).data;
    return { pixels: Array.from(pixels), boxes: names.map(bounds) };
  }
  function overlaps(frame) {
    window.__edit.seek(frame / 30);
    return findOverlaps(THREE, scene).map(({ a, b, at }) => ({ a: a.slice(0, 64), b: b.slice(0, 64), at }));
  }
  return { info, sample, overlaps };
}
