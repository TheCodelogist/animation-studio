// The cast and the mechanism, all in the car frame (metres): the crash-test driver with seatbelt, the steering wheel with its
// cut-away airbag module (sensor chip, wire, canister of solid pellets, folded nylon bag, tear-open cover), the bag itself
// and the sprite effects (spark, wire pulse, burn gas, vent puffs, powder, barrier dust). Everything is posed from (t, ms).
import * as THREE from 'three';
import { box, at, rnd } from './env.js';

const TH = 25 * Math.PI / 180;
export const HUB = new THREE.Vector3(0.5, 0.83, 0);
export const WX = new THREE.Vector3(0, 0, 1), WY = new THREE.Vector3(Math.sin(TH), Math.cos(TH), 0), N = new THREE.Vector3(-Math.cos(TH), Math.sin(TH), 0);   // wheel basis, N toward the driver
const LUP = new THREE.Vector3(0, WY.y, N.y);                                // world up in wheel-local coordinates
const toWheel = (p) => { const d = p.clone().sub(HUB); return new THREE.Vector3(d.dot(WX), d.dot(WY), d.dot(N)); };
const rimPoint = (deg) => { const a = deg * Math.PI / 180; return HUB.clone().addScaledVector(WX, 0.185 * Math.cos(a)).addScaledVector(WY, 0.185 * Math.sin(a)); };
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const bell = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));

// ---------- sprites ----------
function smokeTexture(soft) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(soft, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const img = g.getImageData(0, 0, 128, 128);                                   // break the disc up a little (seeded)
  for (let i = 0; i < 128 * 128; i++) img.data[i * 4 + 3] *= 0.75 + 0.25 * rnd(i, 5);
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function spritePool(n, parent, tex, color, list, blending = THREE.NormalBlending) {
  const out = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending, fog: false }));
    s.visible = false; parent.add(s); list.push(s); out.push(s); }
  return out;
}

// ---------- limbs ----------
const Y = new THREE.Vector3(0, 1, 0), Z = (g) => g.rotateX(Math.PI / 2);   // Z: cylinder axis Y -> Z
function limb(mesh, a, b) { const d = b.clone().sub(a), L = d.length(); mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(Y, d.divideScalar(L)); mesh.scale.y = L / mesh.userData.L; }
const capsule = (r, L, m) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, L, 8, 16), m); o.userData.L = L + 2 * r; return o; };
function ik(S, Hd, l1, l2, pole) {
  const v = Hd.clone().sub(S), d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-3, v.length())), dir = v.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return S.clone().addScaledVector(dir, a).addScaledVector(p, h);
}

// ---------- belt ribbon ----------
function ribbon(segs, width, m) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array((segs + 1) * 6), uv = new Float32Array((segs + 1) * 4), idx = [];
  for (let i = 0; i <= segs; i++) { uv.set([0, i / segs, 1, i / segs], i * 4); if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  const tan = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3();
  mesh.userData.set = (pts, ref) => { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    for (let i = 0; i <= segs; i++) { const u = i / segs; c.getPoint(u, p); c.getTangent(u, tan); side.crossVectors(tan, ref).normalize().multiplyScalar(width / 2);
      pos.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], i * 6); }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
  return mesh;
}

// ---------- the driver ----------
export function buildDriver(car, M) {
  const root = new THREE.Group(); root.name = 'driver'; car.add(root);
  const torso = new THREE.Group(); root.add(torso);
  const abdomen = capsule(0.11, 0.2, M.suit); abdomen.position.set(0, 0.1, 0); abdomen.scale.z = 1.35; torso.add(abdomen);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), M.suit); chest.position.set(0, 0.34, 0); chest.scale.set(0.125, 0.19, 0.18); torso.add(chest);
  const capGeo = Z(new THREE.CylinderGeometry(0.036, 0.04, 0.012, 32)), boltGeo = Z(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 6));   // metal joint cap + hex bolt, axis Z
  for (const z of [-1, 1]) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), M.rubber); j.position.set(-0.01, 0.47, 0.19 * z); torso.add(j);
    const cap = new THREE.Mesh(capGeo, M.joint); cap.position.set(-0.01, 0.47, 0.235 * z); torso.add(cap);
    const bolt = new THREE.Mesh(boltGeo, M.darkMetal); bolt.position.set(-0.01, 0.47, 0.243 * z); torso.add(bolt);
    const tg = new THREE.Mesh(new THREE.CircleGeometry(0.03, 32), M.target); tg.position.set(0.0, 0.33, 0.181 * z); if (z < 0) tg.rotation.y = Math.PI; torso.add(tg); }
  const head = new THREE.Group(); head.position.set(0, 0.53, 0); torso.add(head);
  // segmented neck: rubber discs between machined rings, a steel bracket on top
  for (let i = 0; i < 9; i++) { const y = 0.004 + i * 0.0105, ring = i % 2 === 1;
    const d = new THREE.Mesh(new THREE.CylinderGeometry(ring ? 0.042 : 0.036, ring ? 0.042 : 0.038, ring ? 0.005 : 0.011, 28), ring ? M.joint : M.rubber);
    d.position.set(y * 0.11, y, 0); d.rotation.z = -0.11; head.add(d); }
  head.add(at(box(0.06, 0.012, 0.07, M.darkMetal, 0.004), 0.012, 0.1, 0));
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), M.dummy); skull.position.set(0.02, 0.18, 0); skull.scale.set(0.1, 0.12, 0.08); head.add(skull);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), M.dummy); jaw.position.set(0.055, 0.1, 0); jaw.scale.set(0.06, 0.05, 0.06); head.add(jaw);
  head.add(at(box(0.03, 0.05, 0.025, M.dummy, 0.01), 0.115, 0.17, 0));
  for (const z of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.028, 32), M.target); d.position.set(0.02, 0.19, 0.0805 * z); if (z < 0) d.rotation.y = Math.PI; head.add(d); }
  const pelvis = box(0.26, 0.16, 0.36, M.suit, 0.06); root.add(pelvis);
  const legs = [], arms = [];
  for (const z of [-1, 1]) {
    legs.push({ z, thigh: capsule(0.07, 0.36, M.suit), shin: capsule(0.055, 0.36, M.suit), knee: new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), M.rubber), foot: box(0.24, 0.08, 0.1, M.dummy, 0.03) });
    arms.push({ z, upper: capsule(0.045, 0.24, M.suit), fore: capsule(0.038, 0.24, M.suit), elbow: new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), M.rubber), hinge: new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 28), M.joint), hand: box(0.1, 0.05, 0.09, M.dummy, 0.022), grip: rimPoint(z > 0 ? -40 : 150) });   // right hand low on the rim: the hub close-ups see past the forearm
  }
  for (const l of legs) root.add(l.thigh, l.shin, l.knee, l.foot);
  for (const a of arms) root.add(a.upper, a.fore, a.elbow, a.hinge, a.hand);
  const belt = ribbon(48, 0.048, M.belt), lap = ribbon(32, 0.048, M.belt); root.add(belt, lap);
  const buckle = box(0.05, 0.03, 0.07, M.joint, 0.008); root.add(buckle);
  const dring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 10, 24), M.joint); dring.position.set(-0.6, 1.22, -0.64); root.add(dring);

  const tl = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(torso.matrix);
  const hl = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(head.matrix).applyMatrix4(torso.matrix);
  // ms -> forward travel of the chest (m): accelerating until the bag (40 ms), then stopped by it over ~25 ms
  const travel = (ms) => ms <= 0 ? 0 : ms <= 40 ? 0.16 * Math.pow(ms / 40, 1.3) : 0.16 + 0.08 * (1 - Math.exp(-(ms - 40) / 10));
  return {
    root,
    update(ms) {
      const xd = travel(ms), s = 0.2 * xd, dphi = 0.8 * xd / 0.36, lag = 0.8 * travel(ms - 5) / 0.36;
      torso.position.set(s, 0.53, 0); torso.rotation.z = 0.2 - dphi; head.rotation.z = -0.55 * lag + 0.2 * smooth((ms - 42) / 20) * lag;
      torso.updateMatrix(); head.updateMatrix();
      pelvis.position.set(s, 0.45, 0);
      for (const l of legs) { const hip = new THREE.Vector3(s + 0.02, 0.45, 0.1 * l.z), knee = new THREE.Vector3(0.44 + 0.6 * s, 0.54, 0.12 * l.z), ank = new THREE.Vector3(0.68, 0.13, 0.13 * l.z);
        limb(l.thigh, hip, knee); limb(l.shin, knee, ank); l.knee.position.copy(knee); l.foot.position.set(0.74, 0.08, 0.13 * l.z); l.foot.rotation.z = 0.35; }
      for (const a of arms) { const S = tl(-0.01, 0.47, 0.19 * a.z), E = ik(S, a.grip, 0.33, 0.35, new THREE.Vector3(-0.1, -1, 0.5 * a.z));
        limb(a.upper, S, E); limb(a.fore, E, a.grip); a.elbow.position.copy(E);
        const ax = S.clone().sub(E).cross(a.grip.clone().sub(E)); if (ax.lengthSq() > 1e-8) a.hinge.quaternion.setFromUnitVectors(Y, ax.normalize()); a.hinge.position.copy(E);   // elbow hinge pin across the joint
        a.hand.position.copy(a.grip).addScaledVector(N, 0.012); a.hand.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), a.grip.clone().sub(E).normalize()); }
      const fwd = new THREE.Vector3(Math.cos(torso.rotation.z), Math.sin(torso.rotation.z), 0), bk = new THREE.Vector3(s + 0.03, 0.47, 0.2);
      belt.userData.set([dring.position.clone(), tl(-0.04, 0.545, -0.12), tl(0.12, 0.4, -0.06), tl(0.128, 0.28, 0.04), tl(0.125, 0.13, 0.12), bk], fwd);
      lap.userData.set([bk, new THREE.Vector3(s + 0.14, 0.45, 0.1), new THREE.Vector3(s + 0.15, 0.45, -0.05), new THREE.Vector3(s + 0.08, 0.42, -0.18), new THREE.Vector3(-0.08, 0.32, -0.27)], new THREE.Vector3(1, 0.4, 0));
      buckle.position.copy(bk);
      // contact volumes for the bag (car frame)
      return { chest: tl(-0.02, 0.33, 0), head: hl(0.02, 0.18, 0) };
    },
  };
}

// ---------- the bag ----------
function bagParams(b, kv, bulge) {
  return { rl: (0.03 + 0.23 * Math.pow(b, 0.8)) * (1 - 0.12 * kv) * bulge, rd: (0.015 + 0.115 * b) * (1 - 0.28 * kv), coff: 0.03 + 0.11 * b, amp: 0.05 * (1 - b) ** 2 + 0.012 + 0.03 * kv };   // a full bag still shows seams and folds
}
function bagPoint(o, a, b, c, w, P) {
  const k = 1 + P.amp * w; o.set(P.rl * a * k, P.rl * b * 0.94 * k, Math.max(0.03, P.coff + P.rd * c * k)); return o;
}

// ---------- the wheel with its airbag module ----------
export function buildWheel(car, M, fxList) {
  const wheel = new THREE.Group(); wheel.name = 'wheel'; car.add(wheel);
  wheel.position.copy(HUB); wheel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(WX, WY, N));
  const D = Math.PI / 180, cut = (deg0, len) => [deg0 * D, len * D];            // wedge cut faces local +x (theta 35..145 left open)
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 20, 120), M.leather));
  for (const deg of [0, 180, 270]) { const s = box(0.13, 0.034, 0.018, M.darkMetal, 0.008), a = deg * D; s.position.set(0.128 * Math.cos(a), 0.128 * Math.sin(a), -0.012); s.rotation.z = a; wheel.add(s); }
  const col = new THREE.Mesh(Z(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 32)), M.dash); col.position.z = -0.21; wheel.add(col);
  // module: back plate, cut side wall, canister (cut) with pellets, igniter, burn glow, sensor board + wire, folded bag, two cover flaps
  const back = new THREE.Mesh(Z(new THREE.CylinderGeometry(0.076, 0.076, 0.006, 48)), M.darkMetal); back.position.z = -0.062; wheel.add(back);
  const wall = new THREE.Mesh(Z(new THREE.CylinderGeometry(0.076, 0.076, 0.082, 48, 1, true, ...cut(145, 250))), M.darkMetal.clone()); wall.material.side = THREE.DoubleSide; wall.position.z = -0.021; wheel.add(wall);
  const can = new THREE.Mesh(Z(new THREE.CylinderGeometry(0.042, 0.042, 0.028, 48, 1, false, ...cut(145, 250))), M.steel.clone()); can.material.side = THREE.DoubleSide; can.position.z = -0.042; wheel.add(can);
  const glow = new THREE.Mesh(Z(new THREE.CylinderGeometry(0.038, 0.038, 0.002, 40)), M.burn); glow.position.z = -0.054; wheel.add(glow);
  const ign = new THREE.Mesh(Z(new THREE.CylinderGeometry(0.006, 0.006, 0.014, 16)), M.brass); ign.position.z = -0.044; wheel.add(ign);
  const pellets = new THREE.InstancedMesh(Z(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0045, 16)), M.pellet, 44), pel = [];
  for (let i = 0; i < 44; i++) { const ring = i < 16 ? 0.018 : 0.031, n = i < 16 ? 16 : 28, j = i < 16 ? i : i - 16, a = (j / n) * Math.PI * 2 + (i < 16 ? 0.2 : 0);
    pel.push(new THREE.Vector3(ring * Math.cos(a), ring * Math.sin(a), i % 2 ? -0.047 : -0.039)); }
  wheel.add(pellets);
  const board = box(0.03, 0.022, 0.0016, M.pcb, 0.0006); board.position.set(0.058, -0.03, -0.03); board.rotation.y = Math.PI / 2; wheel.add(board);
  const chip = box(0.009, 0.009, 0.002, M.chip); chip.position.set(0.0598, -0.03, -0.03); chip.rotation.y = Math.PI / 2; wheel.add(chip);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const p = box(0.0012, 0.0008, 0.0025, M.gold); p.position.set(0.0595, -0.0335 + i * 0.0023, -0.03 + s * 0.0055); wheel.add(p); }
  const wireCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.058, -0.03, -0.03), new THREE.Vector3(0.052, -0.022, -0.05), new THREE.Vector3(0.022, -0.008, -0.058), new THREE.Vector3(0.004, 0, -0.05)]);
  wheel.add(new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 48, 0.0012, 8), M.wire));
  const pleats = new THREE.Group(); wheel.add(pleats);
  for (let i = 0; i < 5; i++) { const g = Z(new THREE.CylinderGeometry(0.068, 0.068, 0.006, 64, 1)), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), a = Math.atan2(y, x), r = Math.hypot(x, y), f = 1 + 0.06 * Math.sin(a * 9 + i * 1.7);
      p.setXY(k, x * f, y * f); p.setZ(k, p.getZ(k) + 0.0015 * Math.sin(a * 5 + i) * r / 0.068); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, M.nylon); m.position.z = -0.022 + i * 0.008; m.rotation.z = i * 0.7; pleats.add(m); }
  // hub cover (closed, no cutaway): two fixed side pieces + two flaps; the 1.5 mm gaps between them are the H-shaped tear seam.
  // The flaps hinge on their outer edges and swing toward the driver when the bag pushes out.
  for (const s of [-1, 1]) wheel.add(at(box(0.029, 0.14, 0.016, M.cover, 0.006), 0.0705 * s, 0, 0.028));
  const flaps = [1, -1].map((s) => { const piv = new THREE.Group(); piv.position.set(0, 0.07 * s, 0.028); wheel.add(piv);
    piv.add(at(box(0.109, 0.0693, 0.016, M.cover, 0.004), 0, -0.0355 * s, 0)); return { piv, s }; });
  // logo on the upper flap: a generic brushed-steel ring with a bar (no real brand)
  const logo = new THREE.Group(); logo.position.set(0, -0.032, 0.0085); flaps[0].piv.add(logo);
  logo.add(new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0019, 12, 48), M.joint), at(box(0.02, 0.0035, 0.002, M.joint, 0.001), 0, 0, 0));
  const lamp = new THREE.PointLight('#ff9a4a', 0, 0, 2); lamp.position.set(0.02, 0, -0.03); wheel.add(lamp);

  // the bag
  const geo = new THREE.SphereGeometry(1, 72, 52), base = Float32Array.from(geo.attributes.position.array), n = geo.attributes.position.count, wr = new Float32Array(n);
  const wrinkle = (a, b, c) => 0.55 * Math.sin(a * 17 + b * 5 + c * 3) + 0.35 * Math.sin(b * 23 - c * 11 + a * 3) + 0.25 * Math.sin(c * 29 + a * 13);
  for (let i = 0; i < n; i++) wr[i] = wrinkle(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
  const bag = new THREE.Mesh(geo, M.nylon); bag.frustumCulled = false; bag.visible = false; bag.name = 'airbag'; wheel.add(bag);
  const vents = [1, -1].map((s) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0022, 10, 28), M.belt); r.visible = false; wheel.add(r); return { s, ring: r, dir: new THREE.Vector3(0.82 * s, 0.25, -0.3).normalize() }; });

  // effects (wheel-local)
  const smoke = smokeTexture(0.35), hot = smokeTexture(0.15);
  const sparks = spritePool(14, wheel, hot, new THREE.Color(4, 2.6, 1.3), fxList, THREE.AdditiveBlending);
  const chipGlow = spritePool(1, wheel, hot, new THREE.Color(3, 1.6, 0.8), fxList, THREE.AdditiveBlending)[0];
  const pulse = spritePool(2, wheel, hot, new THREE.Color(3.5, 2.4, 1.2), fxList, THREE.AdditiveBlending);
  const gas = spritePool(30, wheel, smoke, new THREE.Color(1.5, 1.05, 0.75), fxList);
  const puffs = spritePool(64, wheel, smoke, new THREE.Color(0.85, 0.84, 0.82), fxList);
  const powder = spritePool(60, wheel, hot, new THREE.Color(1.1, 1.08, 1.02), fxList);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Zv = new THREE.Vector3(0, 0, 1);

  return {
    wheel, bag,
    update(t, ms, contact) {
      // 1. sensor: spark at the chip, a pulse runs down the wire to the igniter
      const fl = bell(t, 9.6, 0.25) + 0.6 * bell(t, 10.0, 0.2);
      chipGlow.visible = fl > 0.01 || (t > 9.4 && t < 17); chipGlow.position.set(0.064, -0.03, -0.03); chipGlow.scale.setScalar(0.006 + 0.03 * fl); chipGlow.material.opacity = Math.min(1, 0.25 + fl);
      sparks.forEach((s, i) => { const t0 = 9.45 + 0.05 * i, age = t - t0; s.visible = age > 0 && age < 0.6; if (!s.visible) return;
        const d = new THREE.Vector3(0.6 + rnd(i, 1), rnd(i, 2) * 1.6 - 0.8, rnd(i, 3) * 1.6 - 0.8).normalize();
        s.position.set(0.062, -0.03, -0.03).addScaledVector(d, 0.04 * age).addScaledVector(LUP, -0.05 * age * age); s.scale.setScalar(0.003 * (1 - age / 0.6) + 0.001); s.material.opacity = 1 - age / 0.6; });
      const u = clamp01((t - 10.68) / 0.72); pulse.forEach((p, i) => { const uu = clamp01(u - i * 0.06); p.visible = t > 10.6 && t < 11.55; wireCurve.getPoint(uu, p.position); p.scale.setScalar(i ? 0.005 : 0.008); p.material.opacity = i ? 0.5 : 1; });
      // 2. burn: igniter flash, amber glow in the canister (and on everything near it)
      const flick = 1 + 0.12 * Math.sin(t * 37) + 0.08 * Math.sin(t * 61 + 1);
      const burn = smooth((t - 11.4) / 1.0) * (1 - smooth((t - 16.6) / 1.6)) * flick + 0.5 * bell(t, 11.5, 0.12);
      M.burn.emissiveIntensity = 1.6 * burn; lamp.intensity = 0.03 * burn;   // a lamp 3 cm from the cloth: small values already blow out   // a lamp 3 cm from the cloth: small values already blow out
      // 3. heat: pellets glow, then turn to gas (shrink away while gas wells up out of the canister)
      M.pellet.emissiveIntensity = 3.5 * smooth((t - 13.5) / 1.0);
      const ps = 1 - smooth((t - 14.9) / 0.9);
      pel.forEach((p, i) => { const k = Math.max(0.001, ps * (1 - 0.3 * rnd(i, 9) * smooth((t - 14.9) / 0.5))); m4.compose(p, q0, sc.set(k, k, k)); pellets.setMatrixAt(i, m4); });
      pellets.instanceMatrix.needsUpdate = true; pellets.visible = ps > 0.002;
      gas.forEach((s, i) => { const t0 = 14.85 + i * 0.06, age = t - t0, life = 1.4; s.visible = age > 0 && age < life; if (!s.visible) return;
        const a = rnd(i, 4) * Math.PI * 2, r = 0.01 + 0.05 * age; s.position.set(r * Math.cos(a), r * Math.sin(a), -0.04 + 0.05 * age);
        s.scale.setScalar(0.012 + 0.04 * age); s.material.opacity = 0.45 * Math.sin(Math.PI * age / life); });
      // 4. the bag tears the cover open and fills (by ~30 ms), then vents and softens after the driver meets it (~40 ms)
      const open = smooth((ms - 23.3) / 1.5), b = 1 - Math.pow(1 - clamp01((ms - 23.5) / 6.5), 2.2), kv = smooth((ms - 41) / 21);
      for (const f of flaps) f.piv.rotation.x = -1.9 * open * f.s;
      pleats.visible = b < 0.12; bag.visible = b > 0.001;
      const ch = toWheel(contact.chest), hd = toWheel(contact.head);
      const pen = Math.max(0, 0.27 - (ch.z - 0.15)), P = bagParams(b, kv, 1 + 0.6 * pen);
      if (bag.visible) {
        const pos = geo.attributes.position.array;
        for (let i = 0; i < n; i++) { bagPoint(v, base[i * 3], base[i * 3 + 1], base[i * 3 + 2], wr[i], P);
          for (const [c, r] of [[ch, 0.15], [hd, 0.11]]) { const dx = v.x - c.x, dy = v.y - c.y, dz = v.z - c.z, L = Math.hypot(dx, dy, dz); if (L < r && L > 1e-6) v.set(c.x + dx * r / L, c.y + dy * r / L, c.z + dz * r / L); }
          pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      }
      for (const vt of vents) { vt.ring.visible = b > 0.9; bagPoint(vt.ring.position, vt.dir.x, vt.dir.y, vt.dir.z, wrinkle(vt.dir.x, vt.dir.y, vt.dir.z), P);   // same wrinkle as the cloth: the ring sits on it
        vt.n = new THREE.Vector3(vt.ring.position.x / P.rl ** 2, vt.ring.position.y / P.rl ** 2, (vt.ring.position.z - P.coff) / P.rd ** 2).normalize();
        vt.ring.quaternion.setFromUnitVectors(Zv, vt.n); vt.ring.position.addScaledVector(vt.n, 0.001); }
      // 5. vents: gas puffs out of both holes while the driver presses in
      const env = smooth((t - 24.3) / 0.8) * (1 - smooth((t - 29.5) / 1.5));
      puffs.forEach((s, i) => { const vt = vents[i % 2], t0 = 24.2 + (i >> 1) * 0.19 + 0.08 * rnd(i, 6), age = t - t0, life = 1.9;
        s.visible = age > 0 && age < life && env > 0.01; if (!s.visible) return;
        const j = new THREE.Vector3(rnd(i, 7) - 0.5, rnd(i, 8) - 0.5, rnd(i, 9) - 0.5).multiplyScalar(0.8);
        s.position.copy(vt.ring.position).addScaledVector(vt.n.clone().add(j).normalize(), 0.2 * (1 - Math.exp(-age * 1.8))).addScaledVector(LUP, 0.03 * age);
        s.scale.setScalar(0.025 + 0.09 * age); s.material.opacity = 0.34 * env * Math.min(1, age * 6) * Math.pow(1 - age / life, 1.5); });
      // 6. powder from the burnt pellets drifts in the air around the bag
      powder.forEach((s, i) => { const t0 = 24.5 + 4 * rnd(i, 10); s.visible = t > t0; if (!s.visible) return; const age = t - t0;
        const vt = vents[i % 2], drift = new THREE.Vector3(0.12 * (rnd(i, 11) - 0.5) + 0.015 * Math.sin(age * 0.9 + i), 0.12 * (rnd(i, 12) - 0.5), 0.12 * (rnd(i, 13) - 0.2));
        s.position.copy(vt.ring.position).addScaledVector(vt.n, 0.03 + 0.08 * rnd(i, 14)).add(drift.multiplyScalar(Math.min(1, age * 0.6) + 0.4)).addScaledVector(LUP, -0.012 * age);
        s.scale.setScalar(0.0025 + 0.003 * rnd(i, 15)); s.material.opacity = 0.7 * Math.min(1, age * 1.5); });
    },
  };
}

// barrier dust at the moment of impact (world = exterior group frame)
export function buildImpactDust(ext, fxList) {
  const tex = smokeTexture(0.4), dust = spritePool(26, ext, tex, new THREE.Color(0.55, 0.5, 0.45), fxList);
  return (t) => dust.forEach((s, i) => { const age = t - 5.13 - 0.03 * i, life = 3.2; s.visible = age > 0 && age < life; if (!s.visible) return;
    const z = (rnd(i, 21) - 0.5) * 1.8, y = 0.55 + 0.4 * rnd(i, 22);
    s.position.set(2.68 - 0.5 * (1 - Math.exp(-age * 1.2)) * (0.4 + rnd(i, 23)), y + 0.15 * age, z * (1 + 0.3 * age));
    s.scale.setScalar(0.15 + 0.35 * age); s.material.opacity = 0.4 * Math.min(1, age * 5) * Math.pow(1 - age / life, 1.3); });
}
