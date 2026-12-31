// SEM sets for "How hook and loop tape sticks". One shader (semMat) for every surface: brightness = base + k * (1 - |N.V|)^p + detector term
// (light from above) + per-frame grain, greyscale with an optional soft false-colour tint (amber hooks, blue loops).
// Micro units: one hook is 1 tall (stem 0.7, curl radius 0.3, crook centre at x = 0.3), a loop hangs 1.6 with its bottom bar at y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const sm = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
export const up = (f, a, n) => sm((f - a) / n);
export const lerp = (a, b, k) => a + (b - a) * k;
export const FRAME_U = { value: 0 };                       // shared by every material: seeds the grain
const AMBER = '#ffd49a', BLUE = '#a9cdff';
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const VS = `uniform float uBrushX, uFall, uFallH, uFrame; uniform vec2 uDrift;
#ifdef LINT
attribute vec4 aSeed;
#endif
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main() {
  vec3 p = position;
#ifdef LINT
  float lift = smoothstep(aSeed.x - 0.3, aSeed.x + 4.0, uBrushX);            // the brush passes: the fibre is lifted out and away
  p.y += lift * (9.0 + 4.0 * aSeed.z); p.x += lift * (2.0 + 2.0 * aSeed.w);
  float fall = clamp((uFall - aSeed.z * 0.5) / 0.5, 0.0, 1.0); fall = 1.0 - (1.0 - fall) * (1.0 - fall);
  float off = (1.0 - fall) * uFallH * (1.0 + 0.5 * aSeed.w);                  // drifting in along uDrift, landing at rest
  p.xy += off * uDrift; p.z += (1.0 - fall) * sin(aSeed.w * 6.283 + uFrame * 0.05) * 0.25 * uFallH;
#endif
  vec4 lp = vec4(p, 1.0); vec3 n = normal;
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp; n = mat3(instanceMatrix) * n;
#endif
  vec4 wp = modelMatrix * lp;
  vN = normalize(mat3(modelMatrix) * n); vW = wp.xyz; vV = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
// MICRO (flat surfaces): world-space pores (Worley pits) + fine fibre ridges, applied as a bump on the normal, so the fresnel
// term lights every pore rim and fibre ridge; uTexS = features per world unit (about 35-45 px each at the set's camera distance)
const FS = `uniform vec3 uTint; uniform float uAmt, uBase, uK, uP, uDet, uFrame, uTexS;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
#ifdef MICRO
float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float worley(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 1.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = vec3(x, y, z);
    vec3 r = o + vec3(h3(i + o), h3(i + o + 17.1), h3(i + o + 43.7)) - f; d = min(d, dot(r, r)); }
  return sqrt(d); }
#endif
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), V = normalize(vV);
  float pore = 0.0;
#ifdef MICRO
  vec3 q = vW * uTexS; float n = vnoise(q * 0.7);
  pore = 1.0 - smoothstep(0.08, 0.3, worley(q));
  float fib = smoothstep(0.7, 1.0, sin((q.x * 0.8 + q.z * 0.6) * 2.2 + n * 6.0)) + smoothstep(0.75, 1.0, sin((q.z * 0.9 - q.y * 0.4 - q.x * 0.3) * 1.7 + n * 5.0));
  float h = (-0.7 * pore + 0.35 * fib + 0.25 * vnoise(q * 3.0)) * 0.35 / uTexS;
  vec3 dpx = dFdx(vW), dpy = dFdy(vW), r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);   // derivative bump (Mikkelsen)
  N = normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
#endif
  float b = uBase + uK * pow(1.0 - abs(dot(N, V)), uP) + uDet * max(N.y, 0.0) - 0.12 * pore;
  b += (hash(floor(gl_FragCoord.xy) + vec2(fract(uFrame * 0.137) * 517.0, fract(uFrame * 0.311) * 263.0)) - 0.5) * 0.14;
  gl_FragColor = vec4(clamp(b, 0.0, 1.0) * mix(vec3(1.0), uTint, uAmt), 1.0);
}`;
export function semMat({ tint = '#ffffff', amt = 0, base = 0.1, k = 1.0, p = 2.0, det = 0.12, lint = false, micro = 0 } = {}) {
  const defines = {}; if (lint) defines.LINT = 1; if (micro) defines.MICRO = 1;
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, defines,
    uniforms: { uTint: { value: new THREE.Color(tint) }, uAmt: { value: amt }, uBase: { value: base }, uK: { value: k }, uP: { value: p }, uDet: { value: det }, uTexS: { value: micro || 1 },
      uFrame: FRAME_U, uBrushX: { value: -1e3 }, uFall: { value: 1 }, uFallH: { value: 0 }, uDrift: { value: new THREE.Vector2(0, 1) } } });
}

// ---- geometry
const tube = (pts, n, r, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), n, r, rs);
const ball = (r, [x, y, z = 0]) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, z);
// stiff hook: stem, curl over toward +x, tip pointing down; flared foot
function hookGeo() {
  const pts = [[0, 0], [0, 0.35], [0, 0.7]];
  for (let i = 1; i <= 12; i++) { const a = Math.PI - (Math.PI + 0.5) * i / 12; pts.push([0.3 + 0.3 * Math.cos(a), 0.7 + 0.3 * Math.sin(a)]); }
  const tip = pts.at(-1);
  return mergeGeometries([tube(pts, 48, 0.06), ball(0.06, tip), new THREE.CylinderGeometry(0.06, 0.13, 0.16, 10).translate(0, 0.08, 0)]);
}
// soft loop: a U in the yz plane, bottom bar along z at y = 0, legs up to y = 1.6; two filaments
function loopGeo() {
  const strand = (dx, w, sag) => { const pts = [[dx, 1.6, -w], [dx + 0.02, 1.0, -w - 0.02], [dx, 0.4, -w]];
    for (let i = 1; i < 8; i++) { const a = Math.PI + Math.PI * i / 8; pts.push([dx + sag * Math.sin(Math.PI * i / 8), w + w * Math.sin(a), w * Math.cos(a)]); }
    pts.push([dx, 0.4, w], [dx - 0.02, 1.0, w + 0.02], [dx, 1.6, w]); return tube(pts, 48, 0.04, 6); };
  return mergeGeometries([strand(0, 0.25, 0.02), strand(0.07, 0.22, -0.03).translate(0, 0.04, 0)]);
}
// coarse bristle, bent back (tip trails toward -x as the brush sweeps +x)
const bristleGeo = () => mergeGeometries([tube([[0, 4.6], [0, 3], [-0.1, 1.8], [-0.35, 0.8], [-0.65, 0.25]], 24, 0.09, 8), ball(0.09, [-0.65, 0.25])]);
// woven backing: warp and weft ridges over / under
function fabric(w, d, n, amp, f, mat) {
  const geo = new THREE.PlaneGeometry(w, d, n, n).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i);
    p.setY(i, amp * ((0.5 + 0.5 * Math.cos(x * f)) * (0.5 + 0.5 * Math.sin(z * f / 2)) + (0.5 + 0.5 * Math.cos(z * f)) * (0.5 - 0.5 * Math.sin(x * f / 2)))); }
  geo.computeVertexNormals(); return new THREE.Mesh(geo, mat);
}
// matted lint: tangled thin fibres in a box; aSeed = (start x, -, rnd, rnd) drives lift-out (brush) and drift-in (uFall) in the shader
export function makeLint({ n, x, y, z, len, r, seed = 1 }) {
  const rnd = rng(seed), R = (a) => a[0] + (a[1] - a[0]) * rnd(), parts = [];
  for (let i = 0; i < n; i++) {
    const L = R(len), p = [R(x), R(y), R(z)], pts = [p.slice()]; let a = rnd() * 6.283, dy = (rnd() - 0.5) * 0.3;
    for (let j = 0; j < 5; j++) { a += (rnd() - 0.5) * 1.6; p[0] += Math.cos(a) * L / 5; p[2] += Math.sin(a) * L / 5; p[1] = Math.min(y[1], Math.max(y[0], p[1] + dy * L / 5 + (rnd() - 0.5) * L * 0.08)); pts.push(p.slice()); }
    const g = tube(pts, 12, R(r), 4), s = [pts[0][0], pts[0][1], rnd(), rnd()], cnt = g.attributes.position.count, arr = new Float32Array(cnt * 4);
    for (let k = 0; k < cnt; k++) arr.set(s, k * 4);
    g.setAttribute('aSeed', new THREE.BufferAttribute(arr, 4)); parts.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(parts), semMat({ base: 0.2, k: 0.85, p: 1.6, det: 0.1, lint: true }));
  m.frustumCulled = false; return m;
}
function instances(geo, mat, list, scale) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3().setScalar(scale);
  list.forEach(([x, y, z, yaw], i) => im.setMatrixAt(i, m.compose(v.set(x, y, z), q.setFromEuler(e.set(0, yaw, 0)), s)));
  im.frustumCulled = false; return im;
}
const hookMat = () => semMat({ tint: AMBER, amt: 0.55, base: 0.08, k: 1.15, p: 2.0 });
const loopMat = () => semMat({ tint: BLUE, amt: 0.55, base: 0.1, k: 1.05, p: 1.8 });

// ---- the strap at x20: hook strip (lying in xz) + loop flap hinged at x = -5.2 (flap.rotation.z = opening angle)
export function makeStrap(seed = 3) {
  const g = new THREE.Group(), rnd = rng(seed), slab = semMat({ base: 0.04, k: 1.2, p: 2.5, micro: 8 });
  const hs = new THREE.Mesh(new RoundedBoxGeometry(10.4, 0.4, 3.4, 2, 0.12), slab); hs.position.y = -0.2; g.add(hs);
  const hk = [], lp = [];
  for (let x = -5; x <= 5.001; x += 0.2) for (let z = -1.6; z <= 1.601; z += 0.2) {
    hk.push([x + (rnd() - 0.5) * 0.06, 0, z + (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.7]);
    lp.push([5.2 + x + (rnd() - 0.5) * 0.08, -0.19, z + (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.9]); }
  g.add(instances(hookGeo(), hookMat(), hk, 0.14));
  const flap = new THREE.Group(); flap.position.set(-5.2, 0.2, 0); g.add(flap);
  const ls = new THREE.Mesh(new RoundedBoxGeometry(10.4, 0.4, 3.4, 2, 0.12), slab); ls.position.set(5.2, 0.2, 0); flap.add(ls);
  flap.add(instances(loopGeo(), loopMat(), lp, 0.12));
  return { group: g, flap };
}

// x20: the cuff strap on the jacket fabric, matted lint on the hook side
export function makeMacro() {
  const group = new THREE.Group();
  group.add(fabric(40, 40, 220, 0.07, 4, semMat({ base: 0.04, k: 1.2, p: 2.5, micro: 8 })).translateY(-0.45));
  const strap = makeStrap(3); group.add(strap.group);
  const lint = makeLint({ n: 260, x: [-5, 5], y: [0.02, 0.2], z: [-1.6, 1.6], len: [0.15, 0.45], r: [0.005, 0.009], seed: 11 }); strap.group.add(lint);
  return { group, strap, lint };
}

// x500: hook rows (x -6..6 step 1, z -8..4 step 0.8), loops above (group: position.y = bar height, .x = side offset), lint, brush
export function makeMicro() {
  const group = new THREE.Group(), rnd = rng(5), hk = [], lp = [], br = [];
  group.add(fabric(30, 30, 220, 0.06, 5, semMat({ base: 0.04, k: 1.2, p: 2.5, micro: 6 })).translateY(-0.03));
  for (let x = -6; x <= 6; x++) for (let z = -8; z <= 4.001; z += 0.8) { hk.push([x, 0, z, (rnd() - 0.5) * 0.12]); lp.push([x + 0.3, 0, z, (rnd() - 0.5) * 0.1]); }
  group.add(instances(hookGeo(), hookMat(), hk, 1));
  const loops = new THREE.Group(); group.add(loops);
  loops.add(instances(loopGeo(), loopMat(), lp, 1));
  const lb = fabric(14, 14, 120, 0.08, 4, semMat({ base: 0.04, k: 1.2, p: 2.5, micro: 6 })); lb.position.set(0.3, 1.62, -2); loops.add(lb);   // only over the grid: the camera stays outside it
  const lint = makeLint({ n: 560, x: [-7.5, 7.5], y: [0.05, 1.3], z: [-8.5, 5], len: [0.8, 2.2], r: [0.012, 0.024], seed: 21 }); group.add(lint);
  // brush: bristle rows between the hook rows (z = hook z + 0.4), so they sweep the gaps
  const brush = new THREE.Group(); group.add(brush);
  // rows stop at z = 2: a bristle in the front row passed right by the lens like a pillar
  for (let z = -8.4; z <= 2.01; z += 0.8) for (const x of [0, 0.35, 0.7]) br.push([x + (rnd() - 0.5) * 0.1, 0, z + (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.15]);
  brush.add(instances(bristleGeo(), semMat({ base: 0.05, k: 1.2, p: 2.5 }), br, 1));
  const block = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.9, 11.4, 3, 0.2), semMat({ base: 0.04, k: 1.2, p: 2.5, micro: 6 })); block.position.set(0.35, 4.9, -3.2); brush.add(block);
  return { group, loops, lint, brush };
}

// inside the washing machine: perforated drum wall, the strap lying open on it; lintA drifts in through the gap, lintB lands on the shut flap
export function makeDrum() {
  const group = new THREE.Group(), shape = new THREE.Shape();
  shape.moveTo(-16, -16); shape.lineTo(16, -16); shape.lineTo(16, 16); shape.lineTo(-16, 16); shape.lineTo(-16, -16);
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const h = new THREE.Path(); h.absarc(i * 2.1 + (j & 1) * 1.05, j * 2.1, 0.55, 0, Math.PI * 2, true); shape.holes.push(h); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2, curveSegments: 18 }).rotateX(-Math.PI / 2);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.75 - p.getX(i) ** 2 / 60);   // the drum's curve
  group.add(new THREE.Mesh(geo, semMat({ base: 0.05, k: 1.2, p: 2.5, det: 0.12, micro: 5 })));
  const strap = makeStrap(9); strap.group.rotation.y = 0.25; group.add(strap.group);
  const lintA = makeLint({ n: 220, x: [-1, 5], y: [0.02, 0.2], z: [-1.6, 1.6], len: [0.15, 0.45], r: [0.005, 0.009], seed: 31 });
  lintA.material.uniforms.uFallH.value = 4; lintA.material.uniforms.uDrift.value.set(1.5, 0.4);
  const lintB = makeLint({ n: 160, x: [-4.5, 5], y: [0.62, 0.68], z: [-1.5, 1.5], len: [0.15, 0.45], r: [0.005, 0.009], seed: 41 });
  lintB.material.uniforms.uFallH.value = 5; lintB.material.uniforms.uDrift.value.set(0.3, 1);
  strap.group.add(lintA, lintB);
  return { group, strap, lintA, lintB };
}

// a dark grainy field around everything (the SEM background)
export const backdrop = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), semMat({ base: 0.03, k: 0, det: 0 })); m.material.depthWrite = false; m.renderOrder = -1; return m; };

// bottom info bar like a real SEM micrograph: kV, magnification, working distance, scale bar
export function drawHud(g, mag) {
  g.save(); g.fillStyle = '#000'; g.fillRect(0, 1800, 1080, 120);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.font = '30px Menlo, "DejaVu Sans Mono", Consolas, monospace'; g.textBaseline = 'middle';
  const M = mag >= 100 ? Math.round(mag / 10) * 10 : Math.round(mag);
  g.fillText('15.0kV', 36, 1860); g.fillText(`x${M}`, 230, 1860); g.fillText('WD 10mm', 400, 1860);
  const umPx = 120000 / (M * 1080);                         // field of 120 mm on the print / magnification, over 1080 px
  let v = 1; for (const c of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) if (c / umPx <= 260) v = c;
  const len = v / umPx, x1 = 1040;
  g.lineWidth = 6; g.beginPath(); g.moveTo(x1 - len, 1878); g.lineTo(x1, 1878); g.stroke();
  g.textAlign = 'center'; g.fillText(v >= 1000 ? `${v / 1000} mm` : `${v} µm`, x1 - len / 2, 1840);
  g.restore();
}
