// The floating voxel valley: snowy hills, reservoir, concrete dam cut open at +x (intake gate, penstock, turbine, magnets in copper coils),
// tailrace tunnel to the river, a small town downstream fed by a copper power line. Everything is a pure function of t (seconds).
import * as THREE from 'three';
import { V, Vox, hash, voxGeometry } from './voxel.js';

// grid (i 0..47 across the valley = x, j up = y, k 0..79 downstream = z); voxel (i, j, k) has its corner at W(i, j, k)
const O = [-24 * V, -8 * V, -40 * V];
const NI = 48, NK = 80;
const C = {
  snow: 0xeef2f7, snow2: 0xe0e8f2, grass: 0x5e9e3e, grass2: 0x4f8c36, dirt: 0x7b5334, dirt2: 0x6a482d, stone: 0x8a8d92, stone2: 0x7b7e84, rock: 0x5c5e63,
  sand: 0xd6c08a, sand2: 0xc8af78, conc: 0xb6b8bb, conc2: 0xaaadb1, concLine: 0x9a9da2, crest: 0xc8cacc, roof: 0x8b8f96, room: 0x8e9298,
  steel: 0x58606a, steel2: 0x6a7380, copper: 0xc8742f, copper2: 0xdd8c44, magnet: 0xd8312a, magnet2: 0xb52520, gold: 0xf4c430, gold2: 0xe8b21e,
  gate: 0xff8c1a, gate2: 0xe8760f, trunk: 0x6b4a2b, pine: 0x2f6b3a, pine2: 0x3b7d45, door: 0x5a3b24, pole: 0x6b6f75,
  water: 0x3d8fd6, water2: 0x4797dc, waterTop: 0x67afe8, flow: 0x5aa8ea, flowDeep: 0x3b86d0, foam: 0xeaf5ff,
  winOff: 0x2b3550, winOn: 0xffd56b, winPower: 0xffcf5a, pulse: 0xffef8a,
};
const pick = (a, b, i, j, k, s) => (hash(i, j, k, s) < 0.5 ? a : b);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ---------- terrain ----------
const TOP = new Int16Array(NI * NK);
function groundTop(i, k) {
  let h;
  if (k < 34) h = 3 + Math.max(0, (18 - i) * 2) + Math.max(0, (12 - k) * 3.2);   // reservoir basin, hill at -x, far shore
  else if (k < 60) h = (i >= 26 ? 3 : 8) + Math.max(0, (16 - i) * 2);              // under the dam / powerhouse, bank beside it
  else h = (i >= 32 ? 3 : 8) + Math.max(0, (14 - i) * 2.2);                       // river bed at +x, town bank, hill at -x
  if (h > 9) h += 1.5 * Math.sin(i * 0.9 + k * 0.37) + 1.2 * Math.sin(k * 0.53 - i * 0.41);
  return Math.min(39, Math.round(h));
}
for (let i = 0; i < NI; i++) for (let k = 0; k < NK; k++) TOP[i * NK + k] = groundTop(i, k);
const top = (i, k) => (i >= 0 && i < NI && k >= 0 && k < NK ? TOP[i * NK + k] : -1);

// ---------- timeline (seconds, voice-timed) ----------
// intake gate: 0..5 voxels up. Preview opening on "the water that goes THROUGH it", shut again, then opens for good on "a gate deep inside the dam opens"
export function gateSteps(t) {
  const up = (t0, dt) => Math.max(0, Math.min(5, Math.floor((t - t0) / dt) + 1));
  if (t < 6.4) return up(3.9, 0.1);
  if (t < 17.3) return 5 - up(6.4, 0.1);
  return up(17.3, 0.32);
}
const intake = (t) => gateSteps(t) >= 2;
// water over the crest (0..1): pours at the open, thins, "more water pours over the top" (12 s), stops when the deep gate opens
export function spill(t) {
  if (t < 6.6) return 0.45;
  if (t < 11.7) return 0.3;
  if (t < 13.2) return 0.3 + 0.7 * (t - 11.7) / 1.5;
  return t < 17.3 ? 1 : 0;
}
const PIPE_SPEED = 16, SPILL_SPEED = 15;                                  // cells per second: water moves cube by cube
// turbine: first-order spin-up toward the flow that reaches it, integrated on a fixed 60 Hz grid (deterministic)
const DT = 1 / 60, NT = 60 * 40, SPD = new Float64Array(NT + 1), ANG = new Float64Array(NT + 1);
for (let n = 1; n <= NT; n++) {
  const target = intake(n * DT - 13 / PIPE_SPEED) ? 1 : 0;
  SPD[n] = SPD[n - 1] + (target - SPD[n - 1]) * (1 - Math.exp(-DT / 0.6));
  ANG[n] = ANG[n - 1] + SPD[n] * 2 * Math.PI * 1.1 * DT;
}
const sample = (A, t) => { const x = Math.min(NT, Math.max(0, t / DT)), n = Math.floor(x), f = x - n; return n >= NT ? A[NT] : A[n] * (1 - f) + A[n + 1] * f; };
export const turbineSpeed = (t) => sample(SPD, t);
// share of the town's windows that are lit
export function power(t) {
  const base = t < 12.3 ? 0.25 : t < 15.5 ? 0.25 - 0.21 * (t - 12.3) / 3.2 : 0.04;
  let p = base + 0.62 * turbineSpeed(t);
  if (t > 31.0) p = Math.max(p, 0.66 + 0.42 * clamp01((t - 31.0) / 1.45));   // "every window is lit" lands on "lit" (32.45 s)
  return p;
}

// ---------- paths (k, j) ----------
const PIPE = [];                                                          // penstock centreline, 2 cells tall
for (let k = 34; k <= 36; k++) PIPE.push([k, 21]);
for (let s = 1; s <= 6; s++) PIPE.push([36 + s, 21 - s]);                  // falls at 45 degrees
for (let k = 43; k <= 46; k++) PIPE.push([k, 15]);                          // into the turbine (axis k 51, j 15)
const PIPE_IN = new Set(); for (const [k, j] of PIPE) { PIPE_IN.add(k * 100 + j); PIPE_IN.add(k * 100 + j + 1); }
const TAIL = [];                                                          // tailrace: drop under the runner, tunnel to the river
for (let j = 11; j >= 7; j--) TAIL.push([[50, j], [51, j]]);
TAIL.push([[50, 6], [51, 6], [50, 5], [51, 5]]);
for (let k = 52; k <= 59; k++) TAIL.push([[k, 5], [k, 6]]);
const SPILL = [];                                                         // [k, j, step index, layer] over the crest, down the face, over the powerhouse roof, into the river
{ let p = 0;
  for (let k = 33; k <= 37; k++) { SPILL.push([k, 32, p, 0], [k, 33, p, 1]); p++; }
  for (let j = 31; j >= 24; j--) { const k = 38 + 31 - j; SPILL.push([k, j, p, 0], [k + 1, j, p, 1]); p++; }
  for (let k = 46; k <= 59; k++) { SPILL.push([k, 24, p, 0], [k, 25, p, 1]); p++; }
  for (let j = 24; j >= 7; j--) { SPILL.push([60, j, p, 0], [61, j, p, 1]); p++; } }
const SPILL_END = SPILL[SPILL.length - 1][2];

export function buildWorld(ctx) {
  const { lit, scene } = ctx;
  const S = new Vox(), WATER = new Vox(), WIN = new Vox(), wins = [];

  // ground columns: snow / grass top, 3 dirt layers, stone, bedrock (the cut edges show the layers)
  for (let i = 0; i < NI; i++) for (let k = 0; k < NK; k++) {
    const T = top(i, k), wet = (k < 34 && T < 31) || (k >= 60 && i >= 32);
    for (let j = 0; j <= T; j++) {
      const d = T - j;
      S.set(i, j, k, d === 0 ? (wet ? pick(C.sand, C.sand2, i, j, k, 1) : hash(i, j, k, 2) < 0.72 ? pick(C.snow, C.snow2, i, j, k, 3) : pick(C.grass, C.grass2, i, j, k, 4))
        : d <= 3 ? pick(C.dirt, C.dirt2, i, j, k, 5) : j <= 1 ? C.rock : pick(C.stone, C.stone2, i, j, k, 6));
    }
  }
  // dam (vertical upstream face k 34, crest j 31, sloped downstream face) and the powerhouse at its toe
  const inDam = (j, k) => j >= 4 && j <= 31 && k >= 34 && k <= (j >= 24 ? 37 + 31 - j : 44);
  const inPower = (i, j, k) => i >= 26 && j >= 4 && j <= 23 && k >= 44 && k <= 59;
  for (let i = 0; i < NI; i++) for (let k = 34; k <= 59; k++) for (let j = 4; j <= 31; j++) {
    if (j <= top(i, k)) continue;
    const dam = inDam(j, k), ph = inPower(i, j, k);
    if (!dam && !ph) continue;
    S.set(i, j, k, j === 31 ? C.crest : ph && !dam && j === 23 ? C.roof : j % 5 === 0 ? C.concLine : pick(C.conc, C.conc2, i, j, k, 7));
  }
  // cutaway: turbine hall open to the cut face, tailrace tunnel, drop shaft under the runner
  for (let i = 36; i < NI; i++) for (let k = 44; k <= 58; k++) for (let j = 8; j <= 22; j++) S.del(i, j, k);
  for (let i = 37; i < NI; i++) { for (let k = 49; k <= 59; k++) for (let j = 4; j <= 6; j++) S.del(i, j, k); for (let k = 50; k <= 51; k++) S.del(i, 7, k); }
  // penstock: open channel (i 39..41) lined with steel, the dam in front of it cut away so the cut face shows the water inside
  const nearPipe = (k, j, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (PIPE_IN.has((k + a) * 100 + j + b)) return true; return false; };
  for (let k = 34; k <= 48; k++) for (let j = 12; j <= 25; j++) {
    if (k >= 35 && nearPipe(k, j, 2)) for (let i = 42; i < NI; i++) if (inDam(j, k)) S.del(i, j, k);
    if (PIPE_IN.has(k * 100 + j)) { for (let i = 39; i <= 41; i++) S.del(i, j, k); S.set(38, j, k, C.steel); }
    else if (k <= 46 && nearPipe(k, j, 1)) for (let i = 38; i <= 41; i++) S.set(i, j, k, pick(C.steel, C.steel2, i, j, k, 8));
  }
  // intake gate rails in the reservoir and the hoist house on the crest
  for (let j = 4; j <= 31; j++) for (let k = 31; k <= 33; k++) S.set(37, j, k, C.steel);   // back rail only: a front rail hid the gate from the cut face
  for (let i = 37; i <= 44; i++) for (let k = 31; k <= 35; k++) for (let j = 32; j <= 34; j++) S.set(i, j, k, j === 34 ? C.steel : C.steel2);
  // stator: a steel ring with 12 copper coils round the turbine axis (k 51, j 15)
  const ring = (r0, r1, fn) => { for (let a = -8; a <= 7; a++) for (let b = -8; b <= 7; b++) { const r = Math.hypot(a + 0.5, b + 0.5); if (r >= r0 && r <= r1) fn(a, b, r, Math.atan2(b + 0.5, a + 0.5)); } };
  const frac = (ang, n) => (((ang / (2 * Math.PI)) * n) % 1 + 1) % 1;
  ring(5.6, 7.0, (a, b, r, ang) => {
    S.set(42, 15 + b, 51 + a, C.steel);
    const f = frac(ang, 12); if (f > 0.15 && f < 0.85) for (let i = 43; i <= 45; i++) S.set(i, 15 + b, 51 + a, Math.floor(r * 1.4) % 2 ? C.copper : C.copper2);
  });
  // copper power line: up from the coils, over the roof, poles to the town
  const WIRE = [];
  const wire = (i, j, k) => { const l = WIRE[WIRE.length - 1]; if (!l || l[0] !== i || l[1] !== j || l[2] !== k) WIRE.push([i, j, k]); };
  for (let j = 21; j <= 27; j++) wire(44, j, 51);
  for (let i = 43; i >= 30; i--) wire(i, 27, 51);
  const line = (a, b, sag) => { const n = 2 * Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]));
    for (let s = 1; s <= n; s++) { const u = s / n; wire(Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u - sag * Math.sin(Math.PI * u)), Math.round(a[2] + (b[2] - a[2]) * u)); } };
  line([30, 27, 51], [28, 20, 64], 2); line([28, 20, 64], [20, 17, 69], 1.5);
  for (let j = 24; j <= 26; j++) S.set(30, j, 51, C.pole);
  for (let j = 9; j <= 19; j++) S.set(28, j, 64, C.pole);
  for (let j = 9; j <= 16; j++) S.set(20, j, 69, C.pole);
  for (const [i, j, k] of WIRE) S.set(i, j, k, pick(C.copper, C.copper2, i, j, k, 9));
  // town: blocky houses with snowy stepped roofs; windows are separate cubes that switch on and off
  const houses = [[14, 61, 0xe2d2b0, 0xb0442f], [21, 62, 0xc99a6b, 0x8c5a3a], [14, 68, 0xd8dde2, 0x3f5f8a], [22, 69, 0xe2d2b0, 0xb0442f], [15, 75, 0xc99a6b, 0x3f5f8a], [23, 75, 0xd8dde2, 0x8c5a3a]];
  const addWin = (i, j, k, always) => { S.del(i, j, k); WIN.set(i, j, k, 1); wins.push({ i, j, k, r: hash(i, j, k, 21), always }); };
  for (const [i0, k0, wall, roof] of houses) {
    const w = 5, d = 4; let base = 0;
    for (let i = i0; i < i0 + w; i++) for (let k = k0; k < k0 + d; k++) base = Math.max(base, top(i, k) + 1);
    for (let i = i0; i < i0 + w; i++) for (let k = k0; k < k0 + d; k++) {
      for (let j = top(i, k) + 1; j < base; j++) S.set(i, j, k, C.stone);
      for (let j = base; j <= base + 3; j++) S.set(i, j, k, wall);
    }
    for (let r = 0; r <= 2; r++) for (let i = i0 - 1; i <= i0 + w; i++) for (let k = k0 - 1 + r; k <= k0 + d - r; k++) {
      const tread = r === 2 || k === k0 - 1 + r || k === k0 + d - r;
      S.set(i, base + 4 + r, k, tread && hash(i, r, k, 12) < 0.7 ? C.snow : roof);
    }
    S.set(i0 + 1, base + 7, k0 + 1, C.stone2); S.set(i0 + 1, base + 8, k0 + 1, C.stone2);
    S.set(i0 + 2, base, k0 + d - 1, C.door); S.set(i0 + 2, base + 1, k0 + d - 1, C.door);
    addWin(i0 + 1, base + 2, k0 + d - 1); addWin(i0 + 3, base + 2, k0 + d - 1);
    addWin(i0 + w - 1, base + 2, k0 + 1); addWin(i0 + w - 1, base + 2, k0 + 2);
  }
  for (const [i, j] of [[28, 16], [30, 16], [28, 19], [30, 19]]) addWin(i, j, 59, true);   // powerhouse windows: always warm
  // snowy pines on the hills
  for (const [i, k] of [[2, 30], [3, 40], [8, 50], [4, 57], [6, 66], [9, 74], [3, 74], [20, 2], [31, 2], [42, 2]]) {
    const T = top(i, k); S.set(i, T + 1, k, C.trunk); S.set(i, T + 2, k, C.trunk);
    for (const [j, r] of [[T + 3, 2], [T + 4, 1], [T + 5, 1], [T + 6, 0]]) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (r === 2 && Math.abs(a) === 2 && Math.abs(b) === 2) continue;
      const edge = Math.max(Math.abs(a), Math.abs(b)) === r;
      S.set(i + a, j, k + b, edge && hash(i + a, j, k + b, 13) < 0.55 ? C.snow : pick(C.pine, C.pine2, i + a, j, k + b, 14));
    }
  }
  // water: reservoir up to the crest (j 31), river below; the gate slot stays dry
  for (let i = 0; i < NI; i++) for (let k = 0; k < 34; k++) for (let j = top(i, k) + 1; j <= 31; j++) {
    if (k >= 31 && i >= 37 && j >= 19) continue;
    if (!S.has(i, j, k)) WATER.set(i, j, k, j === 31 ? C.waterTop : pick(C.water, C.water2, i, j, k, 15));
  }
  for (let i = 32; i < NI; i++) for (let k = 60; k < NK; k++) for (let j = top(i, k) + 1; j <= 6; j++) if (!S.has(i, j, k)) WATER.set(i, j, k, j === 6 ? C.waterTop : pick(C.water, C.water2, i, j, k, 15));

  // ---------- meshes ----------
  const solidMat = lit.material({ color: '#ffffff', vertexColors: true });
  const glass = (opacity, vertexColors) => {                    // lit translucent water: blends colour, keeps the lit mask underneath
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors, transparent: true, opacity, depthWrite: false });
    return Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  };
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(...O); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  const solidOcc = (i, j, k) => S.has(i, j, k) || WIN.has(i, j, k);
  add(voxGeometry(S, { occ: solidOcc }), solidMat).name = 'valley';
  const water = add(voxGeometry(WATER, { occ: (i, j, k) => WATER.has(i, j, k) || S.has(i, j, k), shade: solidOcc, seed: 3 }), glass(0.6, true), false);
  water.name = 'water'; water.renderOrder = 1;

  // intake gate (+ lifting rod), slides up one voxel per step
  const G = new Vox();
  for (let i = 38; i < NI; i++) for (let j = 19; j <= 26; j++) for (let k = 31; k <= 33; k++) G.set(i, j, k, j % 2 ? C.gate : C.gate2);   // runs to the cut face: seen in section
  for (let j = 27; j <= 31; j++) for (let k = 32; k <= 33; k++) { G.set(40, j, k, C.steel); G.set(41, j, k, C.steel); }
  const gate = add(voxGeometry(G), lit.material({ color: '#ffffff', vertexColors: true })); gate.name = 'intake gate';

  // rotating parts on one shaft (local cells: i, b = j - 15, a = k - 51): runner (6 gold blades), shaft, spokes, ring of red magnets
  const R = new Vox();
  const sector = (ang, n) => Math.floor((((ang / (2 * Math.PI)) * n) % n + n) % n);
  ring(0, 3.2, (a, b, r, ang) => { for (let i = 38; i <= 40; i++) if (r <= 1.5) R.set(i, b, a, C.steel2); else if (sector(ang, 12) % 2 === 0) R.set(i, b, a, pick(C.gold, C.gold2, i, b, a, 16)); });
  for (let i = 38; i <= 45; i++) for (const a of [-1, 0]) for (const b of [-1, 0]) R.set(i, b, a, C.steel);
  for (const a of [-1, 0]) for (let s = 1; s <= 3; s++) { R.set(44, s, a, C.steel2); R.set(44, -1 - s, a, C.steel2); R.set(44, a, s, C.steel2); R.set(44, a, -1 - s, C.steel2); }
  ring(3.4, 4.4, (a, b, r, ang) => {
    R.set(43, b, a, C.steel);
    const f = frac(ang, 8);
    if (f > 0.1 && f < 0.9) for (let i = 44; i <= 45; i++) R.set(i, b, a, sector(ang, 8) % 2 ? C.magnet : C.magnet2);
  });
  const rotor = new THREE.Mesh(voxGeometry(R, { seed: 5 }), lit.material({ color: '#ffffff', vertexColors: true }));
  rotor.position.set(O[0], (15 - 8) * V, (51 - 40) * V); rotor.castShadow = rotor.receiveShadow = true; rotor.name = 'turbine and magnets'; scene.add(rotor);

  // moving water cubes (spill, penstock, tailrace, splashes)
  const MAX = 2600, box = new THREE.BoxGeometry(V, V, V), col = new THREE.Color(), m4 = new THREE.Matrix4();
  const flow = new THREE.InstancedMesh(box, glass(0.82, false), MAX); flow.frustumCulled = false; flow.receiveShadow = true; flow.renderOrder = 2; flow.name = 'flowing water';
  for (let n = 0; n < MAX; n++) { flow.setMatrixAt(n, m4.identity()); flow.setColorAt(n, col.setHex(C.flow)); }
  scene.add(flow);
  // windows and power pulses: unlit (hex-exact) cubes
  const flatBox = (count, scale) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(V * scale, V * scale, V * scale), lit.flatMaterial(new THREE.MeshBasicMaterial({ color: 0xffffff })), count);
    m.frustumCulled = false; for (let n = 0; n < count; n++) { m.setMatrixAt(n, m4.identity()); m.setColorAt(n, col.setHex(C.winOff)); } scene.add(m); return m; };
  const winMesh = flatBox(wins.length, 1.0); winMesh.name = 'windows';
  const at = (i, j, k) => m4.makeTranslation(O[0] + (i + 0.5) * V, O[1] + (j + 0.5) * V, O[2] + (k + 0.5) * V);
  wins.forEach((w, n) => winMesh.setMatrixAt(n, at(w.i, w.j, w.k)));
  const PULSE_GAP = 6, pulses = flatBox(Math.ceil(WIRE.length / PULSE_GAP) + 1, 1.08); pulses.name = 'power pulses';

  // dusk: low winter sun from the cut side (+x), warm sky at the horizon
  lit.setLook({ sun: { az: 70, el: 16, tint: '#ffb98a', intensity: 1.0 }, hemi: { sky: '#6f7fb0', ground: '#8a7f98' },
    sky: { zenith: '#34457e', mid: '#6d6aa3', horizon: '#f2a77c', cloud: '#f6c9a8', cloudShade: '#8a7fa8', clouds: 0.35, hills: 1, hill: '#4b5578', towers: 0 },
    haze: { color: '#c9a3a6', density: 0.006, start: 14, max: 0.35 }, grade: { gamma: 1.05 } });

  const update = (t) => {
    let n = 0;
    const put = (i, j, k, hex) => { if (n >= MAX) return; flow.setMatrixAt(n, at(i, j, k)); flow.setColorAt(n, col.setHex(hex)); n++; };
    // spill: each cell carries the water released step / speed seconds ago, so fronts and tails travel cube by cube
    const step = Math.floor(t * SPILL_SPEED);
    for (const [k, j, p, layer] of SPILL) {
      const a = spill(t - p / SPILL_SPEED); if (a <= 0.02 || (layer && a < 0.6)) continue;
      const w = Math.round(1 + 5.5 * a);
      for (let i = Math.max(0, 42 - w); i <= Math.min(NI - 1, 42 + w); i++) {
        if (S.has(i, j, k)) continue;
        const foam = (k >= 60 && j <= 9) || ((p - step + i * 3) % 5 + 5) % 5 === 0;
        put(i, j, k, foam ? C.foam : layer ? C.flowDeep : C.flow);
      }
    }
    const aB = spill(t - SPILL_END / SPILL_SPEED);
    if (aB > 0.02) { const w = Math.round(1 + 5.5 * aB);                          // splash: cube particles hop out of the impact, snapped to the grid
      for (let i = Math.max(0, 42 - w); i <= Math.min(NI - 1, 42 + w); i++) for (let q = 0; q < 2; q++) {
        const u = (t * 2.3 + hash(i, q, 0, 9)) % 1, h = hash(i, q, 1, 9);
        const k = 60 + Math.floor(u * (1 + 3 * h)), j = 7 + Math.floor(10 * u * (1 - u) * (1 + h));
        if (!S.has(i, j, k)) put(i, j, k, C.foam);
      } }
    // penstock and tailrace
    const ps = Math.floor(t * PIPE_SPEED);
    PIPE.forEach(([k, j], p) => { if (!intake(t - p / PIPE_SPEED)) return; const stripe = ((p - ps) % 4 + 4) % 4 === 0;
      for (let i = 39; i <= 41; i++) { put(i, j, k, stripe ? C.foam : C.flow); put(i, j + 1, k, C.flow); } });
    TAIL.forEach((cells, m) => { if (!intake(t - (PIPE.length + m) / PIPE_SPEED)) return; const stripe = ((m - ps) % 4 + 4) % 4 === 0;
      for (const [k, j] of cells) for (let i = 38; i <= (k >= 52 ? 47 : 41); i++) put(i, j, k, stripe && j === 6 ? C.foam : C.flow); });
    if (intake(t - (PIPE.length + TAIL.length) / PIPE_SPEED)) for (let i = 38; i <= 47; i++) {
      const u = (t * 2.7 + hash(i, 0, 3, 10)) % 1, h = hash(i, 1, 3, 10);
      const k = 60 + Math.floor(u * (1 + 2 * h)), j = 7 + Math.floor(6 * u * (1 - u) * (1 + h));
      put(i, j, k, C.foam);
    }
    flow.count = n; flow.instanceMatrix.needsUpdate = true; flow.instanceColor.needsUpdate = true;

    gate.position.y = O[1] + gateSteps(t) * V;
    rotor.rotation.x = -sample(ANG, t);
    // windows: lit below the power level; while the town is short of power ("needs more electricity") the rest flicker
    const pw = power(t), flick = Math.floor(t * 7);
    wins.forEach((w, i) => {
      const on = w.always || w.r < pw || (t > 8.4 && t < 11.4 && w.r < pw + 0.35 && hash(i, flick, 0, 22) > 0.6);
      winMesh.setColorAt(i, col.setHex(w.always ? C.winPower : on ? C.winOn : C.winOff));
    });
    winMesh.instanceColor.needsUpdate = true;
    // power pulses run along the copper line while the turbine turns
    let np = 0;
    if (turbineSpeed(t) > 0.25) { const s = Math.floor(t * 14); WIRE.forEach(([i, j, k], p) => { if (((p - s) % PULSE_GAP + PULSE_GAP) % PULSE_GAP === 0) { pulses.setMatrixAt(np, at(i, j, k)); pulses.setColorAt(np, col.setHex(C.pulse)); np++; } }); }
    pulses.count = np; pulses.instanceMatrix.needsUpdate = true; if (pulses.instanceColor) pulses.instanceColor.needsUpdate = true;
  };
  return [{ name: 'dam world', update }];
}
