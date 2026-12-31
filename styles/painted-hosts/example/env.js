// Evening kitchen counter under a window (set 'kitchen') + the giant cutaway ice cube in warm tea (set 'cut').
// Palette: ONE icy-blue family (walls, counter, ice, host) + ONE warm amber accent (the tea, the warm outer layer, the heat arrows).
import * as THREE from 'three';
import { paintWorld } from 'kit/paint.js';
import { star } from 'kit/fx.js';

const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };   // seeded hash, no Math.random

export const TOP = 0.92;                                                    // counter top height
export const GLASS = [0, TOP, -0.75];                                       // glass foot on the counter
export const TEA = TOP + 0.28;                                              // tea surface (a big glass: it must read in the wide shot)
export const CUBE_K = [0, TEA + 0.006, -0.75];                              // kitchen ice cube centre (floats, a third above the tea)
export const H0 = [0.36, 0, -0.3], H1 = [0.55, 0, -0.2];                    // host: leaning in at the glass / jumped back
export const CX = 30, CUBE_C = [CX - 0.1, 1.5, -0.6], CS = 1.0;             // cutaway set: giant cube centre and size
export const HC = [CX + 1.0, 0, 0.35];                                      // host beside the cutaway

export function buildEnv(ctx, B) {
  const { scene } = ctx;
  // soft key from camera-left-front: every camera-facing face is lit, shade falls behind and right
  const world = paintWorld({ sun: { az: 150, el: 40 }, sky: { zenith: '#1c2f78', horizon: '#9fb4ea', cloud: '#cdd8f6', cover: 0.35, cloudScale: 1.2 }, haze: { color: '#9db2e6', density: 0.004, max: 0.7 } });
  scene.add(world.sky);
  const mat = (o) => world.material({ soft: 0.45, ...o });
  const M = {
    floor: mat({ lit: '#8fb6e0', accent: '#a8cbef', shade: '#34408f', detail: 'mottle', scale: 0.8, amount: 0.3 }),
    wall: mat({ lit: '#a9d0ee', accent: '#bfdcf4', shade: '#3d4fa6', detail: 'mottle', scale: 1.2, amount: 0.25 }),
    tile: mat({ lit: '#d8efff', accent: '#e8f6ff', shade: '#5470c4', detail: 'bricks', scale: 0.12 }),
    frame: mat({ lit: '#eef8ff', shade: '#7f98dc', bevel: 0.05 }),
    top: mat({ lit: '#e9f6ff', shade: '#6d88d4', bevel: 0.04 }),
    cab: mat({ lit: '#5f8fd4', accent: '#7aa4e0', shade: '#26307a', detail: 'panels', scale: 0.45 }),
    kick: mat({ lit: '#2c3a8a', shade: '#1a1f5c' }),
    metal: world.material({ metal: { sky: '#bcd0f6', body: '#4a3a6a', deep: '#1a1f47', glint: 0.6 } }),
    roof: mat({ lit: '#4b63b8', shade: '#232a6e' }),
    win: world.material({ lit: '#d9ecff', emissive: true }),
    mug: mat({ lit: '#3f7fd8', shade: '#1f2f86' }),
    ice: mat({ lit: '#dff4ff', accent: '#f2fbff', shade: '#6f95dc', faceted: true }),
    glass: mat({ lit: '#e2f5ff', shade: '#88aee6', transparent: true, finish: 'alpha = .2;', shadows: false }),
    tea: mat({ lit: '#f2a43e', accent: '#ffc469', shade: '#a8452a', transparent: true, finish: 'alpha = .5;', shadows: false }),
    gloss: world.material({ lit: '#f4fbff', emissive: true }),
    crack: world.material({ lit: '#1c2266', emissive: true }),
    // cutaway
    amber: mat({ lit: '#eea04a', accent: '#ffbf6c', shade: '#b0502c', detail: 'mottle', scale: 1.5, amount: 0.35 }),
    bub: world.material({ lit: '#ffe2ac', emissive: true }),
    warm: mat({ lit: '#ff8a2c', shade: '#b8402e', shadows: false }),
    pale: mat({ lit: '#d4efff', shade: '#7a9be0', shadows: false }),
    core: mat({ lit: '#2f74e0', shade: '#1f3a9a', shadows: false }),
    arrow: world.material({ lit: '#ffa53a', emissive: true }),
    ring: world.material({ lit: '#eaf7ff', emissive: true }),
  };
  const add = (geo, m, pos, parent, rotY = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(...pos); o.rotation.y = rotY; parent.add(o); return o; };
  const box = (w, hh, d, m, pos, parent) => add(new THREE.BoxGeometry(w, hh, d), m, pos, parent);
  // a zigzag crack that RUNS along its points: reveal(u) shows the first u (0..1) of its length
  const crack = (pts, w, z, m, parent) => {
    const segs = pts.slice(1).map((q, i) => { const p = pts[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      o.rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]); parent.add(o); return { o, p, d: [(q[0] - p[0]) / L, (q[1] - p[1]) / L], L }; });
    const T = segs.reduce((a, s) => a + s.L, 0);
    return { reveal(u, wk = 1) { let c = 0; for (const s of segs) { const f = Math.min(1, Math.max(0, (u * T - c) / s.L)), l = s.L * f + w * wk; c += s.L;
      s.o.visible = f > 0; s.o.scale.set(l, w * wk, 1); s.o.position.set(s.p[0] + s.d[0] * (l / 2 - w * wk / 2), s.p[1] + s.d[1] * (l / 2 - w * wk / 2), z); } } };
  };

  // ================= KITCHEN =================
  const K = new THREE.Group(); K.name = 'kitchen';
  { const g = new THREE.PlaneGeometry(30, 30); g.rotateX(-Math.PI / 2); add(g, M.floor, [0, 0, 0], K); }
  // back wall with a window opening behind the glass
  const WZ = -1.15, WX = [-0.75, 0.35], WY = [TOP + 0.06, 2.25];             // low window: the glass stands against the far town, not a wall 0.4 m behind it
  box(6 + WX[0], 3.4, 0.1, M.wall, [(-6 + WX[0]) / 2, 1.7, WZ], K);
  box(6 - WX[1], 3.4, 0.1, M.wall, [(WX[1] + 6) / 2, 1.7, WZ], K);
  box(WX[1] - WX[0], WY[0], 0.1, M.wall, [(WX[0] + WX[1]) / 2, WY[0] / 2, WZ], K);
  box(WX[1] - WX[0], 3.4 - WY[1], 0.1, M.wall, [(WX[0] + WX[1]) / 2, (WY[1] + 3.4) / 2, WZ], K);
  const ww = WX[1] - WX[0], wh = WY[1] - WY[0], wcx = (WX[0] + WX[1]) / 2, wcy = (WY[0] + WY[1]) / 2;
  for (const [w, hh, x, y] of [[ww + 0.1, 0.06, wcx, WY[0]], [ww + 0.1, 0.06, wcx, WY[1]], [0.06, wh, WX[0], wcy], [0.06, wh, WX[1], wcy], [0.035, wh, wcx, wcy], [ww, 0.035, wcx, wcy]]) box(w, hh, 0.08, M.frame, [x, y, WZ + 0.02], K);
  box(ww + 0.2, 0.04, 0.16, M.frame, [wcx, WY[0] - 0.02, WZ + 0.08], K);   // sill
  box(5.6, WY[0] - TOP, 0.012, M.tile, [-0.2, (TOP + WY[0]) / 2, WZ + 0.056], K);   // tiled splashback
  // evening town through the window: far rooftops with a few lit windows
  for (let i = 0; i < 9; i++) { const x = -9 + i * 2.3 + 0.8 * h(i), hh = 3 + 5 * h(i + 20), z = -14 - 6 * h(i + 40), w = 1.6 + 1.2 * h(i + 60);
    box(w, hh, 2, M.roof, [x, hh / 2, z], K);
    for (let j = 0; j < 3; j++) if (h(i * 7 + j) > 0.4) box(0.3, 0.4, 0.02, M.win, [x - w / 3 + j * w / 3, hh * (0.45 + 0.15 * j), z + 1.02], K); }
  // counter: blue cabinets, pale top, toe kick, bar handles
  const CZ = -0.8, CW = 2.6, CXc = -0.25;
  box(CW, TOP - 0.1, 0.58, M.cab, [CXc, 0.1 + (TOP - 0.1) / 2 - 0.02, CZ], K);
  box(CW - 0.04, 0.1, 0.5, M.kick, [CXc, 0.05, CZ - 0.04], K);
  box(CW + 0.04, 0.04, 0.66, M.top, [CXc, TOP - 0.02, CZ + 0.02], K);
  for (const x of [-1.2, -0.55, 0.1, 0.75]) box(0.012, 0.02, 0.012, M.metal, [x, TOP - 0.12, CZ + 0.3], K), box(0.22, 0.016, 0.016, M.metal, [x, TOP - 0.11, CZ + 0.31], K);
  for (const x of [-0.89, -0.24, 0.42]) box(0.008, TOP - 0.2, 0.004, M.kick, [x, 0.1 + (TOP - 0.2) / 2, CZ + 0.292], K);   // door gaps
  world.shadowBox([CXc, TOP / 2, CZ], [CW, TOP, 0.66]);
  // counter props: a cutting board, a sugar jar, two mugs on a wall shelf, a spoon by the glass
  box(0.36, 0.02, 0.24, mat({ lit: '#bcd9f2', shade: '#4a5fb0' }), [-0.75, TOP + 0.01, CZ - 0.05], K);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20), M.mug, [-1.15, TOP + 0.08, CZ - 0.12], K);
  add(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 20), M.frame, [-1.15, TOP + 0.17, CZ - 0.12], K);
  box(0.9, 0.03, 0.2, M.frame, [0.9, 1.75, WZ + 0.11], K);
  for (const x of [0.65, 0.95]) { add(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 18), M.mug, [x, 1.815, WZ + 0.12], K); add(new THREE.TorusGeometry(0.025, 0.008, 6, 12), M.mug, [x + 0.05, 1.815, WZ + 0.12], K); }
  { const s = box(0.14, 0.006, 0.014, M.metal, [0.19, TOP + 0.003, -0.58], K); s.rotation.y = 0.5; }
  // the glass: thick foot, amber tea (see-through), a faint wall, rim, two glints
  const GR = 0.096, GH = 0.38;
  add(new THREE.CylinderGeometry(GR, GR, 0.028, 32), M.glass, [GLASS[0], TOP + 0.014, GLASS[2]], K);
  add(new THREE.CylinderGeometry(GR - 0.006, GR - 0.006, TEA - TOP - 0.028, 32), M.tea, [GLASS[0], (TOP + 0.028 + TEA) / 2, GLASS[2]], K);
  add(new THREE.CylinderGeometry(GR, GR, GH, 32, 1, true), M.glass, [GLASS[0], TOP + GH / 2, GLASS[2]], K);
  add(new THREE.TorusGeometry(GR, 0.004, 6, 48).rotateX(Math.PI / 2), M.frame, [GLASS[0], TOP + GH, GLASS[2]], K);
  for (const [a, w] of [[2.2, 0.006], [2.45, 0.0025]]) add(new THREE.PlaneGeometry(w, GH - 0.03), M.gloss, [GLASS[0] + (GR + 0.001) * Math.cos(a), TOP + GH / 2, GLASS[2] + (GR + 0.001) * Math.sin(a)], K, Math.PI / 2 - a);
  world.shadowSphere([GLASS[0], TOP + 0.19, GLASS[2]], 0.096);
  // the ice cube, with its zigzag crack on the face toward the camera
  const cubeK = new THREE.Group(); cubeK.position.set(...CUBE_K); cubeK.rotation.y = 0.12; K.add(cubeK);
  add(new THREE.BoxGeometry(0.112, 0.112, 0.112), M.ice, [0, 0, 0], cubeK);
  const crackK = crack([[-0.042, 0.056], [-0.013, 0.026], [-0.032, 0.003], [0.01, -0.019], [-0.006, -0.038], [0.022, -0.056]], 0.0056, 0.0566, M.crack, cubeK);
  const fxK = [star([CUBE_K[0], CUBE_K[1] + 0.03, CUBE_K[2] + 0.08], { from: B.crack, frames: 3, size: 0.2 }), star([CUBE_K[0], CUBE_K[1] + 0.015, CUBE_K[2] + 0.08], { from: B.it2, frames: 2, size: 0.09 }),
    star([GLASS[0] - 0.055, TOP + 0.32, GLASS[2] + 0.08], { from: B.glass1, frames: 2, size: 0.16 }), star([GLASS[0] - 0.055, TOP + 0.32, GLASS[2] + 0.08], { from: B.fine, frames: 3, size: 0.18 })];
  for (const s of fxK) K.add(s.object);
  // the crack runs on the snap, is undone for the "Nothing hit it" replay, then runs again on "it."; it stays for the bookend
  const kitchen = { update(t, f) { cubeK.position.y = CUBE_K[1] + 0.003 * Math.sin(f * 0.11); cubeK.rotation.z = 0.02 * Math.sin(f * 0.07);
    crackK.reveal(f < B.nothing ? sm(B.crack - 1, B.crack + 5, f) : f < B.it2 ? 0 : sm(B.it2 - 1, B.it2 + 6, f)); } };

  // ================= CUTAWAY =================
  const C = new THREE.Group(); C.name = 'cut';
  { const g = new THREE.PlaneGeometry(30, 30); g.rotateX(-Math.PI / 2); add(g, M.floor, [CX, 0, 0], C); }
  add(new THREE.PlaneGeometry(14, 8), M.amber, [CX, 4, -3], C);                 // the warm tea all round the cube
  const bubs = Array.from({ length: 26 }, (_, i) => add(new THREE.CircleGeometry(0.03 + 0.05 * h(i + 5), 16), M.bub, [CX - 3.5 + 7 * h(i + 1), 0, -2.98], C));
  const cube = new THREE.Group(); cube.position.set(...CUBE_C); C.add(cube);
  const body = add(new THREE.BoxGeometry(CS, CS, CS), M.ice, [0, 0, 0], cube);
  const face = new THREE.Group(); cube.add(face);                              // the cut face, toward the camera
  const sq = (m, z) => add(new THREE.PlaneGeometry(1, 1), m, [0, 0, z], face);
  const warmQ = sq(M.warm, 0.003), paleQ = sq(M.pale, 0.006), coreQ = sq(M.core, 0.009);
  const cr = [crack([[0, 0], [0.08, 0.1], [0.04, 0.2], [0.16, 0.32], [0.12, 0.44], [0.22, 0.56]], 0.035, 0.012, M.crack, face),
    crack([[0, 0], [-0.1, -0.08], [-0.05, -0.2], [-0.18, -0.3], [-0.12, -0.42], [-0.24, -0.56]], 0.035, 0.012, M.crack, face)];
  // heat arrows: flat amber arrows sliding in toward the cube from all four sides
  const ag = new THREE.ShapeGeometry(new THREE.Shape([[-0.13, -0.025], [0.03, -0.025], [0.03, -0.06], [0.13, 0], [0.03, 0.06], [0.03, 0.025], [-0.13, 0.025]].map(([x, y]) => new THREE.Vector2(x, y))));
  const arrows = []; for (let s = 0; s < 4; s++) for (const lane of [-0.22, 0.22]) { const a = s * Math.PI / 2, o = new THREE.Mesh(ag, M.arrow); o.rotation.z = a + Math.PI; face.add(o); arrows.push({ o, a, lane, off: h(s * 3 + lane * 10 + 9) }); }
  // sound-wave rings out of the crack
  const rings = [0, 7, 0, 7].map((d, i) => { const o = add(new THREE.RingGeometry(0.96, 1, 72), M.ring, [0, 0, 0.02], face); return { o, f0: (i < 2 ? B.splits + 1 : B.snap2) + d }; });
  const fxC = [star([CUBE_C[0], CUBE_C[1], CUBE_C[2] + CS / 2 + 0.05], { from: B.splits, frames: 3, size: 0.7 }), star([CUBE_C[0], CUBE_C[1], CUBE_C[2] + CS / 2 + 0.05], { from: B.snap2, frames: 2, size: 0.5 })];
  for (const s of fxC) C.add(s.object);
  const cut = { update(t, f) {
    const s = 1 + 0.12 * sm(B.gets, B.bigger + 12, f);                           // the warm outside grows...
    const w = 0.13 * sm(B.heats, B.part + 10, f) + 0.05 * sm(B.Heat, B.bigger2, f);   // ...the warm layer creeps in slowly
    body.scale.setScalar(s); face.position.z = CS * s / 2;
    warmQ.scale.set(CS * s, CS * s, 1); paleQ.scale.set(CS * s - 2 * w, CS * s - 2 * w, 1);
    const k = f - B.not2, shake = k >= 0 && k < 18 ? 0.035 * Math.sin(k * 1.3) * (1 - k / 18) : 0;   // "does NOT get bigger": the blue centre shakes no
    coreQ.scale.set(0.42, 0.42, 1); coreQ.position.x = shake;
    for (const c of cr) c.reveal(sm(B.splits - 1, B.splits + 6, f), 1 + 0.6 * sm(B.splits + 6, B.snap2, f));
    const ph = (Math.min(f, B.Heat) - B.warm) / 22 + Math.max(0, f - B.Heat) / 44;   // heat creeps in slower once "Heat moves slowly"
    for (const r of arrows) { const u = (ph + r.off) % 1, d = CS * s / 2 + 0.55 - 0.42 * u, on = f >= B.warm && f < B.splits && ph >= 0;
      r.o.visible = on; r.o.position.set(Math.cos(r.a) * d - Math.sin(r.a) * r.lane, Math.sin(r.a) * d + Math.cos(r.a) * r.lane, 0.02); r.o.scale.setScalar(Math.min(1, 6 * u, 6 * (1 - u))); }
    for (const r of rings) { const a = f - r.f0; r.o.visible = a >= 0 && a < 22; r.o.scale.setScalar(0.5 + 1.8 * a / 22); }
    for (const [i, b] of bubs.entries()) b.position.y = (0.25 * f / 30 * (0.6 + h(i + 30)) + 7 * h(i + 50)) % 7;
    cube.position.y = CUBE_C[1] + 0.03 * Math.sin(f * 0.08); } };

  ctx.sets.kitchen = K; ctx.sets.cut = C;
  return { world, mods: [kitchen, cut, ...fxK, ...fxC] };
}
