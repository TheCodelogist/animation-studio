// "How hook and loop tape sticks" - the world through a scanning electron microscope.
//   0 "This jacket strap just opened by itself."             x20: the cuff strap, the loop flap peels up off the hook strip
//   1 "Between its hooks, the strap is packed with lint."     dissolve to x500: hook rows, matted lint packed between them (push in)
//   2 "The soft loops do not touch the hooks."                the loops come down, press, stop on the lint: a gap to the hooks
//   3 "So you clean the hooks with a small brush."            loops lift away; coarse bristles sweep the rows, the lint lifts out
//   4 "Now the hooks can catch the soft loops again."         loops come down between the hooks, slide under the tips, lift: caught
//   5 "But in the washing machine, an open strap can ..."     dissolve to the drum wall: lint drifts in through the open strap's gap
//   6 "So you close the strap before you wash the jacket."    the lint rewinds out, the flap shuts, new lint lands on its back only
//   7 "Then less lint gets in, and the soft loops can ..."    dissolve back to the first x20 shot, strap shut and clean; pull back
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { up, lerp, FRAME_U, makeMacro, makeMicro, makeDrum, backdrop, drawHud } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 1.0 });
const F = caps.frames, w = (x, n = 0) => wordFrame(caps, x, n);
const T = { opened: w('opened'), between: w('Between'), lint: w('lint'), soft: w('soft'), touch: w('touch'), so: w('So'), clean: w('clean'), brush: w('brush'),
  now: w('Now'), catch: w('catch'), again: w('again'), but: w('But'), washing: w('washing'), lint2: w('lint', 1), so2: w('So', 1), close: w('close'),
  wash: w('wash'), then: w('Then'), reach: w('reach') };

// ---- story state (pure functions of the frame)
const D = Math.PI / 180;
const flapMacro = (f) => f >= T.then - 12 ? 0 : 14 * D * up(f, 6, 46);                 // opens by itself; shut in the bookend
const barY = (f) => f < T.so ? lerp(4.2, 1.45, up(f, T.soft, 30)) - 0.12 * Math.sin(Math.PI * Math.min(1, Math.max(0, (f - T.soft - 26) / 14)))   // press, stop on the lint
  : f < T.now ? lerp(1.45, 6, up(f, T.so, 22))                                          // lift away for the brush
  : f < T.catch ? lerp(6, 0.42, up(f, T.now, 36))                                       // down between the hooks, under the tip height
  : lerp(0.42, 0.9, up(f, T.catch + 20, 20));                                            // lift: the bar sits in the crook
const loopX = (f) => 0.5 * (1 - up(f, T.catch, 18));                                     // slide sideways under the hook tips
const brushX = (f) => -8 + 16 * up(f, T.clean + 5, 108);                                // mid-frame on "brush"
const BRUSH_END = T.clean + 115;
const flapDrum = (f) => 22 * D * (1 - up(f, T.close, 30));
const fallA = (f) => up(f, T.washing, T.lint2 + 15 - T.washing) * (1 - up(f, T.so2, 16));
const fallB = (f) => up(f, T.wash - 15, 60);

// ---- camera: slow operator moves; orbit helper around a look point (yaw a, elevation e, distance d)
const orb = (L, a, e, d, fov = 40) => ({ pos: [L[0] + d * Math.sin(a * D) * Math.cos(e * D), L[1] + d * Math.sin(e * D), L[2] + d * Math.cos(a * D) * Math.cos(e * D)], look: L, fov });
// x20: side view of the strap's free end, so the wedge between the lifting flap and the hook strip is the subject
// looking down ~20 deg so the jacket fabric fills the frame behind the strap (no black sky)
const CU0 = { pos: [3.6, 3.6, 7.8], look: [3, 0.7, 0], fov: 40 }, D0 = { pos: [6, 9, 11], look: [1.2, 0, 0], fov: 42 };
const cam = cameraPath({ ...CU0, set: 'macro' })
  .key(T.between, { pos: [3.3, 3.3, 7.0], look: [3, 0.8, 0], fov: 40 })
  .dissolve(12, { set: 'micro', ...orb([0, 0.9, 0], 38, 16, 15) })
  .key(T.lint, orb([0, 0.9, 0], 34, 14, 8.6))
  .key(T.touch + 20, orb([0.2, 1.2, 0], 30, 12, 8.3))
  .key(T.clean, orb([0.3, 1.0, 0], 28, 13, 8.6))
  .key(T.brush + 12, orb([1.2, 0.9, 0], 22, 14, 8.8))
  // the catch close-up: zoom with the lens (narrow fov) from outside the hook / loop forest, not by flying into it
  .key(T.catch, orb([0.5, 0.8, 0], 26, 12, 10, 27))
  .key(T.again, orb([0.3, 0.85, 0], 30, 11, 9.5, 23))
  .key(T.but, orb([0.3, 0.85, 0], 31, 11, 9.4, 22.4))
  .dissolve(12, { set: 'drum', ...D0 })
  .key(T.lint2, { pos: [5.4, 8.2, 10], look: [1.4, 0, 0], fov: 42 })
  .key(T.close, { pos: [5.0, 7.8, 9.6], look: [1.6, 0.1, 0], fov: 42 })
  .key(T.then, { pos: [4.6, 7.4, 9.2], look: [1.8, 0.2, 0], fov: 42 })
  .dissolve(12, { set: 'macro', pos: [3.3, 3.0, 6.6], look: [3, 0.6, 0], fov: 40 })
  .key(F - 1, CU0);

// magnification on the HUD: reference magnification at a reference distance from the set's focus point
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const MAG = { macro: { at: CU0.look, ref: dist(CU0.pos, CU0.look), fov: 40, mag: 20 }, micro: { at: [0.3, 0.9, 0], ref: 8.6, fov: 40, mag: 500 }, drum: { at: D0.look, ref: dist(D0.pos, D0.look), fov: 42, mag: 40 } };
const field = (d, fov) => d * Math.tan(fov * D / 2);                                     // half the visible height at the focus

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: T.reach,
  async build(ctx) {
    const { scene, sets } = ctx, mac = makeMacro(), mic = makeMicro(), drm = makeDrum(), g2 = ctx.overlay.getContext('2d');
    scene.add(backdrop());
    sets.macro = mac.group; sets.micro = mic.group; sets.drum = drm.group;
    return [{ name: 'sem', update(t, f, camera, set) {
      FRAME_U.value = Math.floor(f);
      mac.strap.flap.rotation.z = flapMacro(f); mac.lint.visible = f < T.then - 12;
      mic.loops.position.set(loopX(f), barY(f), 0);
      mic.brush.position.x = brushX(f); mic.brush.visible = f > T.clean - 5 && f < BRUSH_END;
      mic.lint.material.uniforms.uBrushX.value = brushX(f) - 0.5; mic.lint.visible = f < BRUSH_END;
      drm.strap.flap.rotation.z = flapDrum(f);
      drm.lintA.material.uniforms.uFall.value = fallA(f); drm.lintA.visible = f >= T.washing - 10 && f < T.so2 + 18;
      drm.lintB.material.uniforms.uFall.value = fallB(f); drm.lintB.visible = f >= T.wash - 16;
      const m = MAG[set] ?? MAG.macro, p = camera.position;
      drawHud(g2, m.mag * field(m.ref, m.fov) / field(dist([p.x, p.y, p.z], m.at), camera.fov));
    } }];
  },
};
