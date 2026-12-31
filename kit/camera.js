// Keyframed continuous camera. Angles in DEGREES in the API, frames (30 fps) as time unit.
// Convention (same as three.js camera.rotation.set(pitch, yaw, roll, 'YXZ')): yaw 0 looks along -Z, positive yaw turns left
// (toward -X); positive pitch looks up. The style rules this file enforces: the camera never JUMPS (no hard cut); a change of
// place or time is a cross-dissolve (dissolve()); a hold lasts 1.6 s at most; kicks and shakes are declared, not keyed.
const R = Math.PI / 180;
const ease = (u, soft = 0.75) => u + (u * u * (3 - 2 * u) - u) * soft;   // eased, but 25 % of the speed is left at both ends: moves chain without a stop

// monotone cubic (PCHIP, Fritsch-Carlson): passes through every key, never overshoots
export function pchip(xs, ys, extra = false) {       // extra: beyond the last key, carry on with the end velocity
  const n = xs.length, h = [], d = [], m = new Array(n).fill(0);
  if (n === 1) return () => ys[0];
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; if (!(h[i] > 0)) throw new Error(`camera keys must have increasing frames (key ${i + 1})`); d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  if (n === 2) m[0] = m[1] = d[0];
  else {
    for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    const end = (h0, h1, d0, d1) => { let v = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); if (v * d0 <= 0) v = 0; else if (d0 * d1 <= 0 && Math.abs(v) > 3 * Math.abs(d0)) v = 3 * d0; return v; };
    m[0] = end(h[0], h[1], d[0], d[1]); m[n - 1] = end(h[n - 2], h[n - 3], d[n - 2], d[n - 3]);
  }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1] + (extra ? m[n - 1] * (x - xs[n - 1]) : 0);
    let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

const aimAt = (pos, look) => { const d = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]], l = Math.hypot(...d) || 1; return [Math.atan2(-d[0], -d[2]) / R, Math.asin(d[1] / l) / R]; };
const dirOf = (yaw, pitch) => [-Math.sin(yaw * R) * Math.cos(pitch * R), Math.sin(pitch * R), -Math.cos(yaw * R) * Math.cos(pitch * R)];
const near = (a, ref) => a - 360 * Math.round((a - ref) / 360);          // unwrap angle a to the turn nearest ref
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const STEP = 3;                                                          // helper moves emit one key every 3 frames
const smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const rnd = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };   // seeded -1..1
// camera-space coordinates of world point p for state c (radians): [right, up, depth]
const camSpace = (c, p) => {
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), f = [-sy * cp, Math.sin(c.pitch), -cy * cp], r0 = [cy, 0, -sy];
  const u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]], cr = Math.cos(c.roll), sr = Math.sin(c.roll);
  const r = add([0, 0, 0], add(r0.map((v) => v * cr), u0, sr)), u = add(u0.map((v) => v * cr), r0, -sr), v = add(p, c.pos, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return { x: dot(v, r), y: dot(v, u), z: dot(v, f), r, u };
};
// pixel on the 1080x1920 frame where world point p lands for camera state c (as returned by at())
export function project(c, p) { const q = camSpace(c, p), t = Math.tan(c.fov * R / 2); return { x: 540 + q.x / (q.z * t) * 960, y: 960 - q.y / (q.z * t) * 960, depth: q.z }; }

// cameraPath({ pos:[x,y,z], look:[x,y,z] | yaw, pitch, fov = 50, roll = 0, set })  -> chainable path starting at frame 0
// (set = name of the plan.sets group this shot shows; see dissolve())
export function cameraPath(start) {
  // a segment = one unbroken shot; dissolve() starts the next one. setKeys = [frame, set name] in frame order
  const segs = [{ f0: 0, n: 0, keys: [] }], setKeys = [[0, start.set]], shakes = [], kicks = [], washes = [], flashes = [];
  let seg = segs[0];
  const setAt = (f) => { let i = setKeys.length - 1; while (i && f < setKeys[i][0]) i--; return setKeys[i][1]; };
  const cur = { f: 0, pos: start.pos.slice(), fov: start.fov ?? 50, roll: start.roll ?? 0 };
  if (start.look) { [cur.yaw, cur.pitch] = aimAt(cur.pos, start.look); cur.look = start.look.slice(); }
  else { cur.yaw = start.yaw ?? 0; cur.pitch = start.pitch ?? 0; cur.look = add(cur.pos, dirOf(cur.yaw, cur.pitch), 10); }
  const push = () => { seg.keys.push([cur.f, ...cur.pos, cur.yaw, cur.pitch, cur.roll, cur.fov]); seg.fn = seg.off = null; };
  push();
  const raw = (s, frame) => {
    if (!s.fn) { const xs = s.keys.map((k) => k[0]); s.fn = [1, 2, 3, 4, 5, 6, 7].map((j) => pchip(xs, s.keys.map((k) => k[j]), true)); }
    const x = s === segs.at(-1) ? Math.min(frame, s.keys.at(-1)[0]) : frame, v = s.fn.map((f) => f(x));          // only a shot that dissolves out runs on past its last key
    return { pos: [v[0], v[1], v[2]], yaw: v[3] * R, pitch: v[4] * R, roll: v[5] * R, fov: v[6] };
  };
  const state = (i, frame) => {
    const s = segs[i], c = raw(s, frame);
    if (s.match) {      // match frame: shift this shot sideways so matchTo lands on the pixel `match` has in the old shot at mid-dissolve; the shift eases out over the next 30 frames
      if (!s.off) { const fm = s.f0 + s.n / 2, a = state(i - 1, fm), b = raw(s, fm), qa = camSpace(a, s.match), qb = camSpace(b, s.matchTo), k = qb.z * Math.tan(b.fov * R / 2) / (qa.z * Math.tan(a.fov * R / 2));
        s.off = add(qb.r.map((v) => v * (qb.x - qa.x * k)), qb.u, qb.y - qa.y * k); }
      c.pos = add(c.pos, s.off, 1 - smooth((frame - s.f0 - s.n) / 30));
    }
    return c;
  };
  const jolt = (c, F) => {                                               // shake + kick: picture offset in px -> yaw / pitch
    let dx = 0, dy = 0, hit = false;
    for (const s of shakes) if (F >= s.from && F < s.from + s.frames) { dx += rnd(s.from, F, 1) * s.amp * 756; dy += rnd(s.from, F, 2) * s.amp * 756; hit = true; }
    for (const k of kicks) { const i = F - k.frame; if (i >= 0 && i < k.frames) { dx += k.by[0] * (1 - i / k.frames); dy += k.by[1] * (1 - i / k.frames); hit = true; } }
    if (hit) { const t = Math.tan(c.fov * R / 2) / 960; c.yaw += Math.atan(dx * t); c.pitch += Math.atan(dy * t); c.jolt = true; }
    return c;
  };
  // generic move: n frames; posAt(e, u) -> position; the view turns from the old look point to o.look (if given)
  const move = (n, o, posAt) => {
    if (!(n >= 1)) throw new Error('camera move needs a positive frame count');
    const s = { ...cur, pos: cur.pos.slice() }, look1 = o.look ?? s.look, fov1 = o.fov ?? s.fov, roll1 = o.roll ?? s.roll;
    for (let i = Math.min(STEP, n); ; i = Math.min(i + STEP, n)) {
      const u = i / n, e = o.linear ? u : ease(u, o.soft), pos = posAt(e, u, s);
      const [y0, p0] = aimAt(pos, s.look), [y1, p1] = aimAt(pos, look1);
      let yaw = near(y0, cur.yaw); yaw += near(y1 - yaw, 0) * e;
      Object.assign(cur, { f: s.f + i, pos, yaw: near(yaw, cur.yaw), pitch: p0 + (p1 - p0) * e, fov: s.fov + (fov1 - s.fov) * e, roll: s.roll + (roll1 - s.roll) * e });
      push(); if (i >= n) break;
    }
    cur.look = look1.slice();
    return api;
  };
  const horiz = (from, to) => { const d = [to[0] - from[0], 0, to[2] - from[2]], l = Math.hypot(d[0], d[2]) || 1; return [d[0] / l, 0, d[2] / l]; };
  const api = {
    get keys() { return seg.keys; },                                     // keys of the current shot: [frame, x, y, z, yaw, pitch, roll, fov]
    // absolute key (frame must be after the last one): { pos, look | yaw, pitch, fov, roll }
    key(f, k) {
      // A new voice can move word-timed keys past fixed-second ones: nudge instead of breaking the whole scene.
      if (!(f > cur.f)) { if (!Number.isFinite(f)) throw new Error(`camera key frame ${f} is not a number`); console.warn(`camera key frame ${f} moved to ${cur.f + 1} (keys must go forward)`); f = cur.f + 1; }
      cur.f = f; if (k.pos) cur.pos = k.pos.slice(); if (k.fov != null) cur.fov = k.fov; if (k.roll != null) cur.roll = k.roll;
      if (k.look) { const [y, p] = aimAt(cur.pos, k.look); cur.yaw = near(y, cur.yaw); cur.pitch = p; cur.look = k.look.slice(); }
      else { if (k.yaw != null) cur.yaw = k.yaw; if (k.pitch != null) cur.pitch = k.pitch; cur.look = add(cur.pos, dirOf(cur.yaw, cur.pitch), 10); }
      push(); return api;
    },
    // slow continuous move by a world offset (use instead of a hold)
    drift(n, o = {}) { return move(n, { soft: 0.3, ...o }, (e, u, s) => add(s.pos, o.by ?? [0, 0, 0], e)); },
    // move toward the target until `factor` of the distance is left (0.5 = half way), looking at it
    pushIn(n, o = {}) { const tg = o.target ?? cur.look; return move(n, { look: tg, ...o }, (e, u, s) => add(tg, add(s.pos, tg, -1), Math.pow(o.factor ?? 0.5, e))); },
    // turn round the target by `deg` (positive = camera moves counter-clockwise seen from above), optional rise (m) and radius factor
    orbit(n, o = {}) {
      const tg = o.target ?? cur.look;
      return move(n, { look: tg, ...o }, (e, u, s) => { const a = (o.deg ?? 90) * R * e, c = Math.cos(a), sn = Math.sin(a), dx = s.pos[0] - tg[0], dz = s.pos[2] - tg[2], k = Math.pow(o.factor ?? 1, e);
        return [tg[0] + (dx * c + dz * sn) * k, s.pos[1] + (o.rise ?? 0) * e, tg[2] + (-dx * sn + dz * c) * k]; });
    },
    // rise by `rise` metres while backing away `back` metres from the target
    craneUp(n, o = {}) { const tg = o.target ?? cur.look; return move(n, { look: tg, ...o }, (e, u, s) => { const b = horiz(tg, s.pos); return [s.pos[0] + b[0] * (o.back ?? 0) * e, s.pos[1] + (o.rise ?? 3) * e, s.pos[2] + b[2] * (o.back ?? 0) * e]; }); },
    // accelerating fly away from the target (ends fast: chain it into the next set or end the video on it)
    flyOut(n, o = {}) { const tg = o.target ?? cur.look; return move(n, { look: tg, linear: true, ...o }, (e, u, s) => { const a = Math.pow(u, 2.2), b = o.dir ?? horiz(tg, s.pos); return [s.pos[0] + b[0] * (o.dist ?? 30) * a, s.pos[1] + (o.rise ?? 10) * a, s.pos[2] + b[2] * (o.dist ?? 30) * a]; }); },
    // fast pan by `yaw` degrees (or to `look`), banked by `roll` degrees at mid-move; 6-10 frames reads as a whip
    whip(n, o = {}) {       // the angle itself is interpolated (a look point would pass through the camera on wide turns)
      const s = { ...cur, pos: cur.pos.slice() }, by = o.by ?? [0, 0, 0]; let dy = o.yaw ?? 90, dpi = o.pitch ?? 0;
      if (o.look) { const [ty, tp] = aimAt(add(s.pos, by), o.look); dy = near(ty - s.yaw, 0); dpi = tp - s.pitch; }
      const bank = (o.roll ?? 6) * Math.sign(dy || 1), fov1 = o.fov ?? s.fov;
      for (let i = Math.min(STEP, n); ; i = Math.min(i + STEP, n)) {
        const u = i / n, e = ease(u, 0.85);
        Object.assign(cur, { f: s.f + i, pos: add(s.pos, by, e), yaw: s.yaw + dy * e, pitch: s.pitch + dpi * e, roll: i >= n ? s.roll : s.roll + bank * Math.sin(Math.PI * u), fov: s.fov + (fov1 - s.fov) * e });
        push(); if (i >= n) break;
      }
      cur.look = o.look ? o.look.slice() : add(cur.pos, dirOf(cur.yaw, cur.pitch), 10);
      return api;
    },
    // N4 slow creep for a mood turn: the subject grows by `scale` at a constant rate (e.g. 2.3x in 139 frames = 0.6 % per frame)
    push(n, o = {}) { return api.pushIn(n, { linear: true, ...o, factor: 1 / (o.scale ?? 2.3) }); },
    // hold: the camera stands still for n frames (max 48 = 1.6 s; something else must act in every frame of it)
    hold(n) { cur.f += n; push(); return api; },
    // A1 cross-dissolve to a new shot, starting NOW (chain the moves so that this lands on the first caption of a sentence, +-6 frames).
    // n = number of mixed frames (3..15), smoothstep curve. The old shot keeps moving at its end velocity; the new shot starts at
    // { pos, look | yaw, pitch, fov, roll, set } and should be followed by a move at once. match + matchTo: world points of the old and
    // the new set that must share one pixel at mid-dissolve (match frame).
    dissolve(n = 12, o = {}) {
      if (!(n >= 3 && n <= 15)) throw new Error(`dissolve of ${n} frames: use 3-15 (typical 7-12)`);
      if (!o.pos) throw new Error('dissolve needs the new shot: { pos, look | yaw, pitch }');
      if (seg.keys.length < 2 || cur.f < seg.f0 + seg.n) throw new Error(`dissolve at frame ${cur.f}: the shot before it needs a move that outlasts the previous dissolve`);
      if (!o.match !== !o.matchTo) throw new Error('dissolve: match and matchTo go together');
      const set = o.set ?? setAt(cur.f);
      seg = { f0: cur.f, n, keys: [], match: o.match, matchTo: o.matchTo }; segs.push(seg); setKeys.push([cur.f, set]);
      Object.assign(cur, { pos: o.pos.slice(), fov: o.fov ?? cur.fov, roll: o.roll ?? 0 });
      if (o.look) { [cur.yaw, cur.pitch] = aimAt(cur.pos, o.look); cur.look = o.look.slice(); }
      else { cur.yaw = o.yaw ?? 0; cur.pitch = o.pitch ?? 0; cur.look = add(cur.pos, dirOf(cur.yaw, cur.pitch), 10); }
      push(); return api;
    },
    // N7 fly through a roof, window or door to { pos, look, fov }: one straight move inside ONE set; half way (put the opening
    // there) a light wash veils the picture for `wash` frames. It is not a way to change sets: that is dissolve().
    through(n, o = {}) {
      if (!o.pos) throw new Error('through needs { pos } on the far side');
      washes.push({ frame: cur.f + Math.ceil(n / 2), frames: o.wash ?? 3 });
      return move(n, { soft: 0.5, ...o }, (e, u, s) => add(s.pos, add(o.pos, s.pos, -1), e));
    },
    // N2 rattle burst: from frame `from`, for `frames` frames, the picture sits up to 0.7 * amp * 1080 px off its path (0.04: jumps of 25 px rms, 60 px at most between frames).
    // Seeded by `from`; the path itself is untouched, so the camera is back exactly afterwards.
    shake(from, frames = 14, amp = 0.04) { shakes.push({ from, frames, amp }); return api; },
    // a camera / press FLASH (NOT a veil - measured: the black level at 0.41 under the round-4 wash): on `frame` the stage raises the lit world's exposure
    // by amp x 45 % (at().flash, falling to 0 over `frames`): highlights up, blacks held (Y p2 stays under 0.15). Add the visible cause yourself: fx star() at the press camera.
    flash(frame, frames = 2, amp = 1) { flashes.push({ frame, frames, amp }); return api; },
    // impact kick: the picture jumps by [dx, dy] px (+x right, +y down; 5-10 px) on `frame` and is back after `frames` frames
    kick(frame, by, frames = 2) { kicks.push({ frame, by, frames }); return api; },
    get frames() { return cur.f; },
    // state at a (fractional) frame: pos, yaw/pitch/roll in RADIANS, fov in degrees; plus seg (shot index), set, wash (0..1 white veil),
    // jolt (true inside a shake / kick) and, during a dissolve, blend = { mix: 0..1 share of THIS shot, set, ...state of the old shot }
    at(frame) {
      const F = Math.floor(frame + 1e-6); let i = segs.length - 1; while (i && frame < segs[i].f0) i--;
      const s = segs[i], c = jolt(state(i, frame), F), k = washes.reduce((a, w) => { const d = w.frame - F; return Math.max(a, d === 0 ? 0.5 : d >= 1 && d <= w.frames ? 1 - (d - 1) / w.frames : 0); }, 0);
      const fk = flashes.reduce((a, w) => { const d = F - w.frame; return Math.max(a, d >= 0 && d < w.frames ? w.amp * (1 - d / w.frames) : 0); }, 0);
      Object.assign(c, { seg: i, set: setAt(frame), wash: 0.35 * k, flash: fk });   // 0.35 lifts the frame mean 151 -> 187
      if (i && frame < s.f0 + s.n) c.blend = { ...jolt(state(i - 1, frame), F), set: setAt(s.f0 - 1), mix: smooth((frame - s.f0 + 1) / (s.n + 1)) };
      return c;
    },
    // style lint over frames 0..n-1 -> list of problems (empty = ok): jumps (hard cuts), holds over 1.6 s, roll over 30 deg
    lint(n = cur.f + 1) { return lintCamera((f) => api.at(f), n); },
    // for meta.json: where the sets, dissolves, shakes, kicks, washes and holds are (frames)
    meta(n = cur.f + 1) {
      return { sets: setKeys.map(([from, set], i) => ({ set, from, to: (setKeys[i + 1]?.[0] ?? n) - 1 })), dissolves: segs.slice(1).map((s) => ({ from: s.f0, frames: s.n, a: setAt(s.f0 - 1), b: setAt(s.f0) })),
        shakes, kicks, washes: [...washes, ...flashes], holds: api.lint(n).holds };
    },
  };
  return api;
}

// at(f) may mark a frame with seg (shot index: a change of shot is a dissolve, not a jump) and jolt (shake / kick: exempt).
// -> list of problems, with .holds = [[from, to]] (runs of 4+ still frames; allowed up to 48)
export function lintCamera(at, n) {
  const out = [], S = []; out.holds = [];
  for (let f = 0; f < n; f++) { const c = at(f), cp = Math.cos(c.pitch); S.push({ p: c.pos, d: [-Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp], fov: c.fov, roll: c.roll ?? 0, seg: c.seg ?? 0, jolt: !!c.jolt }); }
  const dp = [0], da = [0], df = [0], skip = [true];
  for (let f = 1; f < n; f++) {
    dp[f] = Math.hypot(S[f].p[0] - S[f - 1].p[0], S[f].p[1] - S[f - 1].p[1], S[f].p[2] - S[f - 1].p[2]);
    da[f] = Math.acos(Math.min(1, S[f].d[0] * S[f - 1].d[0] + S[f].d[1] * S[f - 1].d[1] + S[f].d[2] * S[f - 1].d[2])) / R + Math.abs(S[f].roll - S[f - 1].roll) / R;
    df[f] = Math.abs(S[f].fov - S[f - 1].fov);
    skip[f] = S[f].seg !== S[f - 1].seg || S[f].jolt || S[f - 1].jolt;
  }
  let rest = 0;
  const endRest = (f) => { if (rest >= 4) out.holds.push([f - rest, f - 1]); if (rest > 48) out.push(`rest from frame ${f - rest}: the camera stands still for ${rest} frames (max 48 = 1.6 s, and only while something acts in every frame)`); rest = 0; };
  const tilt = S.findIndex((s) => Math.abs(s.roll) > 30.5 * R); if (tilt >= 0) out.push(`roll at frame ${tilt}: ${(S[tilt].roll / R).toFixed(0)} deg (a held tilt is 30 deg at most)`);
  for (let f = 1; f < n; f++) {
    const nb = (a) => { const v = [f - 1, f + 1].filter((j) => j < n && !skip[j]).map((j) => a[j]); return v.length ? Math.max(...v) : f === 1 ? 0 : Infinity; };
    if (!skip[f]) {
      if (da[f] > 14) out.push(`jump at frame ${f}: view turns ${da[f].toFixed(1)} deg in one frame (max 14)`);
      else if (f > 1 && da[f] > 4 * nb(da) + 1.5) out.push(`jump at frame ${f}: turn rate ${da[f].toFixed(2)} deg/frame vs ${nb(da).toFixed(2)} on the neighbours`);
      if (f > 1 && dp[f] > 4 * nb(dp) + 0.05) out.push(`jump at frame ${f}: camera moves ${dp[f].toFixed(2)} m in one frame vs ${nb(dp).toFixed(2)} on the neighbours`);
      if (df[f] > 4) out.push(`jump at frame ${f}: fov changes ${df[f].toFixed(1)} deg in one frame`);
    }
    if (!skip[f] && dp[f] < 1e-4 && da[f] < 0.005 && df[f] < 0.005) rest++; else endRest(f);
  }
  endRest(n);
  return out;
}
