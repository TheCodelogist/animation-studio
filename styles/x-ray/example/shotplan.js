// "How a stapler bends the staple" - X-ray cutaway of a desk stapler on a scanner-grid desk.
//   0 "This staple just bent the wrong way."          close on the slip's staple beside the stapler, legs splayed outward; NOT BROKEN
//   1 "That is on purpose."                            pull back to the solid stapler
//   2 "A parent must take this slip off tomorrow."     the ghost hand taps the slip; the shell fades to x-ray (spring, staples labelled)
//   3 "Legs bent inward would hold the pages forever." back on the staple: its legs swing inward (what-if), then back out
//   4 "So the plate under the paper was turned, ..."   the pack slides back, the staple rewinds into the head; push in on the plate,
//                                                      the hand turns it a quarter turn: the outward grooves come under the staple
//   5 "A blade pushes the staple down, ..."            front view: the blade drives the staple, each leg runs along its groove, outward
//   6 "But the next report must hold forever, ..."     the pack slides out, the next report slides in, the hand turns the plate back
//                                                      (inward grooves); the next staple goes down and its legs curl inward
//   7 "Tomorrow, this slip will be easier to remove."  bookend: the first close-up; the slip lifts off, the outward legs pull straight
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { S } from 'kit/scale.js';
import { WORDS } from './words.js';
import { up, lerp, V, BG, ORANGE, CORAL, SCAN, HEAD, ST, C_HEAD, C_TOUCH, C_REST, glowTo, makeDesk, makeScanSheet, makePack, makeStaple,
  staplePoint, makeStapler, makeHand, tag, CUT } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 1.0 });
const F = caps.frames, w = (x, n = 0) => wordFrame(caps, x, n);
const T = { that: w('That'), purpose: w('purpose'), parent: w('parent'), slip: w('slip'), tomorrow: w('tomorrow'), legs: w('Legs'), inward: w('inward'),
  forever: w('forever'), so: w('So'), plate: w('plate'), under: w('under'), turned: w('turned'), grooves: w('grooves'), A2: w('A', 1), blade: w('blade'),
  down: w('down'), each: w('each'), leg: w('leg'), groove: w('groove'), but: w('But'), next: w('next'), report: w('report'), forever2: w('forever', 1),
  parent2: w('parent', 1), turns: w('turns'), again: w('again'), tomorrow2: w('Tomorrow', 1), slip2: w('slip', 1), easier: w('easier') };

// ---- story state, all pure functions of the frame
const OUT_A = V(0.7, 0.012, 0.85), OUT_B = V(0.7, 0.012, -0.85);
const packAPos = (f) => OUT_A.clone().lerp(HEAD, up(f, T.so, 20) * (1 - up(f, T.but, 47)));
const packBPos = (f) => OUT_B.clone().lerp(HEAD, up(f, T.but + 22, 55));
const lift = (f) => 0.11 * up(f, T.easier + 4, 45);
const driveA = (f) => { let c = C_REST;                                                   // crown height of the slip's staple over the paper bottom
  if (f >= T.so + 20) c = lerp(C_REST, C_HEAD, up(f, T.so + 20, 13));                     // rewind: it rises back into the head
  if (f >= T.blade) c = lerp(C_HEAD, C_TOUCH, up(f, T.blade, T.down + 10 - T.blade));      // through the paper
  if (f >= T.leg) c = lerp(C_TOUCH, C_REST, up(f, T.leg, 18));                             // legs curl along the grooves in 0.6 s
  return c; };
const cA = (f) => driveA(f) + lift(f);
const psiA = (f) => Math.PI * (up(f, T.inward - 5, 23) - up(f, T.forever + 5, 20)          // what-if: legs swing inward, then back
  + up(f, T.blade, 2) - up(f, T.again + 30, 20));                                          // the drive clinches inward (legs still straight at T.blade); outward again for the closing shot
const cB = (f) => f < T.again ? C_HEAD : f < T.again + 10 ? lerp(C_HEAD, C_TOUCH, up(f, T.again, 10)) : lerp(C_TOUCH, C_REST, up(f, T.again + 10, 16));
const bladeD = (f) => f < T.blade ? 0 : f < T.groove + 12 ? C_HEAD - driveA(f) : f < T.again ? (C_HEAD - C_REST) * (1 - up(f, T.groove + 12, 25))
  : f < T.again + 28 ? C_HEAD - cB(f) : (C_HEAD - C_REST) * (1 - up(f, T.again + 28, 20));
const theta = (f) => Math.PI / 2 * (up(f, T.turned, 40) - up(f, T.turns, T.again - 2 - T.turns));   // plate turn: 0 = inward grooves under the staple
const xray = (f) => up(f, T.parent, 75);
const k = (f, a, b, n = 8) => up(f, a, n) * (1 - up(f, b - n, n));

// ---- camera: close on the staple, pull back, orbit/push, plate, front view of the drive, wide, plate, back to the close-up
const SIDE0 = Math.round(19.5 * 30), SIDE1 = 22 * 30;   // the cut-section close-up of the legs curling
const CU = { pos: [2.15, 0.85, 0.95], look: [0.7, 0.02, 0.85], fov: 34 };
const cam = cameraPath(CU)
  .key(T.that, { pos: [2.08, 0.82, 0.92], look: CU.look, fov: 34 })
  .key(T.parent, { pos: [3.2, 1.9, 2.55], look: [0.25, 0.12, 0.35], fov: 40 })
  .key(T.legs - 6, { pos: [2.75, 1.55, 2.25], look: [0.3, 0.12, 0.4], fov: 40 })
  .key(T.inward + 15, { pos: [2.0, 0.78, 1.0], look: CU.look, fov: 34 })
  .key(T.so - 6, { pos: [1.9, 0.72, 0.9], look: CU.look, fov: 34 })
  .key(T.under + 20, { pos: [1.87, 1.96, -0.72], look: [0.7, 0.11, 0], fov: 30 })
  .key(T.A2 - 6, { pos: [1.77, 1.81, -0.66], look: [0.7, 0.11, 0], fov: 30 })
  .key(T.blade + 28, { pos: [2.5, 0.22, 1.25], look: [0.7, 0.13, 0], fov: 22 })    // low 3/4 side at anvil height: both curls read
  .key(SIDE0, { pos: [2.47, 0.215, 1.22], look: [0.7, 0.13, 0], fov: 22 })
  // side close-up at anvil height, plate cut in half: the legs come down, hit the curved grooves and hook under the paper
  .dissolve(10, { pos: [2.9, 0.115, 0], look: [0.7, 0.12, 0], fov: 20 })
  .key(SIDE1, { pos: [2.72, 0.115, 0], look: [0.7, 0.12, 0], fov: 20 })
  .dissolve(10, { pos: [2.45, 0.215, 1.2], look: [0.7, 0.12, 0], fov: 22 })
  .key(T.groove + 20, { pos: [2.4, 0.21, 1.18], look: [0.7, 0.12, 0], fov: 22 })
  .key(T.report + 20, { pos: [2.7, 1.7, 0.0], look: [0.6, 0.1, 0.0], fov: 44 })
  .key(T.turns, { pos: [2.3, 1.65, -0.15], look: [0.7, 0.12, 0], fov: 32 })
  .key(T.again + 14, { pos: [2.2, 1.55, -0.1], look: [0.7, 0.13, 0.02], fov: 32 })
  .key(T.slip2 + 8, CU)
  .key(F - 1, { pos: [2.05, 0.82, 0.9], look: [0.7, 0.07, 0.85], fov: 34 });

let composer = null;
const ORANGE_GLOW = new THREE.Color('#ff9a1a');

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: T.easier,
  render() { composer.render(); },
  async build(ctx) {
    const { scene, renderer, W, H } = ctx;
    scene.background = new THREE.Color(BG); renderer.localClippingEnabled = true;
    scene.add(new THREE.HemisphereLight('#cfe4ff', '#1a2648', 0.7));
    const key = new THREE.DirectionalLight('#ffffff', 1.3); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight('#7fc8ff', 1.0); rim.position.set(-4, 2, -3); scene.add(rim);
    scene.add(makeDesk());
    const scan = makeScanSheet(); scene.add(scan.mesh);
    const st = makeStapler(scene), M = st.M;
    const packA = makePack(true), packB = makePack(false); scene.add(packA.group, packB.group);
    const stA = makeStaple(M.staple), stB = makeStaple(M.stapleB); packA.group.add(stA.mesh); stB.mesh.position.copy(HEAD); scene.add(stB.mesh);
    const hand = makeHand(); scene.add(hand.group);

    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, ctx.camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(W * S, H * S), 0.22, 0.35, 0.92));
    composer.addPass(new OutputPass());

    const g2 = ctx.overlay.getContext('2d'), P = V(0, 0, 0);
    const legTipA = (f, s) => staplePoint(cA(f), psiA(f), s, ST.L, P.clone()).add(packAPos(f));
    const rimPt = (b) => V(HEAD.x + 0.25 * Math.sin(b), 0.098, 0.25 * Math.cos(b));
    const onPlate = (lx, lz, th) => V(HEAD.x + lx * Math.cos(th) + lz * Math.sin(th), 0.112, -lx * Math.sin(th) + lz * Math.cos(th));

    return [{ name: 'x-ray stapler', update(t, f, camera) {
      const xr = xray(f); st.setShell(xr);
      CUT.constant = camera.position.y < 0.15 ? HEAD.x : 100;                                 // only the low side close-up cuts the plate
      SCAN.x.value = -1.25 + 2.5 * ((f / 150) % 1); SCAN.amp.value = 0.9 * xr; scan.set(SCAN.x.value, xr);

      // paper and staples
      packA.group.position.copy(packAPos(f)); packA.slip.mesh.position.y = 0.015 + lift(f);
      stA.set(cA(f), psiA(f));
      packB.group.position.copy(packBPos(f)); packB.fade(up(f, T.but - 3, 15));
      stB.set(cB(f), Math.PI); stB.mesh.visible = f >= T.groove + 22;
      st.setBlade(bladeD(f));
      const th = theta(f); st.plate.rotation.y = th;

      // the parent's hand: taps the slip, then turns the plate (and later turns it back)
      if (f < T.so) {
        const r = up(f, T.parent - 2, 46) * (1 - up(f, T.tomorrow + 8, 26)), tap = 0.02 * Math.sin(Math.PI * Math.min(1, Math.max(0, (f - T.slip + 4) / 10)));
        const dir = V(Math.SQRT1_2, 0, -Math.SQRT1_2), tip = V(0.5, 0.045 + tap, 1.1).addScaledVector(dir, -1.2 * (1 - r)); tip.y += 0.5 * (1 - r);
        hand.set(tip, -3 * Math.PI / 4, 0.35, up(f, T.parent - 2, 14) * (1 - up(f, T.tomorrow + 12, 22)));
      } else {
        const one = f < T.turned + 120;
        const r = one ? up(f, T.plate + 26, 30) * (1 - up(f, T.turned + 42, 32)) : up(f, T.parent2 - 15, 28) * (1 - up(f, T.again + 2, 26));
        const a = one ? up(f, T.plate + 24, 12) * (1 - up(f, T.turned + 60, 16)) : up(f, T.parent2 - 17, 12) * (1 - up(f, T.again + 16, 14));
        const b = th - Math.PI / 4, tip = rimPt(b).add(V(Math.sin(b), 0, Math.cos(b)).multiplyScalar(0.9 * (1 - r))); tip.y += 0.5 * (1 - r);
        hand.set(tip, b - Math.PI / 2, 0.3, a);
      }

      // highlights: the part the narration is about
      const bend = k(f, T.each - 4, T.but);                                                // legs bending: orange highlight
      glowTo(M.staple, k(f, -10, T.purpose) + k(f, T.inward, T.forever + 10) + bend);
      M.staple.emissive.set('#ff5a2a').lerp(ORANGE_GLOW, bend);
      glowTo(M.blade, k(f, T.blade - 4, T.each));
      glowTo(M.plate, 0.4 * k(f, T.plate - 4, T.turned + 40));
      glowTo(M.grooveOut, k(f, T.grooves - 6, T.groove + 10)); glowTo(M.arrowOut, k(f, T.grooves - 6, T.groove + 10));
      glowTo(M.grooveIn, k(f, T.turns, T.again + 30)); glowTo(M.arrowIn, k(f, T.turns, T.again + 30));
      glowTo(M.spring, k(f, T.parent + 60, T.legs)); glowTo(M.strip, k(f, T.parent + 66, T.legs));
      glowTo(M.stapleB, k(f, T.again, T.tomorrow2 + 10));

      // labels
      const g = g2, pa = packAPos(f), slipC = V(-0.2, 0.018 + lift(f), 0.25).add(pa);
      tag(g, camera, legTipA(f, 1), 'NOT BROKEN', -80, -300, k(f, -10, T.purpose + 12), ORANGE);
      tag(g, camera, slipC, 'SLIP', 90, -220, k(f, T.parent + 4, T.tomorrow));
      tag(g, camera, slipC, 'OFF TOMORROW', 90, -220, k(f, T.tomorrow, T.legs - 2));
      tag(g, camera, V(-0.55, 0.36, 0), 'SPRING', -60, -260, k(f, T.parent + 60, T.legs - 2));
      tag(g, camera, V(0.3, 0.29, 0.11), 'STAPLES', 80, -330, k(f, T.parent + 66, T.legs - 2));
      tag(g, camera, legTipA(f, 1), 'INWARD: HOLDS FOREVER', -80, -300, k(f, T.inward + 12, T.forever + 14), CORAL);
      tag(g, camera, rimPt(Math.PI), 'PLATE', -90, -260, k(f, T.plate, T.turned + 10));
      tag(g, camera, onPlate(0.155, 0, th), 'GROOVES: OUTWARD', 90, -300, k(f, T.grooves - 4, T.A2), ORANGE);
      tag(g, camera, V(HEAD.x, HEAD.y + C_HEAD - bladeD(f) + 0.03, 0), 'BLADE', 90, -260, k(f, T.blade, T.each));
      tag(g, camera, legTipA(f, -1), 'LEGS CURL', 60, -760, k(f, T.leg, T.but + 4), ORANGE);
      tag(g, camera, packBPos(f).add(V(0.6, 0.012, -0.45)), 'NEXT REPORT', -80, -260, k(f, T.next, T.forever2 + 10));
      tag(g, camera, onPlate(0, 0.075, th), 'GROOVES: INWARD', 90, -300, k(f, T.turns + 10, T.again + 28), ORANGE);
      tag(g, camera, slipC, 'SLIP: EASY OFF', 90, -260, k(f, T.easier, F + 20), ORANGE);
    } }];
  },
};
