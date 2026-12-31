// How a beehive keeps itself cool - painted indie.
//   yard  "These bees just found your dog's water bowl."   low at the bowl: bees land on the rim, the dog sleeps beside it
//         "It is for their hive."                           one bee fills up, lifts off and flies into the hive; the camera follows
//   comb  "The young bees inside ... 34 to 36 degrees"      push in to the golden comb and larvae; thermometer band 34-36 °C
//   test  "In one test ... heated ... no water."            a dry hive under a hot lamp, TEST tag, NO WATER dish
//         "Those hives reached about 44 degrees Celsius."   the hive glows red-hot, the thermometer climbs 35 -> 44
//   comb  "So bees with water spread it on the comb."       a forager hands its drop over; a hive bee spreads a wet layer
//         "The water evaporates, and that cools the nest."  the layer thins, cool wisps rise, fanners buzz; 35 °C holds
//   yard  "On very hot days ... nearly a gallon a day."     wide: a stream of bees between bowl and hive; a gallon jug pops up
//         "Some of it comes from your dog's bowl."          bookend low at the bowl: the dog wakes and drinks
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { ss, lerp, lerp3, clamp, back, keyed, angLerp, tickLook, buildYard, buildComb, buildTest, YARD } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 1.0 });
const F = caps.frames, W = (w, n = 0) => wordFrame(caps, w, n);
const IT = W('it'), THE = W('the'), N34 = W('34'), IN = W('in'), HEATED = W('heated'), NO = W('no'), REACHED = W('reached'), N44 = W('44');
const SO = W('so'), WATER3 = W('the', 2), EVAP = W('evaporates'), COOLS = W('cools'), ON = W('on', 1), GALLON = W('gallon'), SOME = W('some', 1), BOWL2 = W('bowl', 1);

// ---------- yard choreography ----------
const LIFT = IT + 2, FLY0 = IT + 12, ARR = THE - 7, INH = THE + 5;            // the hero bee: lift off, fly, reach the entrance, go in
const [HX, , HZ] = YARD.hive, Eo = [HX, 0.43, HZ + 0.55], Ein = [HX, 0.39, HZ + 0.1];
const SLOT = (a) => [0.425 * Math.cos(a), 0.22, 0.425 * Math.sin(a)];
const RIM = [{ a: 0.55, L: -60 }, { a: 1.0, L: 12 }, { a: 1.55, L: 30 }, { a: 2.1, L: 48 }, { a: 2.65, L: 66 }, { a: 3.85, L: -60 }];   // index 2 = hero
function rimPose(r, f) {
  const slot = SLOT(r.a), o = [Math.cos(r.a), Math.sin(r.a)], start = [slot[0] + o[0] * 0.55 - o[1] * 0.2, slot[1] + 0.5, slot[2] + o[1] * 0.55 + o[0] * 0.2];
  const u = clamp((f - r.L) / 26), e = 1 - (1 - u) ** 3, ey = back(u, 0.8), sip = Math.max(0, Math.sin(f * 0.22 + r.a * 5));
  const p = [lerp(start[0], slot[0], e), lerp(start[1], slot[1], ey) + 0.03 * Math.sin(f * 0.45 + r.a * 3) * (1 - u), lerp(start[2], slot[2], e)];
  return { p, yaw: Math.atan2(-o[0], -o[1]), pitch: lerp(0.1, -0.3 - 0.15 * sip, ss(r.L + 20, r.L + 30, f)), flap: 1 - ss(r.L + 18, r.L + 28, f), f, d: 0.8 * ss(r.L + 30, r.L + 100, f) };
}
const P0 = [-0.15, 0.5, 0.15], P1 = [-0.9, 1.0, -0.6], P2 = [-2.2, 0.75, -2.0];
const bez = (u) => [0, 1, 2].map((k) => (1 - u) ** 3 * P0[k] + 3 * (1 - u) ** 2 * u * P1[k] + 3 * (1 - u) * u * u * P2[k] + u ** 3 * Eo[k]);
function heroPos(f) {
  if (f < LIFT) { const p = rimPose(RIM[2], f).p; p[1] -= 0.012 * ss(IT - 6, IT, f); return p; }        // crouch: anticipation
  if (f < FLY0) return lerp3(SLOT(RIM[2].a), P0, ss(LIFT, FLY0, f));
  if (f < ARR) { const p = bez((f - FLY0) / (ARR - FLY0)); p[1] += 0.02 * Math.sin(f * 0.5) * ss(FLY0, FLY0 + 8, f) * (1 - ss(ARR - 8, ARR, f)); return p; }
  return lerp3(Eo, Ein, ss(ARR, INH, f));
}
function heroPose(f) {
  const r = RIM[2];
  if (f >= ON) return rimPose(r, f);
  if (f >= INH + 2) return { p: [0, 0, 0], vis: false };
  const base = rimPose(r, f), a = heroPos(f - 1), b = heroPos(f + 1), v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], sp = Math.hypot(v[0], v[2]), k = ss(LIFT - 4, LIFT + 6, f);
  return { p: heroPos(f), yaw: angLerp(base.yaw, sp > 1e-4 ? Math.atan2(v[0], v[2]) : base.yaw, k), pitch: lerp(base.pitch, clamp(Math.atan2(v[1], sp) * 0.6, -0.5, 0.5), k),
    flap: Math.max(base.flap, ss(IT - 2, LIFT, f)), f, d: Math.max(base.d, ss(IT - 24, IT, f)) };
}
// the stream: out along a low arc to a hover point over the bowl, home along a high arc with a drop
function streamPos(s, i) {
  const Q = [0.24 * Math.cos(i * 2.4), 0.3, 0.24 * Math.sin(i * 2.4)];
  if (s < 0.04) return lerp3(Ein, Eo, s / 0.04);
  if (s > 0.96) return lerp3(Eo, Ein, (s - 0.96) / 0.04);
  const out = s < 0.5, u = out ? (s - 0.04) / 0.46 : (s - 0.5) / 0.46, A = out ? Eo : Q, B = out ? Q : Eo, k = Math.sin(Math.PI * u);
  const dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz), side = 0.35;
  return [lerp(A[0], B[0], u) - dz / L * side * k, lerp(A[1], B[1], u) + (out ? 0.45 : 0.85) * k, lerp(A[2], B[2], u) + dx / L * side * k];
}
const DOGK = [[0, -0.22, 0.3, 0.25], [SOME + 5, -0.22, 0.3, 0.25], [SOME + 13, -0.2, 0.285, 0.33], [SOME + 35, -0.3, 0.42, -0.12], [SOME + 50, -0.35, 0.4, 0.05], [SOME + 65, -0.55, 0.37, 0.5]];
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

function yardAt(Y, f, t, camera) {
  Y.shafts.forEach((s, i) => { s.material.uniforms.op.value = s.base * (0.75 + 0.25 * Math.sin(t * 0.7 + i * 1.7)); });
  for (const o of Y.sway) { o.rotation.z = 0.07 * Math.sin(t * 1.4 + o.position.x * 0.8 + o.position.z * 0.5); o.rotation.x = 0.05 * Math.sin(t * 1.1 + o.position.z * 0.9); }
  Y.shimmer.material.uniforms.op.value = 0.18 * ss(ON, ON + 20, f) * (1 - ss(SOME, SOME + 10, f)); Y.shimmer.visible = Y.shimmer.material.uniforms.op.value > 0.003;
  // the dog: asleep (breathing, an ear twitch), then wakes, lifts its head and drinks
  const D = Y.dog, [nx, ny, th0] = keyed(DOGK, f), sleep = 1 - ss(SOME, SOME + 10, f), lap = ss(SOME + 62, SOME + 68, f);
  const th = th0 + 0.015 * Math.sin(f * 0.12) * sleep + 0.06 * lap * Math.sin(f * 0.9), thp = keyed(DOGK, f - 5)[2];
  const twitch = Math.exp(-(((f - 44) / 3) ** 2)) + Math.exp(-(((f - 74) / 3) ** 2));
  D.neck.position.set(nx, ny, 0); D.neck.rotation.z = th;
  D.ears.forEach((e) => { e.rotation.set(-0.3 * e.sz + (e.sz > 0 ? 0.25 * twitch : 0), 0, clamp((th - thp) * 2.2, -0.5, 0.5)); });   // follow-through
  const open = f >= SOME + 25; D.eyesC.forEach((e) => { e.visible = !open; }); D.eyesO.forEach((e) => { e.visible = open; });
  D.tongue.visible = lap > 0.5; D.tongue.scale.set(1 + 0.3 * Math.sin(f * 0.9), 1, 1);
  D.tail.rotation.y = 0.05 * Math.sin(f * 0.05) + 0.35 * Math.sin(f * 0.5) * ss(SOME + 25, SOME + 35, f);
  D.body.scale.y = 1 + 0.025 * Math.sin(f * 0.12);
  // water: a glowing pulse and ripples (from the lapping tongue at the end)
  const B = Y.bowl; B.water.material.uniforms.tint.value.setScalar(1 + 0.06 * Math.sin(t * 2.2));
  let cx = 0.05, cz = 0.08;
  if (lap > 0.5) { D.nose.getWorldPosition(_v); const r = Math.hypot(_v.x, _v.z), k = r > 0.28 ? 0.28 / r : 1; cx = _v.x * k; cz = _v.z * k; }
  B.ripples.forEach((r, k) => { const per = lap > 0.5 ? 18 : 44, age = ((((f + k * per / 3) % per) + per) % per) / per;
    r.position.set(cx, 0.124, cz); r.scale.setScalar(0.03 + (lap > 0.5 ? 0.2 : 0.28) * age); r.material.uniforms.op.value = (lap > 0.5 ? 0.55 : 0.22) * (1 - age); });
  // bees
  Y.rim.forEach((b, i) => b.pose(i === 2 ? heroPose(f) : rimPose(RIM[i], f)));
  Y.stream.forEach((b, i) => {
    if (f < ON - 2) return b.pose({ p: [0, 0, 0], vis: false });
    const s = ((((f - ON) / 170 + i / 16) % 1) + 1) % 1, p = streamPos(s, i), q = streamPos((s + 0.004) % 1, i), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    p[1] += 0.025 * Math.sin(f * 0.5 + i);
    b.pose({ p, yaw: Math.atan2(v[0], v[2]), pitch: clamp(Math.atan2(v[1], Math.hypot(v[0], v[2])) * 0.6, -0.5, 0.5), flap: 1, f, d: s > 0.5 && s < 0.97 ? ss(0.5, 0.56, s) : 0 });
  });
  // the gallon jug pops up beside the hive (overshoot)
  const ju = clamp((f - (GALLON - 8)) / 16); Y.jug.g.visible = ju > 0; Y.jug.g.scale.setScalar(1.6 * Math.max(0.001, back(ju)));
  Y.jug.water.material.uniforms.glowA.value = 0.12 + 0.1 * Math.sin(t * 3);
  tickLook(Y.look, t, camera);
}

// ---------- comb choreography ----------
const CR = [[-0.62, 0.25], [0.05, -0.55], [-0.4, -0.48]];
const PI = Math.PI;
// hive bee B: [frame, x, y, heading] - waits, takes the drop, sweeps right and back over the comb, settles
const BK = [[0, 0.12, 0, PI], [SO + 30, 0.1, 0.02, PI], [SO + 46, 0.08, 0.04, PI], [SO + 49, 0.07, 0.03, 1.5 * PI], [SO + 58, -0.6, -0.12, 1.5 * PI], [SO + 61, -0.6, -0.12, 2.5 * PI],
  [SO + 79, 0.24, -0.14, 2.5 * PI], [SO + 82, 0.24, -0.14, 3.5 * PI], [SO + 95, -0.3, -0.1, 3.5 * PI], [SO + 100, -0.3, -0.1, 3 * PI], [SO + 140, -0.15, 0.06, 3 * PI]];
// forager A: flies in, hovers facing the comb, hands the drop over, leaves
const AK = [[SO, -1.3, 0.55, 0.9], [SO + 25, -0.05, 0.3, 0.55], [SO + 47, 0.02, 0.27, 0.52], [SO + 69, 0.5, 0.75, 0.7], [SO + 109, 1.5, 1.4, 0.9]];
const FN = [[-0.8, 0.5], [-0.5, 0.58], [-0.2, 0.52]];   // left of the thermometer readout

function combAt(C, f, t, camera) {
  const second = f > 450;
  C.larvae.forEach((l) => { l.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2 + l.ph)); });
  C.larvaM.uniforms.glowA.value = 0.06 + 0.05 * Math.sin(t * 2.5);
  C.T.band.material.uniforms.op.value = (second ? 0.5 : ss(N34 - 4, N34 + 6, f)) * (0.7 + 0.3 * Math.sin(t * 4));
  C.T.set(35, f, !second && f >= N34 ? '34–36°C' : '35°C');
  C.look.rimC.value.copy(C.warm).lerp(C.cool, second ? 0.8 * ss(WATER3, COOLS, f) : 0);
  C.crawl.forEach((b, i) => { const pos = (x) => [CR[i][0] + 0.1 * Math.sin(x * 0.018 + i * 2), CR[i][1] + 0.07 * Math.cos(x * 0.014 + i)];
    const p = pos(f), q = pos(f + 4); b.pose({ p: [p[0], p[1] + 0.004 * Math.sin(f * 1.3 + i), 0.15], wall: Math.atan2(q[0] - p[0], -(q[1] - p[1])), flap: 0.05, f }); });
  // B
  const [bx, by, bh] = keyed(BK, f), wander = f < SO ? 1 : 0;
  C.B.pose({ p: [bx + 0.05 * wander * Math.sin(f * 0.02), by + 0.04 * wander * Math.cos(f * 0.017) + 0.004 * Math.sin(f * 1.1), 0.15], wall: bh, flap: 0.05, f,
    d: second ? ss(SO + 44, SO + 48, f) * (1 - ss(SO + 60, SO + 95, f)) : 0 });
  // A and the drop handed over
  const aVis = second && f >= SO - 12 && f < SO + 109, pA = keyed(AK, f), a0 = keyed(AK, f - 1), a1 = keyed(AK, f + 1), va = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], spA = Math.hypot(...va);
  C.A.pose({ vis: aVis, p: [pA[0], pA[1] + 0.015 * Math.sin(f * 0.5), pA[2]], yaw: angLerp(PI - 0.8, Math.atan2(va[0], va[2]), ss(0.004, 0.02, spA)), pitch: 0.1, flap: 1, f, d: 1 - ss(SO + 29, SO + 33, f) });
  const u = ss(SO + 31, SO + 46, f), dv = second && u > 0 && u < 1;
  C.freeDrop.visible = C.freeGlow.visible = dv;
  if (dv) { C.A.drop.getWorldPosition(_v); C.B.drop.getWorldPosition(_w); const k = Math.sin(PI * u), p = _v.lerp(_w, u); p.y += 0.06 * k; p.z += 0.05 * k;
    C.freeDrop.position.copy(p); C.freeGlow.position.copy(p); C.freeGlow.material.uniforms.op.value = 0.7; }
  // the wet layer appears under B's first sweep, then thins as it evaporates; cool wisps rise; fanners buzz
  const wm = C.wet.material.uniforms;
  wm.cut.value = f < SO + 58 ? 0 : f < SO + 79 ? bx + 0.74 : 2;
  wm.op.value = second ? 0.8 * ss(SO + 56, SO + 60, f) * (1 - 0.8 * ss(WATER3 + 6, COOLS + 30, f)) : 0; C.wet.visible = wm.op.value > 0.003;
  wm.tint.value.setScalar(1 + 0.12 * Math.sin(t * 3));
  C.wisps.forEach((w, i) => { const age = f - (EVAP - 15 + i * 9), cyc = ((age % 75) + 75) % 75, on = second && age >= 0 ? ss(WATER3, WATER3 + 10, f) : 0;
    w.position.y = -0.12 + 0.012 * cyc; w.material.uniforms.op.value = 0.6 * on * ss(0, 12, cyc) * (1 - ss(45, 75, cyc)); w.visible = on > 0; });
  const fanOn = second ? ss(SO + 70, SO + 90, f) : 0;
  C.fan.forEach((b, i) => b.pose({ p: [FN[i][0] + 0.006 * Math.sin(f * 1.7 + i) * fanOn, FN[i][1], 0.15], wall: PI + 0.15 * Math.sin(i * 2), flap: fanOn, f }));
  tickLook(C.look, t, camera);
}

// ---------- test choreography ----------
function testAt(T, f, t, camera) {
  const on = lerp(0.25, 1, ss(HEATED - 6, HEATED + 2, f)), h = ss(HEATED, N44 + 4, f), flick = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.3);
  T.bulb.material.uniforms.glowA.value = 0.7 * on;
  T.bulbGlow.material.uniforms.op.value = 0.75 * on * flick; T.bulbGlow.scale.setScalar(0.8 + 0.5 * on);
  T.cone.material.uniforms.op.value = 0.28 * on * flick;
  T.hive.mat.uniforms.glowA.value = 0.55 * h * (0.85 + 0.15 * Math.sin(t * 5));               // red-hot pulse
  T.halo.material.uniforms.op.value = 0.7 * h * (0.85 + 0.15 * Math.sin(t * 4));
  T.shim.forEach((s) => { s.material.uniforms.op.value = 0.35 * h; });
  T.embers.material.uniforms.op.value = 0.9 * h;
  T.T.set(35 + 9 * ss(REACHED - 4, N44 + 2, f), f);
  T.testSign.fade(ss(IN - 2, IN + 8, f) * (1 - ss(REACHED - 20, REACHED - 8, f)));   // gone before the push-in crops it
  const nw = clamp((f - (NO - 4)) / 12); T.noWater.fade(nw > 0 ? 1 : 0); T.noWater.scale.setScalar(Math.max(0.001, back(nw)));
  const fan = ss(HEATED + 20, HEATED + 50, f);
  T.bees.forEach((b, i) => b.pose({ p: [[-0.18, 0.02, 0.2][i] + 0.03 * Math.sin(f * 0.05 + i * 2), 0.41, 0.47], yaw: 0.25 * Math.sin(i * 1.7), pitch: 0.15 * fan, flap: fan, f }));
  tickLook(T.look, t, camera);
}

// ---------- camera: every change of place is a dissolve on a sentence start ----------
const H120 = heroPos(IT + 14), H136 = heroPos(IT + 30);
const cam = cameraPath({ pos: [0.62, 1.1, 3.7], look: [0.12, 0.25, 0], fov: 32, set: 'yard' })     // longer lens from farther back: less empty lawn under the bowl
  .key(60, { pos: [0.58, 1.08, 3.55], look: [0.1, 0.25, 0] })
  .key(IT, { pos: [0.52, 1.05, 3.4], look: [0.08, 0.26, 0] })
  .key(IT + 14, { pos: [0.2, 0.95, 2.9], look: H120, fov: 42 })
  .key(IT + 30, { pos: [H136[0] + 1.0, H136[1] + 0.15, H136[2] + 2.0], look: H136, fov: 48 })
  .key(THE, { pos: [Eo[0] + 0.9, 0.95, Eo[2] + 1.95], look: Eo })
  .dissolve(12, { pos: [0.2, 0.2, 4.6], look: [0.05, 0.05, 0], fov: 30, set: 'comb' })     // long lens: same framing, lens kept 2.8 m+ off the comb
  .key(230, { pos: [0.15, 0.1, 3.6], look: [0.06, 0.03, 0] })
  .key(290, { pos: [0.16, 0.05, 3.0], look: [0.08, 0, 0] })
  .key(IN, { pos: [0.17, 0.04, 2.85], look: [0.09, -0.01, 0] })
  .dissolve(12, { pos: [-0.2, 1.0, 4.2], look: [0.1, 0.7, 0], fov: 50, set: 'test' })
  .key(400, { pos: [0.0, 0.95, 3.7], look: [0.15, 0.72, 0] })
  .key(480, { pos: [0.2, 0.9, 3.3], look: [0.25, 0.76, 0] })
  .key(560, { pos: [0.45, 0.85, 2.7], look: [0.4, 0.75, 0] })
  .key(SO, { pos: [0.5, 0.85, 2.6], look: [0.42, 0.75, 0] })
  .dissolve(12, { pos: [-0.12, 0.08, 4.4], look: [-0.1, 0, 0], fov: 30, set: 'comb' })
  .key(640, { pos: [-0.12, 0.02, 3.8], look: [-0.1, -0.04, 0] })
  .key(700, { pos: [-0.08, 0.12, 3.9], look: [-0.08, 0.06, 0] })
  .key(ON, { pos: [-0.05, 0.3, 4.2], look: [-0.05, 0.22, 0] })
  .dissolve(12, { pos: [1.2, 1.5, 2.8], look: [-1.1, -0.28, -1.3], fov: 52, set: 'yard' })
  .key(870, { pos: [1.0, 1.55, 2.6], look: [-1.2, -0.24, -1.5] })
  .key(SOME, { pos: [0.8, 1.6, 2.4], look: [-1.3, -0.2, -1.7] })
  .dissolve(12, { pos: [0.7, 1.12, 3.75], look: [0.2, 0.25, 0], fov: 32, set: 'yard' })
  .key(1000, { pos: [0.66, 1.1, 3.6], look: [0.2, 0.25, -0.05] })
  .key(F - 1, { pos: [0.62, 1.08, 3.45], look: [0.2, 0.26, -0.05] });

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: BOWL2,
  explainers: [{ word: '34', point: [0.28, 0.48, 0.12] }, { word: '44', point: [0.82, 1.19, 0.38] }],
  async build(ctx) {
    const yard = buildYard(ctx.sets.yard = new THREE.Group()), comb = buildComb(ctx.sets.comb = new THREE.Group()), test = buildTest(ctx.sets.test = new THREE.Group());
    return [{ update(t, frame, camera, set) {
      if (set === 'yard') yardAt(yard, frame, t, camera); else if (set === 'comb') combAt(comb, frame, t, camera); else if (set === 'test') testAt(test, frame, t, camera);
    } }];
  },
};
