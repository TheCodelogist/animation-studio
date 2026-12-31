// Painted-indie sets for "How a beehive keeps itself cool".
// Every solid is a paint mesh: its light is baked per vertex into three painted tones (shadow / base / highlight, by facing and height)
// and multiplied by a canvas texture of semi-transparent brush dabs. The shader only adds a weak coloured rim and sky-tinted depth fog.
// Backgrounds, light shafts, glows, water, vapour and signs are painted canvas cards. All colours are raw sRGB (no colour management).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S } from 'kit/scale.js';

// ---------- small maths ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const lerp = (a, b, u) => a + (b - a) * u;
export const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const back = (u, c1 = 1.70158) => { u = clamp(u); const c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };   // ease out with overshoot
export const angLerp = (a, b, u) => a + (Math.atan2(Math.sin(b - a), Math.cos(b - a))) * u;
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
// eased keys: [[frame, a, b, ...], ...] -> [a, b, ...]
export function keyed(keys, f) {
  if (f <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) if (f <= keys[i][0]) { const k0 = keys[i - 1], k1 = keys[i], u = ss(k0[0], k1[0], f); return k0.slice(1).map((v, j) => lerp(v, k1[j + 1], u)); }
  return keys.at(-1).slice(1);
}
const hx = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const v3 = (h) => new THREE.Vector3(...hx(h));

// ---------- canvas painting ----------
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctex = (c, wrap = false) => { const t = new THREE.CanvasTexture(c); if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
function dab(g, x, y, l, w, a, col, al) { g.globalAlpha = al; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.5, l), Math.max(0.5, w), a, 0, Math.PI * 2); g.fill(); }

// brush-stroke multiplier textures (near white, 0.8..1): [count, length, width, angle, angle jitter]
// bold kinds (last flag): large confident strokes with warm-light and violet-shadow colour variation
const KINDS = { soft: [900, 18, 9, 0.6, 3.2], wood: [800, 70, 3.5, 0, 0.1], fur: [1500, 13, 3, 1.2, 0.9], wax: [800, 22, 10, 0.3, 1.5], grass: [1800, 16, 2.6, Math.PI / 2, 0.5],
  bee: [900, 16, 5, Math.PI / 2, 0.5, 1], furP: [1000, 16, 5, Math.PI / 2, 0.6, 1], waxP: [520, 40, 14, 0.2, 0.8, 1] };
const GRAIN = {};
export function grain(kind = 'soft') {
  if (GRAIN[kind]) return GRAIN[kind];
  const N = 256, c = cv(N, N), g = c.getContext('2d'), R = rng(kind.length * 977 + kind.charCodeAt(0));
  const [n, len, wid, ang, jit, bold] = KINDS[kind], cols = bold ? ['#ffffff', '#fff0c0', '#ffe0a0', '#c89a90', '#9a7088'] : ['#ffffff', '#fff2d8', '#f7ead6', '#d8cdd8', '#cbbfb0'];
  g.fillStyle = bold ? '#f0e2d0' : '#ebe5db'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < n; i++) {
    const x = R() * N, y = R() * N, a = ang + (R() - 0.5) * jit, l = len * (0.5 + R()), w = wid * (0.5 + 0.8 * R()), col = cols[(R() * cols.length) | 0], al = bold ? 0.25 + 0.35 * R() : 0.15 + 0.3 * R();
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (Math.abs(x + ox - N / 2) < N / 2 + len * 1.5 && Math.abs(y + oy - N / 2) < N / 2 + len * 1.5) dab(g, x + ox, y + oy, l, w, a, col, al);
  }
  if (kind === 'bee') for (const [v0, v1] of [[0.0, 0.1], [0.2, 0.31], [0.42, 0.53]]) for (let i = 0; i < 260; i++)   // dark bands, v = 1 is the head end
    dab(g, R() * N, (1 - lerp(v0, v1, R())) * N, 14 * (0.5 + R()), 4, (R() - 0.5) * 0.4, R() < 0.7 ? '#3a1f3c' : '#5a2f48', 0.55 + 0.4 * R());
  g.globalAlpha = 1;
  return (GRAIN[kind] = ctex(c, true));
}

// ---------- the painted solid ----------
// a "look" = one set's mood: fog colour + range and the rim colour, shared by all its materials; plus what ticks per frame
export function makeLook(fog, near, far, rim) { return { fogC: { value: v3(fog) }, fogR: { value: new THREE.Vector2(near, far) }, rimC: { value: v3(rim) }, bills: [], motes: [], timed: [] }; }
const _q = new THREE.Quaternion();
export function tickLook(look, t, camera) {
  for (const m of look.motes) m.update(t);
  for (const u of look.timed) u.value = t;
  for (const b of look.bills) { b.parent.getWorldQuaternion(_q); _q.invert().multiply(camera.quaternion); b.quaternion.copy(_q); }
}
const PVERT = `attribute vec3 paint; uniform float uvs; varying vec3 vC; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD;
void main(){ vC = paint; vUv = uv * uvs; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const PFRAG = `uniform sampler2D map; uniform float op, glowA, rimK; uniform vec3 glow, rimC, fogC; uniform vec2 fogR;
varying vec3 vC; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD;
void main(){
  vec3 n = normalize(gl_FrontFacing ? vN : -vN);
  vec3 c = vC * texture2D(map, vUv).rgb * 1.08;
  float r = pow(1.0 - clamp(dot(n, normalize(vV)), 0.0, 1.0), 3.0);
  c += rimC * r * rimK;
  c = mix(c, glow, glowA);
  c = mix(c, fogC, smoothstep(fogR.x, fogR.y, vD) * 0.9);
  gl_FragColor = vec4(c, op); }`;
export function paintMat(look, { kind = 'soft', uvs = 1, op = 1, transparent = false, side = THREE.FrontSide, rim = 0.35, glow = '#ff5a24' } = {}) {
  return new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, transparent, side, depthWrite: !transparent,
    uniforms: { map: { value: grain(kind) }, uvs: { value: uvs }, op: { value: op }, rimK: { value: rim }, glow: { value: v3(glow) }, glowA: { value: 0 }, rimC: look.rimC, fogC: look.fogC, fogR: look.fogR } });
}
// bake the three painted tones into the geometry: top / sun-facing / high = highlight, undersides = coloured shadow
const LDIR = new THREE.Vector3(-0.35, 0.85, 0.4).normalize();
const rampP = (P, t) => { const a = ss(0.3, 0.44, t), b = ss(0.64, 0.76, t), m = [0, 1, 2].map((k) => lerp(P[0][k], P[1][k], a)); return [0, 1, 2].map((k) => lerp(m[k], P[2][k], b)); };
export function bake(geo, pal, { lift = 0, hk = 0.25 } = {}) {
  const P = pal.map(hx), p = geo.attributes.position, n = geo.attributes.normal, out = new Float32Array(p.count * 3);
  geo.computeBoundingBox(); const b = geo.boundingBox, hy = (b.max.y - b.min.y) || 1;
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = 0.4 * (0.5 + 0.5 * ny) + 0.3 * (0.5 + 0.5 * (nx * LDIR.x + ny * LDIR.y + nz * LDIR.z)) + hk * ((y - b.min.y) / hy - 0.5) + lift + 0.08 * (hash(x * 9.1 + z * 3.3, y * 7.7) - 0.5);
    out.set(rampP(P, t), i * 3);
  }
  geo.setAttribute('paint', new THREE.BufferAttribute(out, 3));
  return geo;
}
export function paint(parent, geo, pal, look, o = {}) {
  bake(geo, pal, o);
  const m = new THREE.Mesh(geo, o.mat ?? paintMat(look, o));
  if (o.at) m.position.set(...o.at);
  parent.add(m); return m;
}
// hand-made wobble: a smooth displacement field (same for coincident vertices, so no cracks)
export function wobble(geo, amp, seed = 1, fq = 6) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + amp * Math.sin(y * fq + seed * 1.7 + z * fq * 0.7), y + amp * Math.sin(z * fq * 1.1 + seed * 2.3 + x * fq * 0.6), z + amp * Math.sin(x * fq * 0.9 + seed * 3.1 + y * fq * 0.8)); }
  p.needsUpdate = true; return geo;
}
export function ell(r, sx = 1, sy = 1, sz = 1, wob = 0.02, seed = 1, rotX = 0, ws = 24, hs = 16) {
  const g = new THREE.SphereGeometry(r, ws, hs); if (rotX) g.rotateX(rotX); g.scale(sx, sy, sz); return wobble(g, wob * r, seed, 2.2 / r);
}
export function rbox(w, h, d, r, wob = 0.01, seed = 1, taper = 0) {
  const g = new RoundedBoxGeometry(w, h, d, 3, r), p = g.attributes.position;
  if (taper) for (let i = 0; i < p.count; i++) { const k = 1 - taper * (p.getY(i) / h + 0.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  return wobble(g, wob, seed, 4 / Math.max(w, h, d));
}

// ---------- painted cards ----------
const CVERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const CFRAG = `uniform sampler2D map; uniform float op, wave, time, cut; uniform vec3 tint; varying vec2 vUv;
void main(){ vec2 uv = vUv; uv.x += sin(uv.y * 23.0 + time * 4.0) * wave; uv.y += sin(uv.x * 17.0 + time * 3.0) * wave * 0.5;
  vec4 t = texture2D(map, uv); float a = t.a * op * (1.0 - smoothstep(cut - 0.12, cut, vUv.x)); if (a < 0.004) discard; gl_FragColor = vec4(t.rgb * tint, a); }`;
export function cardMat(map, { op = 1, add = false, tint = '#ffffff', wave = 0, solid = false, side = THREE.DoubleSide } = {}) {
  return new THREE.ShaderMaterial({ vertexShader: CVERT, fragmentShader: CFRAG, side, transparent: !solid, depthWrite: solid, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { map: { value: map }, op: { value: op }, tint: { value: v3(tint) }, wave: { value: wave }, time: { value: 0 }, cut: { value: 2 } } });
}
export function card(parent, map, at, w, h, order = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cardMat(map, o)); m.position.set(...at); m.renderOrder = order; parent.add(m); m.base = o.op ?? 1; return m;
}
let GLOW = null;
export function glowTex() {
  if (GLOW) return GLOW; const c = cv(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return (GLOW = ctex(c));
}
export function glow(parent, look, at, size, tint, op = 0.6) { const m = card(parent, glowTex(), at, size, size, 6, { tint, op, add: true }); look.bills.push(m); return m; }
// a soft painted contact shadow in a deep violet (never grey)
export function shadow(parent, x, z, rx, rz, op = 0.45, col = '#4b2c5e') {
  const m = card(parent, glowTex(), [x, 0.006, z], 2 * rx, 2 * rz, 1, { tint: col, op }); m.rotation.x = -Math.PI / 2; return m;
}
let SHAFT = null;
function shaftTex() {
  if (SHAFT) return SHAFT; const c = cv(128, 512), g = c.getContext('2d'), R = rng(5);
  for (let i = 0; i < 140; i++) dab(g, 64 + (R() - 0.5) * 70, R() * 512, 10 + 10 * R(), 60 + 60 * R(), 0, '#ffffff', 0.06 + 0.07 * R());
  g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1;
  const gy = g.createLinearGradient(0, 0, 0, 512); gy.addColorStop(0, 'rgba(0,0,0,1)'); gy.addColorStop(0.7, 'rgba(0,0,0,0.6)'); gy.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gy; g.fillRect(0, 0, 128, 512);
  const gx = g.createLinearGradient(0, 0, 128, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.5, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gx; g.fillRect(0, 0, 128, 512);
  g.globalCompositeOperation = 'source-over'; return (SHAFT = ctex(c));
}
export function shaft(parent, at, w, h, rz, tint, op) { const m = card(parent, shaftTex(), at, w, h, 7, { tint, op, add: true }); m.rotation.z = rz; return m; }
// floating motes (pollen, wax dust, embers): additive soft points, positions a pure function of t
export function motes(parent, look, { n = 120, seed = 1, box, col = '#ffe7a0', size = 0.025, drift = [0.01, 0.02, 0], op = 0.8 }) {
  const R = rng(seed), base = [], pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { base.push([R(), R(), R(), R() * 6.28, 0.5 + R()]); ph[i] = R() * 6.28; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { col: { value: v3(col) }, size: { value: size * 2059 * S }, t: { value: 0 }, op: { value: op } },
    vertexShader: 'attribute float ph; uniform float size, t; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size / max(0.2, -mv.z); vA = 0.55 + 0.45 * sin(t * 2.0 + ph * 3.0); }',
    fragmentShader: 'uniform vec3 col; uniform float op; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA * op; if (a < 0.01) discard; gl_FragColor = vec4(col, a); }' });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 8; parent.add(pts);
  const [x0, y0, z0, x1, y1, z1] = box, fr = (v) => ((v % 1) + 1) % 1;
  pts.update = (t) => { for (let i = 0; i < n; i++) { const b = base[i];
    pos[i * 3] = lerp(x0, x1, fr(b[0] + drift[0] * t * b[4] + 0.02 * Math.sin(t * 0.7 + b[3])));
    pos[i * 3 + 1] = lerp(y0, y1, fr(b[1] + drift[1] * t * b[4] + 0.03 * Math.sin(t * 0.9 + b[3] * 2)));
    pos[i * 3 + 2] = lerp(z0, z1, fr(b[2] + drift[2] * t * b[4] + 0.02 * Math.cos(t * 0.6 + b[3]))); }
    geo.attributes.position.needsUpdate = true; mat.uniforms.t.value = t; };
  look.motes.push(pts); return pts;
}
// a painted wooden tag with hand-lettered text; write(text) repaints only on change
export function sign(parent, text, { w = 0.6, h = 0.24, at = [0, 0, 0], bg = '#f6e3b4', fg = '#4a1f3c', edge = '#c0763e', seed = 2 } = {}) {
  const CW = 512, CH = Math.round(512 * h / w), c = cv(CW, CH), g = c.getContext('2d'), t = ctex(c); let cur = null;
  const font = (px) => `900 ${px}px "Trebuchet MS", "Arial Black", Arial, sans-serif`;
  const draw = (s) => {
    if (s === cur) return; cur = s; const R = rng(seed), pad = CH * 0.08; g.clearRect(0, 0, CW, CH); g.globalAlpha = 1;
    g.fillStyle = edge; g.beginPath(); g.roundRect(pad * 0.5, pad * 0.5, CW - pad, CH - pad, CH * 0.22); g.fill();
    g.fillStyle = bg; g.beginPath(); g.roundRect(pad * 1.1, pad * 1.1, CW - pad * 2.2, CH - pad * 2.6, CH * 0.18); g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 160; i++) dab(g, R() * CW, R() * CH, CH * 0.25 * (0.5 + R()), CH * 0.06, (R() - 0.5) * 0.5, R() < 0.6 ? '#ffffff' : edge, 0.1 + 0.12 * R());
    const gr = g.createLinearGradient(0, 0, 0, CH); gr.addColorStop(0, 'rgba(255,255,240,0.35)'); gr.addColorStop(1, 'rgba(150,70,90,0.28)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, CW, CH); g.restore();
    let px = CH * 0.56; g.font = font(px); const mw = g.measureText(s).width; if (mw > CW * 0.84) { px *= CW * 0.84 / mw; g.font = font(px); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = 1;
    g.fillStyle = 'rgba(120,50,70,0.35)'; g.fillText(s, CW / 2 + 3, CH * 0.52 + 4); g.fillStyle = fg; g.fillText(s, CW / 2, CH * 0.52);
    t.needsUpdate = true;
  };
  draw(text);
  const m = card(parent, t, at, w, h, 9); m.write = draw; m.fade = (o) => { m.material.uniforms.op.value = o; m.visible = o > 0.003; }; return m;
}

// ---------- palettes: [shadow, base, highlight] ----------
const P = {
  wood: ['#5e2f48', '#c8864a', '#f7d088'], woodD: ['#4a2440', '#9a5e3e', '#d8a066'], roof: ['#4f2a4a', '#b45a3c', '#f4a46a'], dark: ['#22102a', '#36183a', '#58304e'],
  fur: ['#6e3a5a', '#d9954e', '#ffdc98'], ear: ['#4e2646', '#9a5a44', '#d89a6a'], muz: ['#8a5a6a', '#f0c48e', '#fff2cc'], nose: ['#1e0e26', '#3c1e3e', '#9a7a9e'], tongue: ['#9a3a62', '#ee7c98', '#ffd0dc'],
  bowl: ['#272a6e', '#3d6fd2', '#a8dcff'], glass: ['#6f98bc', '#dcf0fa', '#ffffff'], red: ['#7a1832', '#e8443a', '#ffb48a'], cap: ['#1f4a7a', '#3a7ad0', '#9fd0ff'],
  water: ['#2a78c0', '#66d8f2', '#f0ffff'], larva: ['#b07a80', '#f6e4c6', '#fffaf0'], wax: ['#6a2e40', '#e2a034', '#ffe28a'],
  grass: ['#2f5a52', '#8fa840', '#f2d870'], petal: ['#a0503a', '#f2b83a', '#fff0a0'], pink: ['#7a3a6a', '#e87aa0', '#ffd0e0'], floor: ['#3a2244', '#8a4a44', '#d8905a'],
  bee: ['#6a3348', '#f0b030', '#fff0a0'], beeHead: ['#3a1d3a', '#6a3a4a', '#c89a70'], thorax: ['#5a2a3a', '#c98a3a', '#ffd98a'], legs: ['#24102a', '#3e1e3a', '#7a5a70'],
};

// ---------- a round fuzzy bee with oversized wings (forward = +z, up = +y) ----------
// slim teardrop wing: nearly clear membrane, painted veins, a pale painted rim and one glint (u = along the wing)
let WING = null;
function wingTex() {
  if (WING) return WING; const c = cv(256, 96), g = c.getContext('2d'), R = rng(13);
  const path = () => { g.beginPath(); g.moveTo(4, 48); g.bezierCurveTo(60, 10, 200, 4, 246, 40); g.bezierCurveTo(254, 60, 200, 86, 120, 82); g.bezierCurveTo(60, 78, 20, 62, 4, 48); g.closePath(); };
  path(); const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, 'rgba(235,250,255,0.3)'); gr.addColorStop(1, 'rgba(150,200,225,0.14)'); g.fillStyle = gr; g.fill();
  g.save(); path(); g.clip();
  for (let i = 0; i < 60; i++) dab(g, R() * 256, R() * 96, 18, 4, 0.2, R() < 0.5 ? '#ffffff' : '#9fd8ef', 0.08);
  g.globalAlpha = 0.5; g.strokeStyle = '#6a4a6a'; g.lineWidth = 2.2;
  for (const y1 of [28, 50, 72]) { g.beginPath(); g.moveTo(6, 48); g.quadraticCurveTo(120, (48 + y1) / 2 - 6, 244, y1); g.stroke(); }
  for (const x of [80, 140, 190]) { g.beginPath(); g.moveTo(x, 14); g.quadraticCurveTo(x + 8, 48, x + 4, 84); g.stroke(); }
  g.restore(); g.globalAlpha = 0.85; path(); g.strokeStyle = '#fff6dc'; g.lineWidth = 4; g.stroke();
  dab(g, 150, 30, 50, 6, -0.1, '#ffffff', 0.45); g.globalAlpha = 1;
  return (WING = ctex(c));
}
// three segments (fuzzy head, thorax, striped abdomen tapering to the sting), six legs, two antennae; forward = +z
let BEEG = null;
function beeGeos() {
  if (BEEG) return BEEG;
  const abd = new THREE.SphereGeometry(0.055, 22, 16); abd.rotateX(Math.PI / 2); abd.scale(1, 0.92, 1.45);
  { const p = abd.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = z < 0 ? 1 + z / 0.08 * 0.45 : 1; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } }
  wobble(abd, 0.004, 3, 40); abd.translate(0, 0, -0.035); bake(abd, P.bee);
  const thorax = bake(ell(0.048, 1, 0.95, 1.05, 0.1, 4).translate(0, 0.012, 0.05), P.thorax);
  const head = bake(ell(0.04, 1.05, 0.95, 0.9, 0.08, 5).translate(0, 0.012, 0.1), P.beeHead);
  const dark = [];
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const l = new THREE.CylinderGeometry(0.0045, 0.003, 0.075, 5); l.translate(0, -0.0375, 0); l.rotateX((k - 1) * 0.45); l.rotateZ(sd * 0.75); l.translate(sd * 0.025, -0.015, 0.055 + (k - 1) * 0.025); dark.push(l); }
    const a = new THREE.CylinderGeometry(0.003, 0.0035, 0.06, 4); a.translate(0, 0.03, 0); a.rotateX(0.9); a.rotateZ(-sd * 0.35); a.translate(sd * 0.015, 0.035, 0.125); dark.push(a);
  }
  const sting = new THREE.ConeGeometry(0.012, 0.04, 6); sting.rotateX(-Math.PI / 2); sting.translate(0, 0, -0.13); dark.push(sting);
  const limbs = bake(mergeGeometries(dark), P.legs);
  const fore = new THREE.PlaneGeometry(0.2, 0.075); fore.translate(0.1, 0, 0); fore.rotateX(-Math.PI / 2);
  const hind = new THREE.PlaneGeometry(0.14, 0.055); hind.translate(0.07, 0, 0); hind.rotateX(-Math.PI / 2);
  const drop = bake(ell(0.034, 1, 1.1, 1, 0.04, 7), P.water, { lift: 0.1 });
  return (BEEG = { abd, thorax, head, limbs, fore, hind, drop });
}
export function bee(parent, look, s = 1, ph = 0) {
  const G = beeGeos(), M = look.beeMats ??= { body: paintMat(look, { kind: 'bee', rim: 0.7 }), fur: paintMat(look, { kind: 'furP', uvs: 2, rim: 0.7 }), limb: paintMat(look, { rim: 0.3 }),
    drop: paintMat(look, { glow: '#c8f8ff', rim: 0.6 }), wing: cardMat(wingTex()) };
  const g = new THREE.Group(), b = new THREE.Group(); b.rotation.order = 'YXZ'; g.add(b); g.scale.setScalar(s); parent.add(g);
  const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); b.add(m); return m; };
  mk(G.abd, M.body, 0, 0, 0); mk(G.thorax, M.fur, 0, 0, 0); mk(G.head, M.fur, 0, 0, 0); mk(G.limbs, M.limb, 0, 0, 0);
  const wings = [1, -1].map((sd) => { const p = new THREE.Group(); p.position.set(0.028 * sd, 0.055, 0.05); b.add(p);
    for (const [geo, z, sw] of [[G.fore, 0, 0], [G.hind, -0.03, 0.35]]) { const w = new THREE.Mesh(geo, M.wing); w.scale.x = sd; w.position.z = z; w.rotation.y = sw * sd; w.renderOrder = 3; p.add(w); }
    return p; });
  const drop = mk(G.drop, M.drop, 0, -0.07, 0.085), dg = glow(b, look, [0, -0.07, 0.085], 0.22, '#9ff0ff', 0);
  const api = { g, b, wings, drop, dg, ph,
    // p, yaw / pitch (flying) or wall = heading angle on a vertical comb (lying on it, back toward +z); flap 0 rest .. 1 flying; d = water drop 0..1
    pose({ p, yaw = 0, pitch = 0, roll = 0, wall = null, flap = 0, f = 0, d = 0, vis = true }) {
      g.visible = vis; if (!vis) return;
      g.position.set(p[0], p[1], p[2]);
      if (wall != null) { g.rotation.set(0, 0, wall); b.rotation.set(Math.PI / 2 - 0.3, 0, 0.6); }   // rolled and head lifted: a 3/4 view, not straight down else { g.rotation.set(0, 0, 0); b.rotation.set(-pitch, yaw, roll); }
      const a = lerp(0.12, 0.25 + 0.95 * (0.5 + 0.5 * Math.sin(f * 2.7 + ph)), flap), sw = lerp(0.7, 0.15, flap);
      wings[0].rotation.set(0, sw, a); wings[1].rotation.set(0, -sw, -a);
      drop.visible = dg.visible = d > 0.01; drop.scale.setScalar(Math.max(0.001, d));
      dg.material.uniforms.op.value = 0.6 * d * (0.7 + 0.3 * Math.sin(f * 0.35 + ph));
    } };
  return api;
}

// ---------- props ----------
let WATER = null;
function waterTex() {
  if (WATER) return WATER; const c = cv(256, 256), g = c.getContext('2d'), R = rng(77);
  const gr = g.createRadialGradient(110, 100, 10, 128, 128, 128); gr.addColorStop(0, '#bff4ff'); gr.addColorStop(0.45, '#5fc8e8'); gr.addColorStop(0.85, '#2f7fc0'); gr.addColorStop(1, '#24508e'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) dab(g, R() * 256, R() * 256, 18 * (0.5 + R()), 4, 0.3 + (R() - 0.5) * 0.6, R() < 0.5 ? '#e8ffff' : '#2a6aa8', 0.08 + 0.12 * R());
  dab(g, 90, 80, 40, 12, -0.5, '#ffffff', 0.55); dab(g, 150, 70, 18, 6, -0.5, '#ffffff', 0.4);
  return (WATER = ctex(c));
}
// chunky blue dog bowl (outer radius 0.46, rim top y 0.175, water at y 0.12)
export function bowl(parent, look, at, s = 1, water = true) {
  const g = new THREE.Group(); g.position.set(...at); g.scale.setScalar(s); parent.add(g);
  const prof = [[0.001, 0], [0.36, 0], [0.43, 0.02], [0.462, 0.09], [0.455, 0.15], [0.425, 0.172], [0.385, 0.165], [0.36, 0.12], [0.34, 0.05], [0.001, 0.05]].map(([r, y]) => new THREE.Vector2(r, y));
  paint(g, wobble(new THREE.LatheGeometry(prof, 48), 0.006, 4, 9), P.bowl, look, { uvs: 2, side: THREE.DoubleSide });
  shadow(g, 0, 0, 0.66, 0.66, 0.5);
  const out = { g, water: null, ripples: [] };
  if (water) {
    out.water = card(g, waterTex(), [0, 0.12, 0], 0.72, 0.72, 2, { solid: true }); out.water.geometry = new THREE.CircleGeometry(0.358, 40); out.water.rotation.x = -Math.PI / 2;
    out.ripples = [0, 1, 2].map(() => { const r = card(g, glowTex(), [0, 0.124, 0], 1, 1, 4, { tint: '#e8ffff', op: 0, add: true }); r.geometry = new THREE.RingGeometry(0.88, 1, 40); r.material.uniforms.map.value = grain('soft'); r.rotation.x = -Math.PI / 2; return r; });
  }
  return out;
}
// wooden hive box on a stand; the entrance slot faces +z (local [0, 0.385, 0.39])
export function hive(parent, look, at) {
  const g = new THREE.Group(); g.position.set(...at); parent.add(g);
  const mat = paintMat(look, { kind: 'wood', uvs: 1.5 }), B = (w, h, d, r, pal, x, y, z, seed, taper = 0) => paint(g, rbox(w, h, d, r, 0.008, seed, taper), pal, look, { mat, at: [x, y, z] });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(0.09, 0.3, 0.09, 0.03, P.woodD, sx * 0.36, 0.15, sz * 0.28, 2 + sx + sz * 3, 0.15);
  B(0.98, 0.06, 0.82, 0.025, P.woodD, 0, 0.32, 0, 7);
  B(0.6, 0.03, 0.2, 0.012, P.wood, 0, 0.335, 0.45, 8);
  B(0.9, 0.42, 0.75, 0.04, P.wood, 0, 0.56, 0, 9, 0.04);
  B(0.93, 0.05, 0.78, 0.02, P.woodD, 0, 0.79, 0, 10);
  B(0.88, 0.42, 0.74, 0.04, P.wood, 0, 1.02, 0, 11, 0.04);
  B(1.08, 0.13, 0.92, 0.045, P.roof, 0, 1.3, 0, 12);
  B(0.5, 0.045, 0.03, 0.012, P.dark, 0, 0.385, 0.375, 13);
  B(0.24, 0.05, 0.03, 0.012, P.woodD, 0, 0.64, 0.38, 14); B(0.24, 0.05, 0.03, 0.012, P.woodD, 0, 1.1, 0.375, 15);
  shadow(g, 0, 0.05, 0.8, 0.68, 0.5);
  return { g, mat, entrance: [at[0], at[1] + 0.385, at[2] + 0.39] };
}
// a sleepy floppy-eared dog lying down, head toward local -x; neck pivot animates the head
export function dog(parent, look, at, rotY) {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.y = rotY; parent.add(g);
  const mat = paintMat(look, { kind: 'fur', uvs: 2 }), Pm = (par, geo, pal, x, y, z) => paint(par, geo, pal, look, { mat, at: [x, y, z] });
  const body = new THREE.Group(); g.add(body);
  Pm(body, ell(0.4, 1.45, 0.62, 0.85, 0.06, 1), P.fur, 0.38, 0.25, 0);
  Pm(body, ell(0.3, 1, 0.9, 0.95, 0.06, 2), P.fur, -0.08, 0.27, 0);
  Pm(body, ell(0.27, 1.05, 0.85, 0.9, 0.06, 3), P.fur, 0.78, 0.24, 0.14);
  for (const sz of [-1, 1]) Pm(g, ell(0.11, 1.9, 0.65, 0.95, 0.05, 4 + sz), P.muz, -0.42, 0.065, 0.15 * sz);
  Pm(g, ell(0.1, 1.8, 0.6, 0.9, 0.05, 9), P.muz, 0.62, 0.06, 0.36);
  const tail = new THREE.Group(); tail.position.set(0.95, 0.3, 0); g.add(tail);
  Pm(tail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.18, -0.06, 0.06], [0.3, -0.16, 0.2], [0.3, -0.22, 0.38]].map((p) => new THREE.Vector3(...p))), 16, 0.045, 8), P.fur, 0, 0, 0);
  const neck = new THREE.Group(); neck.position.set(-0.22, 0.3, 0); g.add(neck);
  const head = new THREE.Group(); neck.add(head);
  Pm(head, ell(0.21, 1.05, 0.92, 0.95, 0.05, 6), P.fur, -0.17, 0.02, 0);
  Pm(head, ell(0.115, 1.35, 0.8, 0.95, 0.04, 7), P.muz, -0.36, -0.04, 0);
  const nose = Pm(head, ell(0.045, 1.1, 0.85, 1.15, 0.03, 8), P.nose, -0.5, 0, 0);
  const eyesC = [], eyesO = [];
  for (const sz of [-1, 1]) {
    const e = new THREE.TorusGeometry(0.035, 0.011, 6, 14, Math.PI); e.rotateZ(Math.PI); e.rotateY(Math.PI / 2);
    eyesC.push(Pm(head, e, P.nose, -0.32, 0.085, 0.1 * sz)); eyesO.push(Pm(head, ell(0.03, 0.8, 1.1, 1, 0.02, 11), P.nose, -0.32, 0.085, 0.1 * sz));
  }
  const ears = [-1, 1].map((sz) => { const p = new THREE.Group(); p.position.set(-0.1, 0.15, 0.16 * sz); p.sz = sz; head.add(p); Pm(p, ell(0.13, 0.6, 1.35, 0.28, 0.05, 12 + sz), P.ear, 0, -0.15, 0.02 * sz); return p; });
  const tongue = Pm(head, ell(0.05, 1.3, 0.35, 0.9, 0.03, 14), P.tongue, -0.47, -0.11, 0);
  shadow(g, 0.3, 0.05, 0.95, 0.5, 0.5);
  return { g, body, tail, neck, head, ears, eyesC, eyesO, tongue, nose };
}
// thermometer on a little painted board; set(T) moves the red column, readout above
export function thermo(parent, look, at, s = 1) {
  const g = new THREE.Group(); g.position.set(...at); g.scale.setScalar(s); parent.add(g);
  paint(g, rbox(0.2, 1.0, 0.05, 0.02, 0.004, 9), P.wood, look, { kind: 'wood', at: [0, 0, -0.02] });
  for (let k = 0; k < 7; k++) paint(g, rbox(0.06, 0.012, 0.012, 0.005, 0.001, 20 + k), P.dark, look, { at: [-0.06, -0.33 + (k * 5 + 5) / 35 * 0.78, 0.01] });
  const band = card(g, glowTex(), [0, -0.33 + (35 - 15) / 35 * 0.78, 0.012], 0.2, 0.09, 4, { tint: '#7fffd0', op: 0, add: true });
  const bulb = paint(g, ell(0.065, 1, 1, 1, 0.03, 3), P.red, look, { at: [0, -0.36, 0.03], glow: '#ffd0a0' });
  const col = paint(g, new THREE.CylinderGeometry(0.019, 0.019, 1, 8).translate(0, 0.5, 0), P.red, look, { at: [0, -0.33, 0.03], glow: '#ffd0a0' });
  paint(g, new THREE.CapsuleGeometry(0.036, 0.72, 6, 12), P.glass, look, { at: [0, 0.06, 0.03], op: 0.45, transparent: true, rim: 0.8 });
  const read = sign(g, '35°C', { w: 0.44, h: 0.2, at: [0, 0.64, 0.03] });
  const yOf = (T) => (T - 15) / 35 * 0.78;
  return { g, band, read, set(T, f, label) { col.scale.y = Math.max(0.01, yOf(T)); const p = 0.12 + 0.1 * Math.sin(f * 0.2); col.material.uniforms.glowA.value = p; bulb.material.uniforms.glowA.value = p; read.write(label ?? `${Math.round(T)}°C`); } };
}
// a one-gallon jug of water
export function jug(parent, look, at) {
  const g = new THREE.Group(); g.position.set(...at); parent.add(g);
  const w = paint(g, rbox(0.25, 0.26, 0.25, 0.06, 0.004, 3), P.water, look, { at: [0, 0.15, 0], glow: '#c8f8ff', rim: 0.6 });
  paint(g, rbox(0.3, 0.36, 0.3, 0.08, 0.006, 4), P.glass, look, { at: [0, 0.19, 0], op: 0.5, transparent: true, rim: 0.8 }).renderOrder = 2;
  paint(g, new THREE.CylinderGeometry(0.05, 0.06, 0.08, 12), P.glass, look, { at: [0, 0.4, 0], op: 0.6, transparent: true });
  paint(g, new THREE.CylinderGeometry(0.058, 0.058, 0.045, 12), P.cap, look, { at: [0, 0.455, 0] });
  const h = paint(g, new THREE.TorusGeometry(0.07, 0.022, 8, 16), P.glass, look, { at: [0.12, 0.31, 0], op: 0.6, transparent: true }); h.rotation.y = Math.PI / 2;
  sign(g, '1 GALLON', { w: 0.26, h: 0.1, at: [0, 0.2, 0.158] });
  shadow(g, 0, 0, 0.26, 0.26, 0.45);
  return { g, water: w };
}

// ---------- painted backgrounds ----------
function skyTex() {
  const c = cv(512, 1024), g = c.getContext('2d'), R = rng(11), gr = g.createLinearGradient(0, 0, 0, 1024);
  [[0, '#22658e'], [0.22, '#3b8fae'], [0.4, '#88c6c4'], [0.47, '#ecd9a2'], [0.5, '#f4dca4'], [0.53, '#a8d4cc'], [1, '#a8d4cc']].forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 900; i++) { const y = R() * 520; dab(g, R() * 512, y, 30 * (0.5 + R()), 5, (R() - 0.5) * 0.15, y < 300 ? '#2f7fa4' : '#cfe8dc', 0.06); }
  for (let k = 0; k < 9; k++) { const cx = 50 + R() * 410, cy = 240 + R() * 190, s = 0.6 + R();   // painted clouds: lit tops, lavender bellies
    for (let i = 0; i < 40; i++) { const dx = (R() - 0.5) * 90 * s, dy = (R() - 0.5) * 24 * s; dab(g, cx + dx, cy + dy, 22 * s * (0.5 + R()), 9 * s, 0, dy < 0 ? '#fff6e0' : '#c9b8d2', 0.18 + 0.15 * R()); } }
  g.globalAlpha = 1; return ctex(c);
}
function canopyTex(w, h, seed, n, rmin, rmax, cols, base) {
  const c = cv(w, h), g = c.getContext('2d'), R = rng(seed);
  g.fillStyle = base; g.fillRect(0, h * 0.8, w, h * 0.2);
  for (let k = 0; k < n; k++) { const x = R() * w, y = h * (0.55 + R() * 0.25), r = rmin + R() * (rmax - rmin);
    for (let i = 0; i < 70; i++) { const a = R() * 6.28, d = r * Math.sqrt(R()), px = x + Math.cos(a) * d * 1.1, py = y + Math.sin(a) * d * 0.9, up = (y - py) / r;
      dab(g, px, py, r * 0.3 * (0.6 + R()), r * 0.17 * (0.6 + R()), R() * 3, up > 0.35 ? cols[R() < 0.5 ? 0 : 1] : up > -0.2 ? cols[2] : cols[3], 0.5 + 0.4 * R()); } }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(0, h * 0.45, 0, h); gr.addColorStop(0, 'rgba(168,212,204,0)'); gr.addColorStop(1, 'rgba(168,212,204,0.75)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over'; return ctex(c);
}
function fenceTex() {
  const c = cv(1024, 128), g = c.getContext('2d'), R = rng(41);
  g.fillStyle = '#b07048'; g.fillRect(0, 44, 1024, 12); g.fillRect(0, 96, 1024, 12);
  for (let x = 4; x < 1024; x += 38) { const w = 26, top = 8 + R() * 6, gr = g.createLinearGradient(0, top, 0, 128);
    gr.addColorStop(0, '#f6cf88'); gr.addColorStop(0.5, '#c88a52'); gr.addColorStop(1, '#6a3a58'); g.fillStyle = gr; g.globalAlpha = 1;
    g.beginPath(); g.moveTo(x + R() * 2, 128); g.lineTo(x + R() * 2, top + 10); g.lineTo(x + w / 2, top); g.lineTo(x + w - R() * 2, top + 10); g.lineTo(x + w - R() * 2, 128); g.fill();
    for (let i = 0; i < 10; i++) dab(g, x + 4 + R() * (w - 8), top + 14 + R() * 100, 3, 14, 0, R() < 0.5 ? '#ffe2a8' : '#7a4458', 0.3); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(168,212,204,0.15)'); gr.addColorStop(1, 'rgba(168,212,204,0.45)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 128);
  g.globalCompositeOperation = 'source-over'; return ctex(c);
}

// ---------- YARD: bowl, dog, hive on honey-gold grass under a teal sky ----------
export const YARD = { hive: [-2.6, 0, -3.0], dog: [1.05, 0, -0.5], dogRot: 0.45, jug: [-1.75, 0, -2.5] };
export function buildYard(g) {
  const look = makeLook('#a8d4cc', 5, 26, '#ffe2a0');
  const sky = card(g, skyTex(), [0, 0, 0], 1, 1, -10); sky.geometry = new THREE.SphereGeometry(45, 32, 16); sky.material.side = THREE.BackSide;
  card(g, canopyTex(1024, 256, 31, 30, 35, 90, ['#9cc8b8', '#e8d9a0', '#4f8a98', '#35607e'], '#5f9a9e'), [-3, 4, -16], 32, 8, -9);
  card(g, canopyTex(1024, 128, 32, 46, 14, 30, ['#d8c870', '#b9c46a', '#5d9a6a', '#2f5a6a'], '#4f8a6a'), [-1, 1.5, -10], 24, 3, -8);
  card(g, fenceTex(), [-2, 0.95, -7], 16, 2, -7);
  // ground: honey-lit grass near, cooler teal-green far, painted sun pools
  const gg = new THREE.PlaneGeometry(50, 50, 80, 80); gg.rotateX(-Math.PI / 2);
  { const G = P.grass.map(hx), p = gg.attributes.position, out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z + 1);
      out.set(rampP(G, 0.6 + 0.16 * Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 1.3 - x * 0.4) + 0.14 * Math.exp(-(x * x + (z + 1) ** 2) / 8) - 0.014 * r + 0.06 * (hash(x, z) - 0.5)), i * 3); }
    gg.setAttribute('paint', new THREE.BufferAttribute(out, 3)); }
  g.add(new THREE.Mesh(gg, paintMat(look, { kind: 'grass', uvs: 18, rim: 0 })));
  // tufts and flowers, kept out of the low camera corridor, the props and the hero bee's flight line
  const R = rng(9), sway = [], keep = (x, z) => {
    if (x > -0.8 && x < 1.0 && z > -0.2 && z < 2.6) return false;
    if (Math.hypot(x - 1.2, z + 0.6) < 1.1 || Math.hypot(x - YARD.hive[0], z - YARD.hive[2]) < 0.9 || Math.hypot(x - YARD.jug[0], z - YARD.jug[2]) < 0.5) return false;
    const ax = 0.2, az = 1.6, bx = -2.2, bz = -1.6, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
    return Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t)) > 0.6;
  };
  const tufts = [0, 1, 2].map((k) => { const r = rng(100 + k), parts = [];
    for (let i = 0; i < 7; i++) { const h = 0.14 + 0.14 * r(), c = new THREE.ConeGeometry(0.02 + 0.012 * r(), h, 4, 1); c.translate(0, h / 2, 0); c.rotateZ((r() - 0.5) * 0.8); c.rotateX((r() - 0.5) * 0.8); c.translate((r() - 0.5) * 0.14, 0, (r() - 0.5) * 0.14); parts.push(c); }
    return bake(mergeGeometries(parts), P.grass, { hk: 0.6 }); });
  const flowers = [P.petal, P.pink].map((pal, k) => { const st = new THREE.CylinderGeometry(0.008, 0.012, 0.3, 5).translate(0, 0.15, 0); bake(st, P.grass, { hk: 0.6 });
    const hd = ell(0.045, 1, 0.55, 1, 0.08, 30 + k).translate(0, 0.31, 0); bake(hd, pal); return mergeGeometries([st, hd]); });
  const gm = paintMat(look, { kind: 'grass', uvs: 1, rim: 0.25 });
  for (let i = 0, n = 0; i < 600 && n < 110; i++) { const x = -6 + R() * 10, z = -6.5 + R() * 9; if (!keep(x, z)) continue; n++;
    const m = new THREE.Mesh(n % 8 === 0 ? flowers[n % 16 === 0 ? 1 : 0] : tufts[n % 3], gm); m.position.set(x, 0, z); m.scale.setScalar(0.8 + 0.6 * R()); m.rotation.y = R() * 6.28; g.add(m); sway.push(m); }
  // props
  const bw = bowl(g, look, [0, 0, 0]), dg = dog(g, look, YARD.dog, YARD.dogRot), hv = hive(g, look, YARD.hive), jg = jug(g, look, YARD.jug);
  // light: painted sun shafts from the upper left, pollen motes, a heat shimmer over the lawn
  const shafts = [[-2.8, 3, -4.5, 1.6], [-1.0, 3, -3.6, 1.1], [0.6, 3, -2.8, 1.4], [-3.8, 3, -2.0, 0.9]].map(([x, y, z, w], i) => shaft(g, [x, y, z], w, 7, 0.35, '#ffe6a0', 0.13 + 0.03 * i));
  motes(g, look, { n: 170, seed: 3, box: [-4, 0.05, -5, 3, 2.6, 1.2], col: '#ffe9a0', size: 0.022, drift: [0.008, 0.012, 0.004] });
  const shimmer = card(g, shaftTex(), [-1.2, 0.35, -1.6], 0.7, 3, 7, { tint: '#ffd9a0', op: 0, add: true, wave: 0.02 }); shimmer.rotation.z = Math.PI / 2; look.timed.push(shimmer.material.uniforms.time);
  // bees: six on the rim (index 2 is the hero), sixteen in the stream
  const rim = [0, 1, 2, 3, 4, 5].map((i) => bee(g, look, 0.8, i * 1.3));
  const stream = [...Array(16)].map((_, i) => bee(g, look, 0.8, i * 0.77));
  return { look, sway, shafts, shimmer, bowl: bw, dog: dg, hive: hv, jug: jg, rim, stream };
}

// ---------- COMB: inside the hive, golden hexagon comb with pale larvae ----------
export const RC = 0.12;                    // cell radius (centre to corner), flat-top hexagons
const SQ3 = Math.sqrt(3);
function combCells() {
  const out = [];
  for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
    const x = i * 1.5 * RC, y = j * SQ3 * RC + (i & 1 ? SQ3 * RC / 2 : 0); if (Math.abs(x) > 2.2 || Math.abs(y) > 2.5) continue;
    const h = hash(i * 1.3 + 0.1, j * 2.1 + 0.3), d = Math.hypot(x + 0.1, y);
    out.push({ x, y, type: d < 0.75 && h < 0.55 ? 'larva' : h < 0.2 ? 'cap' : h < 0.36 ? 'honey' : d < 1.0 && h < 0.7 ? 'larva' : 'empty' });
  }
  return out;
}
function combTex(cells, PW, PH) {
  const K = 1024 / PW, Wc = 1024, Hc = Math.round(PH * K), c = cv(Wc, Hc), g = c.getContext('2d'), R = rng(21);
  g.fillStyle = '#4a2236'; g.fillRect(0, 0, Wc, Hc);
  const hex = (x, y, r) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; if (k) g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else g.moveTo(x + r, y); } g.closePath(); };
  const lin = (y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => gr.addColorStop(o, col)); return gr; };
  for (const cell of cells) {
    const x = (cell.x + PW / 2) * K, y = (PH / 2 - cell.y) * K, r = RC * K; g.globalAlpha = 1;
    hex(x, y, r * 0.96); g.fillStyle = lin(y - r, y + r, [[0, '#ffdf86'], [0.5, '#e2a23a'], [1, '#8a4630']]); g.fill();               // wall: lit top edge, shaded bottom
    hex(x, y, r * 0.78); g.fillStyle = lin(y - r, y + r, [[0, '#3e1a32'], [0.55, '#8a3e2c'], [1, '#d98a32']]); g.fill();              // hole: shadow under the rim, light pooled at the bottom
    if (cell.type === 'honey') { hex(x, y, r * 0.72); g.fillStyle = lin(y - r, y + r, [[0, '#7a2a1a'], [1, '#ffa632']]); g.fill(); dab(g, x - r * 0.3, y - r * 0.3, r * 0.18, r * 0.08, -0.6, '#fff6d0', 0.8); }
    if (cell.type === 'cap') { hex(x, y, r * 0.8); g.fillStyle = '#f2c25a'; g.fill(); dab(g, x - r * 0.2, y - r * 0.25, r * 0.4, r * 0.22, -0.4, '#fff0b0', 0.7); dab(g, x + r * 0.15, y + r * 0.35, r * 0.45, r * 0.15, 0, '#b0703a', 0.5); }
    if (cell.type === 'larva') { g.lineCap = 'round';
      for (const [lw, col, dx] of [[0.4, '#c8907e', 1], [0.3, '#f8ecd0', 0]]) { g.lineWidth = r * lw; g.strokeStyle = col; g.beginPath(); g.arc(x + dx, y + dx * 2, r * 0.36, 0.5, 0.5 + Math.PI * 1.6); g.stroke(); }
      g.lineWidth = r * 0.1; g.strokeStyle = '#fffcf2'; g.beginPath(); g.arc(x - 1, y - 1, r * 0.36, 3.6, 4.8); g.stroke(); }
    for (let k = 0; k < 4; k++) dab(g, x + (R() - 0.5) * r, y + (R() - 0.5) * r, r * 0.35, r * 0.1, R() * 3, R() < 0.5 ? '#fff2c0' : '#5a2a3a', 0.12);
    // painted light: warm strokes on the three upper rim edges, a deep violet-brown one under the bottom edge, orange-brown strokes in the hole
    for (const [a, l] of [[-Math.PI / 2, 0.5], [-Math.PI / 2 - 1.05, 0.4], [-Math.PI / 2 + 1.05, 0.4]]) dab(g, x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * l, r * 0.07, a + Math.PI / 2, '#fff0a8', 0.55 + 0.25 * R());
    dab(g, x, y + r * 0.86, r * 0.45, r * 0.08, 0, '#4a1a34', 0.5);
    if (cell.type === 'empty') for (let k = 0; k < 2; k++) dab(g, x + (R() - 0.5) * r * 0.6, y + r * (0.15 + 0.3 * R()), r * 0.4, r * 0.12, (R() - 0.5) * 0.6, k ? '#a0481e' : '#7a2a1a', 0.4);
  }
  for (let i = 0; i < 700; i++) dab(g, R() * Wc, R() * Hc, 30 + 50 * R(), 6 + 8 * R(), 0.3 + (R() - 0.5) * 0.8, ['#ffe6a0', '#f0a040', '#6a2a3a', '#a0482a'][(R() * 4) | 0], 0.07 + 0.07 * R());   // large confident overlay strokes
  g.globalAlpha = 1; g.fillStyle = lin(0, Hc, [[0, 'rgba(255,220,140,0.25)'], [0.5, 'rgba(255,200,120,0)'], [1, 'rgba(70,30,80,0.45)']]); g.fillRect(0, 0, Wc, Hc);
  return ctex(c);
}
function wetTex() {
  const c = cv(512, 256), g = c.getContext('2d'), R = rng(61);
  for (let i = 0; i < 700; i++) { const a = R() * 6.28, d = Math.sqrt(R()), x = 256 + Math.cos(a) * d * 240, y = 128 + Math.sin(a) * d * 110;
    dab(g, x, y, 20 * (0.5 + R()), 7, (R() - 0.5) * 0.6, ['#7fe6ff', '#bff6ff', '#4fb8e8'][(R() * 3) | 0], 0.18 * (1 - d * 0.6)); }
  for (let i = 0; i < 40; i++) dab(g, 60 + R() * 390, 50 + R() * 140, 14 * (0.5 + R()), 3, -0.4, '#ffffff', 0.5);
  g.globalAlpha = 1; return ctex(c);
}
function wispTex() {
  const c = cv(128, 256), g = c.getContext('2d'), R = rng(71);
  for (let i = 0; i < 160; i++) { const v = R(), x = 64 + 26 * Math.sin(v * 9) * v, y = 256 - v * 240; dab(g, x + (R() - 0.5) * 10, y, 10 + 10 * (1 - v), 16, 0, R() < 0.5 ? '#ffffff' : '#bff4ff', 0.12 * (1 - v * 0.7)); }
  g.globalAlpha = 1; return ctex(c);
}
export function buildComb(g) {
  const look = makeLook('#5a2a40', 3, 9, '#ffd27a'), PW = 4.2, PH = 4.8, cells = combCells();
  card(g, combTex(cells, PW, PH), [0, 0, 0], PW, PH, 0, { solid: true });
  // 3D wax rims and larvae near the middle, on the painted cells
  const sh = new THREE.Shape(), hole = new THREE.Path();
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; if (k) sh.lineTo(0.97 * RC * Math.cos(a), 0.97 * RC * Math.sin(a)); else sh.moveTo(0.97 * RC, 0); }
  for (let k = 6; k > 0; k--) { const a = k * Math.PI / 3; if (k < 6) hole.lineTo(0.79 * RC * Math.cos(a), 0.79 * RC * Math.sin(a)); else hole.moveTo(0.79 * RC * Math.cos(a), 0.79 * RC * Math.sin(a)); }
  sh.holes.push(hole);
  const rimG = bake(wobble(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), 0.004, 2, 30), P.wax, { hk: 0.4 });
  const larvaG = bake(wobble(new THREE.TorusGeometry(0.05, 0.026, 8, 14, Math.PI * 1.25), 0.004, 5, 40), P.larva, { lift: 0.08 });
  const rimM = paintMat(look, { kind: 'waxP', uvs: 7, rim: 0.3 }), larvaM = paintMat(look, { kind: 'waxP', rim: 0.45, glow: '#fff4d0' }), larvae = [];   // extrude UVs are in metres: uvs 7 makes the strokes show
  cells.forEach((c, i) => {
    if (Math.abs(c.x) > 1.25 || Math.abs(c.y) > 1.3) return;
    const m = new THREE.Mesh(rimG, rimM); m.position.set(c.x, c.y, 0); g.add(m);
    if (c.type === 'larva' && Math.abs(c.x) < 0.95 && Math.abs(c.y) < 0.95) { const l = new THREE.Mesh(larvaG, larvaM); l.position.set(c.x, c.y, 0.026); l.rotation.z = hash(i, 3) * 6.28; l.ph = i; g.add(l); larvae.push(l); }
  });
  const T = thermo(g, look, [0.28, 0.0, 0.1], 0.75);
  shaft(g, [-0.5, 0.6, 0.8], 0.5, 3.0, 0.5, '#ffcf7a', 0.2); shaft(g, [0.0, 0.7, 0.7], 0.35, 3.0, 0.5, '#ffe0a0', 0.16); shaft(g, [0.45, 0.8, 0.9], 0.3, 2.6, 0.5, '#ffe6b0', 0.13);
  motes(g, look, { n: 140, seed: 8, box: [-1.2, -1.0, 0.25, 1.2, 1.2, 1.6], col: '#ffd98a', size: 0.03, drift: [0.004, 0.012, 0] });
  const wet = card(g, wetTex(), [-0.18, -0.13, 0.075], 1.0, 0.42, 5, { op: 0 });
  const wisps = [...Array(7)].map((_, i) => { const w = card(g, wispTex(), [-0.55 + i * 0.12, 0, 0.32], 0.22, 0.5, 8, { tint: '#d8f8ff', op: 0, add: true, wave: 0.03 }); look.timed.push(w.material.uniforms.time); return w; });
  const freeDrop = paint(g, ell(0.034, 1, 1.1, 1, 0.04, 9), P.water, look, { glow: '#c8f8ff', rim: 0.6 }); freeDrop.scale.setScalar(1.5);
  const freeGlow = glow(g, look, [0, 0, 0], 0.3, '#9ff0ff', 0);
  const crawl = [0, 1, 2].map((i) => bee(g, look, 1.5, i * 2.1));
  const B = bee(g, look, 1.5, 0.4), A = bee(g, look, 1.5, 1.7), fan = [0, 1, 2].map((i) => bee(g, look, 1.5, 3 + i));  return { look, larvae, larvaM, T, wet, wisps, freeDrop, freeGlow, crawl, A, B, fan, warm: v3('#ffd27a'), cool: v3('#9ff0ff') };
}

// ---------- TEST: a dry hive under a hot lamp, no water ----------
function backdropTex() {
  const c = cv(1024, 640), g = c.getContext('2d'), R = rng(91), gr = g.createRadialGradient(512, 380, 20, 512, 380, 640);
  [[0, '#ffb060'], [0.3, '#c4583e'], [0.62, '#6a3a5e'], [1, '#2a5a7a']].forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 900; i++) { const x = R() * 1024, y = R() * 640, d = Math.hypot(x - 512, y - 380) / 640; dab(g, x, y, 40 * (0.5 + R()), 10, (R() - 0.5) * 1.2, d < 0.35 ? '#ffd08a' : d < 0.6 ? '#8a3a50' : '#3a7a94', 0.07); }
  g.globalAlpha = 1; return ctex(c);
}
export function buildTest(g) {
  const look = makeLook('#2c5874', 6, 16, '#ff9a5a');
  card(g, backdropTex(), [0, 3.2, -4], 16, 9, -10);
  const fg = new THREE.PlaneGeometry(16, 10, 40, 30); fg.rotateX(-Math.PI / 2);
  { const G = P.floor.map(hx), p = fg.attributes.position, out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); out.set(rampP(G, 0.72 - 0.09 * Math.hypot(x, z - 0.3) + 0.05 * (hash(x, z) - 0.5)), i * 3); }
    fg.setAttribute('paint', new THREE.BufferAttribute(out, 3)); }
  g.add(new THREE.Mesh(fg, paintMat(look, { kind: 'wood', uvs: 5, rim: 0 })));
  const hv = hive(g, look, [0, 0, 0]);
  const halo = glow(g, look, [0, 0.8, -0.4], 3.2, '#ff5a2a', 0);
  // the lamp: cord, cap, bulb, halo and a painted cone of light
  paint(g, new THREE.CylinderGeometry(0.012, 0.012, 2, 6), P.dark, look, { at: [0, 3.2, 0.3] });
  paint(g, rbox(0.16, 0.14, 0.16, 0.04, 0.003, 3), P.dark, look, { at: [0, 2.18, 0.3] });
  const bulb = paint(g, ell(0.17, 1, 1.15, 1, 0.03, 4), ['#e0a040', '#fff0a0', '#ffffff'], look, { at: [0, 1.95, 0.3], glow: '#fff6c8' });
  const bulbGlow = glow(g, look, [0, 1.95, 0.35], 1.4, '#ffd890', 0.2);
  const cone = shaft(g, [0, 0.95, 0.2], 1.9, 2.1, 0, '#ffe0a0', 0);
  const shim = [-0.3, 0, 0.3].map((x, i) => { const s = card(g, shaftTex(), [x, 1.85, 0.45], 0.35, 0.9, 7, { tint: '#ff9a5a', op: 0, add: true, wave: 0.025 }); s.rotation.z = Math.PI; look.timed.push(s.material.uniforms.time); return s; });
  const embers = motes(g, look, { n: 60, seed: 5, box: [-0.8, 0.3, -0.2, 0.8, 2.2, 0.8], col: '#ffa050', size: 0.018, drift: [0, 0.05, 0], op: 0 });
  const T = thermo(g, look, [0.82, 0.55, 0.35], 1);
  const dish = bowl(g, look, [-0.45, 0, 0.95], 0.4, false);
  const testSign = sign(g, 'TEST', { w: 0.48, h: 0.22, at: [-0.42, 1.6, 0.3], bg: '#fff0c8' });
  const noWater = sign(g, 'NO WATER', { w: 0.6, h: 0.2, at: [-0.45, 0.36, 1.0], bg: '#ffe0d0', fg: '#8a1c2c' });
  const bees = [-0.18, 0.02, 0.2].map((x, i) => bee(g, look, 1, i * 2));
  return { look, hive: hv, halo, bulb, bulbGlow, cone, shim, embers, T, dish, testSign, noWater, bees };
}
