// How an elevator's counterweight saves energy - toy bricks, one cutaway shaft, six shots (one per sentence, each its own "set" name so a
// dissolve shows the old shot in its own state; all sets share the same world).
//   s0 "In this elevator ... goes down."           front of the shaft: the car rises, the grey block sinks (red arrow on "heavy")
//   s1 "Just you and your dog ..."                 close: the figure and the dog step into the car; tag LIGHT LOAD
//   s2 "But the block is heavier ... a brake."     3/4 side view: the block pulls (red arrow), the car climbs, the brake shoe clamps, MOTOR meter climbs
//   s3 "On purpose, the block is usually ..."      the block unbuilds and rebuilds brick by brick: dark grey = EMPTY CAR, light grey = + 1/2 LOAD
//   s4 "When the car is partly full, ..."          riders build themselves in the car, car and block meet level (MATCH), the car moves on easily, meter barely moves
//   s5 "That energy-saving hidden block ..."       push in on the block (COUNTERWEIGHT), pull back to the opening shot
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { C, CAR_X, BLOCK_X, LEVEL_SUM, setupStudio, buildShaft, buildCar, buildBlock, figure, dog, label } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 0.6, maxWords: 1 });
const F = caps.frames, W = (w, n = 0) => wordFrame(caps, w, n);
const SH = [0, W('Just'), W('But'), W('On'), W('When', 1), W('That')];   // 'When', 1: the first "when" is in sentence 1          // shot starts = sentence starts
const clamp = (x) => Math.min(1, Math.max(0, x)), ramp = (f, a, b) => clamp((f - a) / (b - a)), sm = (u) => u * u * (3 - 2 * u);
const q3 = (f) => Math.floor(f / 3) * 3, q25 = (f) => Math.floor(f / 2.5) * 2.5;   // the elevator clicks at 10 fps, bricks and figures at 12 fps

// car height per shot (the block is always LEVEL_SUM - carY: same rope)
const carY = (i, f) => { const s = q3(f); switch (i) {
  case 0: return 0.1 + 2.3 * sm(ramp(s, 6, SH[1] + 6));
  case 1: return 0.1;
  case 2: return 0.1 + 3.4 * sm(ramp(s, SH[2] + 10, SH[3] + 8));
  case 3: return 2.6;   // block (heavier) hangs lower, but above the caption line
  case 4: return 0.1 + 1.9 * sm(ramp(s, W('two') - 6, W('match'))) + 0.8 * sm(ramp(s, W('moves') - 6, SH[5] + 10));
  default: return 0.4 + 2.0 * sm(ramp(s, SH[5], F)); } };

// s3: the 14 block bricks pop off top-down on "On purpose", then rebuild: 10 dark ("the block is ... the empty car's weight"), 4 light ("plus ... a full load")
const blockAge = (i, f) => (b) => { if (i !== 3 || b.k == null) return Infinity; const s = q25(f);
  if (s < SH[3] + 4 + (13 - b.k) * 1.5) return Infinity;
  return s - (b.k < 10 ? W('block', 2) + b.k * 6.5 : W('plus') + (b.k - 10) * 12); };
const meter = (i, f) => i === 2 ? 1 + Math.floor(6.99 * ramp(f, W('motor') - 10, SH[3] - 6)) : i === 4 && f >= W('moves') ? 2 : 1;

const cam = cameraPath({ pos: [0, 3.7, 13.0], look: [0, 3.55, 0], fov: 40, set: 's0' })
  .key(SH[1], { pos: [-0.2, 3.3, 11.6], look: [-0.15, 3.2, 0] })
  .dissolve(10, { pos: [0.9, 1.0, 3.6], look: [-0.55, 0.55, 0.4], fov: 38, set: 's1' })
  .key(SH[2], { pos: [0.55, 0.95, 3.05], look: [-0.6, 0.6, 0.35] })
  .dissolve(10, { pos: [6.6, 4.0, 8.6], look: [0.2, 3.6, 0], fov: 45, set: 's2' })
  .key(W('motor'), { pos: [6.0, 4.4, 7.9], look: [0.1, 4.0, 0] })
  .key(SH[3], { pos: [4.9, 5.2, 6.8], look: [0.0, 4.7, 0], fov: 42 })
  .dissolve(10, { pos: [0.0, 3.1, 10.5], look: [0.0, 2.9, 0], fov: 40, set: 's3' })
  .key(W('plus'), { pos: [0.1, 2.95, 9.8], look: [0.05, 2.75, 0] })
  .key(SH[4], { pos: [0.2, 2.85, 9.2], look: [0.1, 2.7, 0] })
  .dissolve(10, { pos: [-0.3, 1.5, 5.4], look: [-0.5, 0.9, 0], fov: 40, set: 's4' })
  .key(W('two') - 6, { pos: [-0.25, 1.75, 5.7], look: [-0.45, 1.15, 0] })
  .key(W('match') + 10, { pos: [0.1, 3.3, 10.0], look: [0.05, 3.0, 0] })
  .key(SH[5], { pos: [0.2, 3.6, 10.8], look: [0.0, 3.4, 0] })
  .dissolve(10, { pos: [0, 3.7, 13.0], look: [0, 3.55, 0], fov: 40, set: 's5' })
  .key(W('counterweight') - 8, { pos: [-0.2, 3.0, 8.8], look: [-0.3, 2.6, 0], fov: 38 })   // car whole and central, block in frame
  .key(F - 1, { pos: [0, 3.7, 13.0], look: [0, 3.55, 0], fov: 40 });

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: W('counterweight'),
  sets: Object.fromEntries(SH.map((_, i) => ['s' + i, new THREE.Group()])),
  async build(ctx) {
    const { scene } = ctx;
    await document.fonts.load('96px "Arial Black"');
    setupStudio(ctx);
    const shaft = buildShaft(scene), car = buildCar(), block = buildBlock();
    scene.add(car, block.g); car.position.x = CAR_X; block.g.position.x = BLOCK_X;
    const owner = figure({ torso: C.green, legs: C.grey }), pup = dog();
    const riders = [[C.blue, C.red, -0.22, -0.17], [C.yellow, C.green, 0.2, -0.17], [C.red, C.black, 0.02, 0.02]].map(([torso, legs, x, z]) => {
      const r = figure({ torso, legs }); r.g.position.set(x, 0.08, z); r.g.rotation.y = x * -0.8; car.add(r.g); return r; });
    car.add(owner.g, pup);
    const tags = [   // [sprite, parent, position, age(i, f): frames since it popped on, < 0 hidden]
      [label('LIGHT LOAD', { h: 0.1 }), car, [0.1, 1.25, 0.45], (i, f) => i === 1 ? f - W('easy') : -1],   // small: the s1 close-up is only ~1.1 m wide
      [label('BRAKE', { bg: C.red, edge: '#ffffff', fg: '#ffffff' }), scene, [-0.2, 5.72, 0.5], (i, f) => i === 2 ? f - W('works') : -1],
      [label('MOTOR', { h: 0.24 }), scene, [-1.05, 5.38, -0.3], (i, f) => i === 2 ? f - W('motor') : i === 4 ? f - W('motor', 1) : -1],
      [label('EMPTY CAR'), car, [0, 1.75, 0.3], (i, f) => i === 3 ? f - W('empty', 1) : -1],
      [label('= CAR', { h: 0.24 }), block.g, [0, 0.62, 0.45], (i, f) => i === 3 ? f - W('weight') : -1],
      [label('+ ½ LOAD', { h: 0.24 }), block.g, [0, 1.5, 0.45], (i, f) => i === 3 ? f - W('percent') : -1],
      [label('MATCH', { bg: C.green, edge: '#ffffff', fg: '#ffffff' }), car, [0.725, 1.85, 0.4], (i, f) => i === 4 && f < W('extra') ? f - W('match') : -1],
      [label('EXTRA'), car, [0, 1.75, 0.4], (i, f) => i === 4 ? f - W('extra') : -1],
      [label('COUNTERWEIGHT', { h: 0.3, bg: C.yellow, edge: '#1b1b1f' }), block.g, [0, 2.45, 0.3], (i, f) => i === 5 ? f - W('counterweight') : -1],
    ];
    for (const [s, parent, p] of tags) { s.position.set(...p); parent.add(s); }
    scene.traverse((o) => { if (o.isMesh && !o.userData.noCast) o.castShadow = o.receiveShadow = true; });

    return [{ update(t, f, camera, set) {
      const i = +String(set ?? 's0').slice(1), s = q25(f), y = carY(i, f), by = LEVEL_SUM - y;
      car.position.y = y; block.g.position.y = by;
      shaft.setRopes(y, by); shaft.spin.rotation.z = -y / 0.725;
      const braking = i === 2 && f >= W('motor') - 4;
      shaft.setBrake(braking ? 0.79 : 0.9, braking ? 0.5 : 0);
      shaft.setMeter(meter(i, f));
      block.set.update(blockAge(i, f));
      block.arrow.visible = (i === 0 && f >= W('heavy')) || (i === 2 && f >= W('heavier'));
      block.arrow.position.y = 1.1 - 0.08 * (Math.floor(s / 7.5) % 2);   // a stepped tug
      // owner and dog: s1 they walk in from the landing and turn round; elsewhere they stand in the car (not in s3: the car is empty there)
      owner.g.visible = pup.visible = i !== 3;
      let oz = 0.25, dz = 0.3, dx = 0.22, rot = 0, drot = -0.5, step = 0;
      if (i === 1) { const a = SH[1] + 4, b = SH[1] + 58, u = ramp(s, a, b), v = ramp(s, a + 8, b + 8), turn = Math.floor(ramp(s, b, b + 9) * 3) / 3;
        oz = 1.45 - 1.2 * u; dz = 1.85 - 1.55 * v; dx = -0.05 + 0.27 * v;
        rot = Math.PI * (1 - turn); drot = Math.PI + (-0.5 - Math.PI) * Math.floor(ramp(s, b + 8, b + 17) * 3) / 3;
        step = (u > 0 && u < 1) ? Math.sin(s * 0.32) : 0; pup.position.y = 0.08 + (v > 0 && v < 1 ? 0.025 * Math.abs(Math.sin(s * 0.4)) : 0); }
      else pup.position.y = 0.08;
      owner.g.position.set(-0.2, 0.08, oz); owner.g.rotation.y = rot; pup.position.x = dx; pup.position.z = dz; pup.rotation.y = drot;
      owner.legL.rotation.x = 0.5 * step; owner.legR.rotation.x = -0.5 * step; owner.armL.rotation.x = -0.4 * step; owner.armR.rotation.x = 0.4 * step;
      // s4: three riders build themselves in the car, legs -> body -> head, one after the other
      riders.forEach((r, k) => { r.g.visible = i === 4;
        r.parts.forEach((p, j) => { const age = s - (W('partly') - 8 + k * 9 + j * 3); p.visible = age >= 0; p.position.y = age >= 0 && age < 6 ? [0.3, 0.12, 0.03][Math.floor(age / 2)] : 0; }); });
      for (const [sp, , , ageOf] of tags) { const a = ageOf(i, f), k = a < 2 ? 0.6 : a < 4 ? 1.12 : 1;
        sp.visible = a >= 0; sp.scale.set(sp.userData.size[0] * k, sp.userData.size[1] * k, 1); }
    } }];
  },
};
