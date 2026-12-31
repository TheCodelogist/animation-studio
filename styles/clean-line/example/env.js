// The set: a brick canal lock seen from the side, cut away along its near edge (z = +1.2) like a comic diagram.
// The lock runs along x: low canal (x < -7), chamber (-7..7), higher canal (x > 7). Towpath level y = 0.
// Cream narrowboat with a sleeping dog on the roof; the owner winds the paddle post at the top gates, then opens them.
import * as THREE from 'three';

export const P = {
  sky: '#d4e5ec', water: '#7eb2cf', jet: '#b6d7e6', foam: '#f7f4ea', brick: '#b5563f', brickDark: '#9a4a39', coping: '#eee5cc',
  ochre: '#dbb76c', ochreDark: '#b99550', field: '#afc68e', hedge: '#87a66b', tree: '#94b474', trunk: '#8b6b4a', earth: '#c6a674',
  bank: '#a9b77e', hill: '#c3d5a8', wood: '#9a7450', cream: '#f3ebd3', green: '#93b78c', roofShade: '#7d9e76', port: '#5f8aa6',
  iron: '#6e7d6b', brass: '#d4b064', tan: '#d9a35f', ear: '#9b6a40', skin: '#f0d3b2', jumper: '#5f80a5', trousers: '#6d6052',
  arrow: '#c4553e', tile: '#b8583f', dark: '#3b2f2a',
};
export const D = -2.35, U = -0.35, FLOOR = -4;   // low water, high water (2 m apart), chamber floor
const A = Math.atan2(1.2, 0.4);                  // mitre gate leaf angle (hinge at the wall, apex 0.4 m upstream)

const cache = new Map();
const mat = (c) => { if (!cache.has(c)) cache.set(c, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); return cache.get(c); };
const mesh = (p, geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); p.add(m); return m; };
const box = (p, w, h, d, c, x, y, z) => mesh(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const bx = (p, x0, x1, y0, y1, z0, z1, c) => box(p, x1 - x0, y1 - y0, z1 - z0, c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const cyl = (p, r, h, c, x, y, z, seg = 18) => mesh(p, new THREE.CylinderGeometry(r, r, h, seg), c, x, y, z);
const ball = (p, r, c, x, y, z) => mesh(p, new THREE.SphereGeometry(r, 22, 16), c, x, y, z);
const disc = (p, r, c, x, y, z) => mesh(p, new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), c, x, y, z);
const cl = (x) => Math.min(1, Math.max(0, x));
const sm = (x) => (x = cl(x), x * x * (3 - 2 * x));
const fr = (x) => x - Math.floor(x);

function leaf(p, hx, hz, angle, yb, yt) {              // one gate leaf + balance beam on a pivot at its hinge
  const piv = new THREE.Group(); piv.position.set(hx, 0, hz); piv.rotation.y = -angle; p.add(piv);
  const L = Math.hypot(0.4, 1.2);
  bx(piv, 0, L, yb, yt, -0.09, 0.09, P.wood);
  for (const y of [yt - 0.35, (yb + yt) / 2, yb + 0.35]) bx(piv, 0.04, L - 0.04, y - 0.06, y + 0.06, -0.12, 0.12, P.wood);   // battens
  bx(piv, -3.4, 0.3, yt + 0.05, yt + 0.29, -0.12, 0.12, P.wood);
  bx(piv, -3.45, -3.1, yt + 0.04, yt + 0.3, -0.13, 0.13, P.cream);                                                       // painted beam tip
  return piv;
}

function tree(p, x, z, s) {
  cyl(p, 0.18 * s, 2.2 * s, P.trunk, x, 1.1 * s, z, 10);
  ball(p, 1.1 * s, P.tree, x, 2.6 * s, z); ball(p, 0.8 * s, P.tree, x + 0.7 * s, 2.1 * s, z + 0.3);
}

function makeBoat() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-5, -0.95); sh.lineTo(3.6, -0.95); sh.quadraticCurveTo(5.0, -0.9, 5.2, 0); sh.quadraticCurveTo(5.0, 0.9, 3.6, 0.95);
  sh.lineTo(-5, 0.95); sh.quadraticCurveTo(-5.25, 0, -5, -0.95);
  mesh(g, new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, -0.55, 0), P.cream);
  mesh(g, new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2).scale(1.012, 1, 1.04).translate(0, 0.12, 0), P.green);   // trim band
  bx(g, -3.6, 3.4, 0.2, 1.05, -0.8, 0.8, P.cream);       // cabin sits into the hull: no face flush with the deck
  bx(g, -3.6, 3.4, 0.2, 0.4, -0.84, 0.84, P.green);
  const roof = bx(g, -3.65, 3.45, 1.05, 1.13, -0.86, 0.86, P.green);
  for (const x of [-2.6, -1.2, 0.2, 1.6]) mesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20).rotateX(Math.PI / 2), P.port, x, 0.72, 0.81);
  bx(g, -3.64, -3.58, 0.42, 0.98, -0.35, 0.35, P.green);                         // cabin door
  cyl(g, 0.04, 0.5, P.brass, -5.05, 0.5, 0); bx(g, -5.05, -4.3, 0.72, 0.78, -0.03, 0.03, P.brass);   // rudder post + tiller
  bx(g, -4.6, -3.7, 0.25, 0.37, -0.6, 0.6, P.green);                              // engine cover
  cyl(g, 0.04, 0.2, P.iron, -4.2, 0.47, 0.75, 10);                               // exhaust: no smoke
  cyl(g, 0.07, 0.32, P.iron, 2.9, 1.29, -0.3); cyl(g, 0.09, 0.05, P.brass, 2.9, 1.43, -0.3);   // stove chimney
  mesh(g, new THREE.TorusGeometry(0.16, 0.04, 8, 20).rotateX(Math.PI / 2), P.ochre, 1.9, 1.17, 0.35);   // rope coil
  return { g, roof };
}

function makeDog() {
  const g = new THREE.Group();
  const body = ball(g, 0.2, P.tan, 0, 0.15, 0); body.scale.set(1.6, 0.75, 1.0);
  const spot = ball(g, 0.12, P.ear, -0.1, 0.23, 0.02); spot.scale.set(1.2, 0.5, 1.0);
  const tail = new THREE.Group(); tail.position.set(-0.3, 0.16, 0); g.add(tail);
  const tm = cyl(tail, 0.035, 0.26, P.tan, -0.1, 0.06, 0, 10); tm.rotation.z = 1.0;
  for (const z of [-0.09, 0.09]) ball(g, 0.055, P.cream, 0.36, 0.04, z);
  const head = new THREE.Group(); head.position.set(0.26, 0.2, 0); g.add(head);
  ball(head, 0.14, P.tan, 0.08, 0.02, 0);
  ball(head, 0.075, P.cream, 0.2, -0.03, 0);
  ball(head, 0.028, P.dark, 0.27, -0.01, 0);
  const ears = [-1, 1].map((s) => { const e = ball(head, 0.07, P.ear, 0.02, 0.07, 0.12 * s); e.scale.set(0.7, 1.3, 0.45); e.rotation.x = 0.5 * s; return e; });
  const closed = [-1, 1].map((s) => box(head, 0.06, 0.014, 0.014, P.dark, 0.185, 0.067, 0.088 * s));
  const open = [-1, 1].map((s) => ball(head, 0.022, P.dark, 0.185, 0.067, 0.088 * s));
  return { g, body, head, tail, ears, closed, open };
}

function makeOwner() {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const legs = [-1, 1].map((s) => { const hip = new THREE.Group(); hip.position.set(0.1 * s, 0.82, 0); g.add(hip);
    bx(hip, -0.075, 0.075, -0.8, 0, -0.085, 0.085, P.trousers); bx(hip, -0.085, 0.085, -0.82, -0.72, -0.09, 0.19, P.dark); return hip; });
  mesh(g, new THREE.CapsuleGeometry(0.22, 0.42, 6, 16), P.jumper, 0, 1.12, 0);
  const head = new THREE.Group(); head.position.set(0, 1.56, 0); g.add(head);
  ball(head, 0.17, P.skin, 0, 0, 0);
  for (const s of [-1, 1]) ball(head, 0.02, P.dark, 0.06 * s, 0.03, 0.16);
  ball(head, 0.03, P.skin, 0, -0.03, 0.17);
  mesh(head, new THREE.SphereGeometry(0.178, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), P.green, 0, 0.01, 0);
  bx(head, -0.13, 0.13, 0.06, 0.09, 0.08, 0.26, P.green);
  const arms = [-1, 1].map((s) => { const sh = new THREE.Group(); sh.position.set(0.27 * s, 1.36, 0); g.add(sh);
    mesh(sh, new THREE.CapsuleGeometry(0.06, 0.42, 4, 10).rotateX(Math.PI / 2), P.jumper, 0, 0, 0.25); ball(sh, 0.065, P.skin, 0, 0, 0.53); return sh; });
  return { g, legs, arms, head };
}

function arrowGeo() {
  const s = new THREE.Shape(); s.moveTo(0, -0.11); s.lineTo(0.62, -0.11); s.lineTo(0.62, -0.28); s.lineTo(1, 0); s.lineTo(0.62, 0.28); s.lineTo(0.62, 0.11); s.lineTo(0, 0.11); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

// T: frame marks from the shot plan { turn0, turn1, flow0, flow1, arr0, arr1, walk0, walk1, open0, open1, wake, payoff, dim0, dim1 }
export function buildLock(scene, T) {
  scene.background = new THREE.Color(P.sky);
  const root = new THREE.Group(); scene.add(root);

  // land behind the lock, background
  const tow = bx(root, -60, 60, -0.3, 0, -5, -1.5, P.ochre);
  bx(root, -90, 90, -0.3, 0, -90, -5, P.field);
  bx(root, -60, 60, 0, 0.7, -5.7, -5.3, P.hedge);
  for (const [x, z, s] of [[-12, -10, 1.2], [-5.5, -12, 1.0], [10.5, -11, 1.3], [17, -9, 1.0], [-19, -14, 1.4], [24, -15, 1.2]]) tree(root, x, z, s);
  for (const [x, z, sx, sy] of [[-30, -70, 30, 9], [15, -75, 38, 12], [55, -65, 25, 8]]) { const h = ball(root, 1, P.hill, x, 0, z); h.scale.set(sx, sy, 10); }
  const cot = new THREE.Group(); cot.position.set(2, 0, -10); root.add(cot);                    // lock keeper's cottage
  bx(cot, -2.5, 2.5, 0, 3, -2, 2, P.cream);
  const rs = new THREE.Shape(); rs.moveTo(-2.3, 0); rs.lineTo(2.3, 0); rs.lineTo(0, 1.7); rs.closePath();
  mesh(cot, new THREE.ExtrudeGeometry(rs, { depth: 5.4, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-2.7, 3, 0), P.tile);
  bx(cot, -0.4, 0.4, 0, 1.9, 2, 2.06, P.green);
  for (const x of [-1.6, 1.4]) { bx(cot, x - 0.45, x + 0.45, 1.6, 2.4, 2, 2.05, P.port); bx(cot, x - 0.5, x + 0.5, 1.52, 1.6, 2, 2.1, P.cream); }
  cyl(cot, 0.25, 1.2, P.brick, 1.5, 4.2, -0.5);
  for (const x of [-4.5, 2.4, 11]) cyl(root, 0.14, 0.45, P.iron, x, 0.22, -1.9);                // bollards

  // the lock: back wall, coping, string courses, ladder, cill, gates
  bx(root, -8, 8.5, FLOOR, 0, -1.5, -1.2, P.brick);
  bx(root, -60, -8, FLOOR, 0, -1.5, -1.2, P.bank);
  bx(root, 8.5, 60, -2.35, 0, -1.5, -1.2, P.bank);
  bx(root, -8, 8.5, 0, 0.08, -1.62, -1.12, P.coping);
  for (const y of [-1.6, -3.1]) bx(root, -8, 8.5, y - 0.05, y + 0.05, -1.22, -1.15, P.brickDark);
  for (const x of [-7.9, 8.0]) bx(root, x, x + 0.4, FLOOR, 0, -1.22, -1.14, P.coping);           // quoin stones at the chamber ends
  for (const x of [-2.9, -2.5]) bx(root, x - 0.03, x + 0.03, FLOOR, 0.3, -1.2, -1.1, P.iron);
  for (let y = FLOOR + 0.3; y < 0.1; y += 0.3) bx(root, -2.9, -2.5, y - 0.02, y + 0.02, -1.18, -1.12, P.iron);
  bx(root, 6.7, 7.0, FLOOR, -2.35, -1.19, 1.19, P.brick);                                        // inset: not coplanar with the water faces
  const cut = new THREE.Shape(); cut.moveTo(-60, FLOOR); cut.lineTo(7, FLOOR); cut.lineTo(7, -2.35); cut.lineTo(60, -2.35); cut.lineTo(60, -11); cut.lineTo(-60, -11); cut.closePath();
  mesh(root, new THREE.ShapeGeometry(cut), P.earth, 0, 0, 1.25);                                // the cut-away earth face
  for (const y of [-5.6, -7.6]) bx(root, -60, 60, y - 0.12, y + 0.12, 1.25, 1.28, P.ochreDark);  // soil layers on the cut
  for (const s of [-1, 1]) leaf(root, -7, 1.2 * s, -A * s, FLOOR, 0.45);                       // bottom gates, always shut
  const top = [-1, 1].map((s) => leaf(root, 7, 1.2 * s, -A * s, -2.35, 0.45));                 // top gates: [far, near]

  // water
  // back faces stop 1 cm short of the wall face (z -1.2): coplanar faces flicker in the line pass
  bx(root, -60, -7, FLOOR, D, -1.19, 1.2, P.water);
  bx(root, 7, 60, -2.35, U, -1.19, 1.2, P.water);
  const chamber = mesh(root, new THREE.BoxGeometry(14, 1, 2.39).translate(0, 0.5, 0.005), P.water, 0, FLOOR, 0);

  // paddle post at the top gates: crank (windlass) toward the owner, rack rises as it turns
  // upstream of the gate heel: from the downstream side-view panel the closed balance beam then falls below the owner's feet
  const post = new THREE.Group(); post.position.set(9.6, 0, -1.85); root.add(post);
  bx(post, -0.17, 0.17, 0, 0.85, -0.15, 0.15, P.iron);
  bx(post, -0.21, 0.21, 0.85, 0.97, -0.19, 0.19, P.iron);
  const rack = bx(post, 0.04, 0.12, -0.45, 0.45, -0.04, 0.04, P.iron);
  const crank = new THREE.Group(); crank.position.set(0, 0.8, -0.2); post.add(crank);
  mesh(crank, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12).rotateX(Math.PI / 2), P.iron, 0, 0, 0.06);
  bx(crank, 0, 0.32, -0.025, 0.025, -0.05, -0.01, P.brass);
  const grip = mesh(crank, new THREE.CylinderGeometry(0.03, 0.03, 0.16, 12).rotateX(Math.PI / 2), P.brass, 0.3, 0, -0.11);

  // inflow: two jets from the top gate paddles, a boil where they land, ripples coming down the higher canal
  const jetGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const s = (i / 14) * 1.4; return new THREE.Vector3(-1.2 * s, 0.1 * s - 2.6 * s * s, 0); })), 48, 0.11, 10);
  const jets = [-0.6, 0.6].map((z) => { const j = new THREE.Group(); j.position.set(7.1, -1.3, z); root.add(j); mesh(j, jetGeo, P.jet);
    const dots = [0, 1, 2, 3].map(() => ball(j, 0.05, P.foam, 0, 0, 0));
    const boil = mesh(root, new THREE.CylinderGeometry(0.35, 0.35, 0.03, 24), P.foam);
    const rip = [0, 1, 2].map(() => { const r = ball(root, 0.12, P.foam, 0, 0, 0); r.scale.set(1.4, 0.15, 0.7); return r; });
    return { j, dots, boil, rip, z }; });
  const flow = [0, 1, 2, 3].map(() => { const r = ball(root, 0.2, P.foam, 0, U, 0); r.scale.set(1.6, 0.1, 0.45); return r; });

  // the push of the higher water on the shut top gates: two arrows per leaf, flat on the water
  const ag = arrowGeo(), arrows = [];
  for (const s of [-1, 1]) for (const p of [0.35, 0.75]) {
    const dir = [0.4 / 1.265, -1.2 * s / 1.265], n = [1.2 / 1.265, 0.4 * s / 1.265];
    const tip = [7 + dir[0] * 1.265 * p + n[0] * 0.17, 1.2 * s + dir[1] * 1.265 * p + n[1] * 0.17];
    const m = mesh(root, ag, P.arrow); m.rotation.y = Math.atan2(n[1], -n[0]); arrows.push({ m, tip, n });
  }

  // "2 m" dimension line on the cut face, from the low water to the high water
  const dim = new THREE.Group(); root.add(dim);
  bx(dim, 5.97, 6.03, D, U, 1.3, 1.34, P.dark);
  bx(dim, 5.6, 6.4, D - 0.025, D + 0.025, 1.3, 1.34, P.dark);
  bx(dim, 5.6, 9.0, U - 0.025, U + 0.025, 1.3, 1.34, P.dark);
  for (const [y, r] of [[D + 0.12, Math.PI], [U - 0.12, 0]]) { const c = mesh(dim, new THREE.ConeGeometry(0.08, 0.24, 12), P.dark, 6, y, 1.32); c.rotation.z = r; }

  // boat, dog, owner
  const boat = makeBoat(); boat.g.position.set(-0.8, D, 0); root.add(boat.g);
  const dog = makeDog(); dog.g.position.set(0.3, 1.13, 0); dog.g.rotation.y = Math.PI; boat.g.add(dog.g);
  const dogShadow = disc(boat.g, 0.3, P.roofShade, 0.25, 1.134, -0.12); dogShadow.scale.set(1.5, 1, 0.8); dogShadow.userData.edgeAs = boat.roof;
  const own = makeOwner(); root.add(own.g);
  const ownShadow = disc(root, 0.38, P.ochreDark, 0, 0.012, 0); ownShadow.scale.set(1, 1, 0.65); ownShadow.userData.edgeAs = tow;

  const level = (f) => D + 2 * (1 - Math.pow(1 - cl((f - T.flow0) / (T.flow1 - T.flow0)), 1.6));
  const OWN0 = [9.6, -2.45];
  const beam = (op) => { const phi = -A + A * op; return { phi, end: [7 - 3.4 * Math.cos(phi), -1.2 + 3.4 * Math.sin(phi)], dir: [Math.sin(phi), Math.cos(phi)] }; };
  const b0 = beam(0), P0 = [b0.end[0] - 0.5 * b0.dir[0], b0.end[1] - 0.5 * b0.dir[1]];
  const v = new THREE.Vector3();
  const aim = (target) => { own.g.updateMatrixWorld(true); for (const a of own.arms) a.lookAt(target); };

  // everything is a function of the frame; over.level draws the "before" panel
  function pose(f, over = {}) {
    const t = f / 30, L = over.level ?? level(f);
    chamber.scale.y = L - FLOOR; boat.g.position.y = L;
    boat.g.position.y += 0.015 * Math.sin(t * 1.3);                                           // the boat floats

    // paddle: crank turns, rack rises, water runs while the levels differ
    const paddle = cl((f - T.turn0) / (T.turn1 - T.turn0));
    crank.rotation.z = -0.2 * (Math.min(Math.max(f, T.turn0), T.turn1) - T.turn0);
    rack.position.y = 0.55 + 0.5 * paddle;
    const q = cl((f - T.turn0) / 25) * Math.sqrt(cl((U - L) / 2)), on = q > 0.03, reach = 0.35 + 0.65 * q;
    for (const J of jets) {
      J.j.visible = J.boil.visible = on; J.j.scale.set(reach, 1, 0.5 + 0.5 * q);
      J.dots.forEach((d, i) => { const s = fr(t * 1.3 + i / 4) * 1.3; d.position.set(-1.2 * s, 0.1 * s - 2.6 * s * s + 0.08, 0); });
      const yr = L + 1.3, s = yr >= 0 ? 0 : (0.1 + Math.sqrt(0.01 - 10.4 * yr)) / 5.2, bx0 = Math.min(6.75, 7.1 - 1.2 * s * reach);
      J.boil.position.set(bx0, L + 0.015, J.z); J.boil.scale.setScalar((0.5 + 0.7 * q) * (1 + 0.12 * Math.sin(t * 9 + J.z)));
      J.rip.forEach((r, i) => { const ph = fr(t * 0.7 + i / 3); r.visible = on; r.position.set(bx0 - 0.4 - 1.2 * ph, L + 0.01, J.z + (i - 1) * 0.25); });
    }
    flow.forEach((r, i) => { r.visible = on; r.position.set(7.7 + 3 * (1 - fr(t * 0.5 + i / 4)), U, i % 2 ? 0.5 : -0.45); });

    // arrows: the push of the higher water, shrinking as the levels get close
    const k = cl((U - L) / 2), sc = 0.4 + 1.6 * k, showA = f >= T.arr0 && f < T.arr1 && !over.level;
    for (const a of arrows) { a.m.visible = showA; a.m.scale.set(sc, 1, 0.6 + 0.4 * sc); a.m.position.set(a.tip[0] + a.n[0] * sc, U + 0.02, a.tip[1] + a.n[1] * sc); }
    dim.visible = f >= T.dim0 && f < T.dim1;

    // top gates swing open
    const op = sm((f - T.open0) / (T.open1 - T.open0));
    top[0].rotation.y = -A + A * op; top[1].rotation.y = A - A * op;

    // owner: winds the crank, walks to the beam, pushes it round
    let pos = OWN0, face = 0, walk = 0;
    if (f >= T.walk0 && f < T.open0) {
      const u = sm((f - T.walk0) / (T.walk1 - T.walk0)), d = [P0[0] - OWN0[0], P0[1] - OWN0[1]];
      pos = [OWN0[0] + d[0] * u, OWN0[1] + d[1] * u]; walk = f < T.walk1 ? 1 : 0;
      const fw = Math.atan2(d[0], d[1]); face = fw + (b0.phi - fw) * sm((u - 0.6) / 0.4);
    } else if (f >= T.open0) {
      const b = beam(op); pos = [b.end[0] - 0.5 * b.dir[0], b.end[1] - 0.5 * b.dir[1]]; face = b.phi; walk = f < T.open1 ? 0.6 : 0;
    }
    own.g.position.set(pos[0], 0, pos[1]); own.g.rotation.set(f >= T.open0 && f < T.open1 ? 0.14 : 0, face, 0);
    ownShadow.position.set(pos[0] + 0.22, 0.012, pos[1] - 0.16);
    own.legs.forEach((l, i) => { l.rotation.x = walk * 0.45 * Math.sin(f * 0.45 + i * Math.PI); });
    own.head.rotation.x = f < T.walk0 ? 0.2 : 0;
    if (f < T.walk0) { root.updateMatrixWorld(true); aim(grip.getWorldPosition(v)); }
    else if (f >= T.open0) { const b = beam(op); aim(v.set(b.end[0], 0.62, b.end[1])); }
    else own.arms.forEach((a, i) => a.rotation.set(1.3 + 0.3 * Math.sin(f * 0.45 + i * Math.PI) * walk, 0, 0));

    // dog: asleep (breathing), wakes and lifts its head, then cocks it and wags
    const w = sm((f - T.wake) / 10), pay = sm((f - T.payoff) / 8);
    dog.body.scale.y = 0.75 * (1 + 0.05 * Math.sin(t * 5.4) * (1 - w));
    dog.head.rotation.set(0.3 * pay, 0, -0.3 + 0.75 * w); dog.head.position.y = 0.2 + 0.08 * w;
    dog.closed.forEach((e) => { e.visible = w < 0.5; }); dog.open.forEach((e) => { e.visible = w >= 0.5; });
    dog.ears.forEach((e, i) => { e.rotation.z = 0.5 * w; e.rotation.x = (i ? 1 : -1) * (0.5 - 0.2 * w); });
    dog.tail.rotation.y = 0.6 * Math.sin(t * 14) * pay;
    root.updateMatrixWorld(true);
  }
  return { pose, level, dogHead: dog.head, dimMid: [6, (D + U) / 2, 1.32] };
}
