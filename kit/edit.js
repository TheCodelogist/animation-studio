// Editor layer for a scene (simplified from the painted-hosts editor's override.js). Wraps a shot plan before createStage():
//   await createStage(await withEdit(plan));
// - shots [{ id, from, to, pos, yaw, pitch, fov }] (frames, from edit/camera.json): inside [from, to] the camera holds that
//   angle; it blends from / back to the plan camera over BLEND frames at both ends. Outside, the plan camera runs unchanged.
// - window.__edit (used by the app's editor page in the parent window): shots, mode 'view' | 'camera', free camera,
//   seek(t), shot() -> JPEG data URL of the frame with captions.
import { lintCamera } from './camera.js';
import { timelineDirection } from './directionTimeline.js';
import { TW, warp, unwarp } from './timewarp.js';

const BLEND = 15;
const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const angMix = (a, b, w) => a + ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * w;
const mix = (c, s, w) => ({ ...c, pos: c.pos.map((v, i) => v + (s.pos[i] - v) * w), yaw: angMix(c.yaw, s.yaw, w),
  pitch: c.pitch + (s.pitch - c.pitch) * w, roll: (c.roll ?? 0) * (1 - w), fov: c.fov + (s.fov - c.fov) * w });

export function weight(s, f) {
  if (f < s.from || f > s.to) return 0;
  const b = Math.min(BLEND, (s.to - s.from) / 2);
  return b <= 0 ? 1 : Math.min(ss((f - s.from) / b), ss((s.to - f) / b));
}
// "gentle drift" (shot.drift = strength 0-100 %, 0 = a perfectly still camera; true from older saves = 50): the hold does not
// freeze. The camera slides slowly side to side (and a little up and down) around the point it looks at, keeping that point
// in the middle of the frame, so the background shifts with depth, and the framing "breathes": a slow, slight zoom in and
// back out (never a one-way push). 50 % = a sway of about 5 % of the distance to the subject and a zoom of about +-3 %.
// A pure function of the frame, so the render matches the preview exactly.
export const driftLevel = (s) => (s.drift === true ? 50 : Math.max(0, Math.min(100, +s.drift || 0)));
const LOOK_AT = 4;   // metres to the point the hold looks at (holds store a direction, not a target)
export function drifted(s, f) {
  const k = driftLevel(s) / 50;
  if (!k) return s;
  const d = (f - s.from) / 30;
  const fwd = [-Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch)];
  const target = s.pos.map((v, i) => v + fwd[i] * LOOK_AT);
  const right = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)];
  const side = 0.05 * LOOK_AT * k * Math.sin(d * 0.45), up = 0.015 * LOOK_AT * k * Math.sin(d * 0.31 + 1.1);
  const pos = s.pos.map((v, i) => v + right[i] * side + (i === 1 ? up : 0));
  const to = target.map((v, i) => v - pos[i]), h = Math.hypot(to[0], to[2]);
  const fov = s.fov * (1 - 0.03 * k * Math.sin(d * 0.27 + 0.6));   // breathing zoom: in and back out, slower than the sway
  return { ...s, pos, fov, yaw: Math.atan2(-to[0], -to[2]), pitch: Math.atan2(to[1], h) };   // keep looking at the same point
}
export function applyShots(c, shots, f) {
  for (const s0 of shots) { const w = weight(s0, f); if (w <= 0) continue; const s = drifted(s0, f);
    c = { ...mix(c, s, w), blend: c.blend && w < 1 ? mix(c.blend, s, w) : undefined }; }
  return c;
}

export async function withEdit(plan) {
  // camera holds arrive from outside (the page is sandboxed and fetches nothing of the app's): the editor sends them
  // with a message, the renderer sets window.__edit.shots before the first frame
  const shots = [];
  const orig = plan.camera;
  const bad = lintCamera((f) => orig.at(f), plan.frames);
  if (bad.length) console.warn('camera lint (plan camera):', bad.slice(0, 5));   // warn only: the editor must still open
  plan.lint = false;
  const E = window.__edit = { shots, mode: 'view', free: null, t: 0, lint: bad.slice(0, 20) };
  const vf = (f) => (TW ? unwarp(TW, f / 30) * 30 : f);   // camera holds are in the timeline's (voice) frames; the plan asks in scene frames
  plan.camera = { meta: orig.meta?.bind(orig), at: (f) => E.free ? { ...orig.at(f), ...E.free, blend: undefined } : applyShots(orig.at(f), E.shots, vf(f)) };
  E.planAt = (f) => applyShots(orig.at(f), E.shots, vf(f));
  // Direct seeks (export, review) and screenshots must draw synchronously.
  // For the live preview, apply messages in order but paint only the latest
  // state each frame. A slow render must not build up a queue of stale draws.
  let pending = null;
  E.redraw = () => {
    if (pending !== null) cancelAnimationFrame(pending);
    pending = null;
    window.renderAt(E.t);
  };
  E.seek = (t) => { E.t = t; E.redraw(); };
  const preview = () => {
    if (window.READY && pending === null) pending = requestAnimationFrame(E.redraw);
  };
  E.shot = (format = 'image/jpeg') => {
    E.redraw();
    const gl = document.getElementById('gl'), ov = document.getElementById('overlay'), c = document.createElement('canvas');
    c.width = gl.width; c.height = gl.height; const g = c.getContext('2d'); g.drawImage(gl, 0, 0); g.drawImage(ov, 0, 0, c.width, c.height);
    return c.toDataURL(format, 0.9);
  };
  // camera mode: drag to orbit around a point in front of the camera, right/shift-drag to pan, wheel to move in/out, alt+wheel = FOV
  let drag = null, dist = 4;
  const startFree = () => { if (!E.free) { const c = E.planAt(E.t * (window.FPS ?? 30)); E.free = { pos: [...c.pos], yaw: c.yaw, pitch: c.pitch, roll: 0, fov: c.fov }; } return E.free; };
  const fwd = (c) => [-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch)];
  addEventListener('contextmenu', (e) => E.mode === 'camera' && e.preventDefault());
  addEventListener('pointerdown', (e) => { if (E.mode !== 'camera') return; startFree(); drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointermove', (e) => {
    if (!drag) return; const c = E.free, dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) {
      const k = dist * 0.0025, r = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)], f = fwd(c), u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      c.pos = c.pos.map((v, i) => v - r[i] * dx * k - u[i] * dy * k);   // u = f x r = -up: the scene follows the cursor
    } else {
      const f = fwd(c), tgt = c.pos.map((v, i) => v + f[i] * dist);
      c.yaw -= dx * 0.006; c.pitch = Math.max(-1.5, Math.min(1.5, c.pitch - dy * 0.006));
      const f2 = fwd(c); c.pos = tgt.map((v, i) => v - f2[i] * dist);
    }
    E.redraw();
  });
  addEventListener('wheel', (e) => {
    if (E.mode !== 'camera') return; e.preventDefault(); const c = startFree();
    if (e.altKey) c.fov = Math.max(10, Math.min(100, c.fov + e.deltaY * 0.03));
    else { const f = fwd(c), step = -e.deltaY * 0.004 * Math.max(0.5, dist / 2); c.pos = c.pos.map((v, i) => v + f[i] * step); dist = Math.max(0.5, dist - step); }
    E.redraw();
  }, { passive: false });
  // the editor in the parent page talks to this sandboxed page only through messages (the scene cannot reach the app)
  const post = (m) => { if (parent !== window) parent.postMessage({ __scene: true, ...m }, '*'); };
  const camOf = (c) => c && { pos: c.pos, yaw: c.yaw, pitch: c.pitch, fov: c.fov };
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || !e.data.__editor) return;
    const m = e.data;
    if (m.op === 'seek') { if (m.clearFree) E.free = null; E.t = m.t; preview(); }
    else if (m.op === 'shots') { E.shots = m.shots; preview(); }
    else if (m.op === 'mode') { E.mode = m.mode; if (m.mode === 'view') { E.free = null; preview(); } }
    else if (m.op === 'shot') post({ id: m.id, image: E.shot() });
    else if (m.op === 'camera') post({ id: m.id, camera: camOf(E.free ?? E.planAt(warp(TW, E.t) * (window.FPS ?? 30))) });
    else if (m.op === 'clearFree') { E.free = null; preview(); }
  });
  const ready = setInterval(() => {
    if (window.SCENE_ERROR) { clearInterval(ready); post({ event: 'error', error: String(window.SCENE_ERROR).slice(0, 2000) }); }
    else if (window.READY) { clearInterval(ready);
      const vfr = (f) => Math.round(TW ? unwarp(TW, f / 30) * 30 : f);   // the editor's timeline is voice time
      const direction = timelineDirection(window.META, plan.frames, TW, window.FRAMES);
      post({ event: 'ready', frames: window.FRAMES, ...(direction && { direction }),
        captions: (window.CAPTIONS ?? []).map((c) => ({ ...c, from: vfr(c.from), to: vfr(c.to) })), dissolves: (window.META?.dissolves ?? []).map((d) => vfr(d.from)) }); }
  }, 100);
  return plan;
}
