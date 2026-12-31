// How a car airbag inflates in 30 milliseconds - next-gen realistic, one car interior at dusk.
// Shots (frames at 30 fps, dissolves 3 frames before each sentence):
//   S1    0-121  close on the folded bag inside the cut-away wheel module ("The gas in this airbag was a solid...")
//   S2  121-265  over the shoulder: the barrier closes in, impact at "crashes" (f154), the camera swings to the side as the driver lurches
//   S3  265-573  into the module: the sensor sparks, a pulse runs to the igniter, the burn, pellets glow and turn to gas, the bag bursts out by ~30 ms
//   S4  573-718  side view: the driver meets the full bag at ~40 ms
//   S5  718-end  3/4 front-side view: the head meets the bag, gas puffs out of the vent holes, the bag softens, powder drifting
import * as THREE from 'three';
import { cameraPath, pchip } from 'kit/camera.js';
import { captionsFromWords } from 'kit/captions.js';
import { WORDS } from './words.js';
import { makeMaterials, buildCabin, buildExterior, buildSky, buildLights, buildPost } from './env.js';
import { buildDriver, buildWheel, buildImpactDust, smooth, HUB, N, WX } from './rig.js';

const FPS = 30, FRAMES = Math.ceil((WORDS.at(-1).end + 1) * FPS);
const captions = captionsFromWords(WORDS, { frames: FRAMES });
const IMPACT = 5.13;                                                          // "crashes"

// narration seconds -> crash milliseconds (from the first touch of the barrier); the counter shows it with "~"
const msOf = pchip([0, 5.12, 8.6, 9.87, 12.4, 15.8, 17.82, 20.6, 22.66, 26.2, 28.5, 31, 34.2], [0, 0, 14, 16, 19, 23.5, 30, 36, 40, 52, 62, 75, 85]);

// wheel product shot: on a line 35 deg off the wheel axis toward the open side (straight on would sit inside the driver's chest),
// k metres from the hub; at k 0.76 / fov 46 the whole rim fits the 9:16 frame, the closed hub cover and its logo in the middle
const HUBC = HUB.clone().addScaledVector(N, 0.036);                          // the cover's face
const onAxis = (k) => HUB.clone().addScaledVector(N, k * Math.cos(35 * Math.PI / 180)).addScaledVector(WX, k * Math.sin(35 * Math.PI / 180)).toArray();
const hubLook = HUBC.toArray();
const cam = cameraPath({ pos: onAxis(0.76), look: hubLook, fov: 46 })
  .key(60, { pos: onAxis(0.73), look: hubLook, fov: 45 })
  .key(121, { pos: onAxis(0.7), look: hubLook, fov: 44 })
  .dissolve(6, { pos: [-0.95, 1.3, 0.3], look: [2.8, 0.95, -0.25], fov: 36 })
  .key(154, { pos: [-0.9, 1.29, 0.33], look: [2.8, 0.95, -0.25] })
  .key(178, { pos: [-0.72, 1.25, 0.78], look: [1.4, 0.92, -0.1] })
  .key(218, { pos: [-0.15, 1.12, 1.95], look: [0.25, 0.92, 0] })
  .key(265, { pos: [0.02, 1.08, 2.15], look: [0.25, 0.9, 0], fov: 35 })
  .kick(154, [0, 12], 3).shake(155, 14, 0.02)
  // push in on the same product line; the bag bursts toward the lens at ~f474, so the camera backs off along the line ahead of it
  .dissolve(6, { pos: onAxis(0.95), look: hubLook, fov: 44 })
  .key(330, { pos: onAxis(0.62), look: [0.51, 0.82, 0.03], fov: 38 })
  .key(395, { pos: onAxis(0.58), look: [0.505, 0.815, 0.02], fov: 36 })
  .key(455, { pos: onAxis(0.6), look: hubLook, fov: 37 })
  .key(485, { pos: onAxis(0.8), look: [0.45, 0.86, 0], fov: 40 })
  .key(535, { pos: onAxis(1.15), look: [0.38, 0.9, 0], fov: 38 })
  .key(573, { pos: onAxis(1.2), look: [0.37, 0.9, 0], fov: 38 })
  .dissolve(6, { pos: [0.22, 1.0, 2.25], look: [0.2, 0.95, 0], fov: 33 })
  .key(645, { pos: [0.22, 0.985, 2.08], look: [0.2, 0.94, 0] })
  .key(718, { pos: [0.21, 0.97, 1.95], look: [0.21, 0.93, 0], fov: 32 })
  // 3/4 front-side view (user request): head meeting the bag and the vents puffing stay readable to the end; slow push
  .dissolve(6, { pos: [1.45, 1.3, 1.65], look: [0.24, 1.0, 0.08], fov: 32 })
  .key(863, { pos: [1.38, 1.28, 1.56], look: [0.245, 0.99, 0.08] })
  .key(FRAMES, { pos: [1.32, 1.26, 1.48], look: [0.25, 0.98, 0.08], fov: 31 });

// per shot: exposure, DOF (BokehPass: blur = (focus - depth) * aperture, clamped), focus target(s) in the car frame
const V = (a) => new THREE.Vector3(...a);
const SHOTS = [
  { exp: 0.7, ap: 0.05, max: 0.028, focus: () => [HUBC, null, 0] },
  { exp: 0.95, ap: 0.01, max: 0.012, focus: (f) => [V([2.7, 0.9, -0.2]), V([0.0, 1.0, 0.1]), smooth((f - 150) / 45)] },
  { exp: 0.7, ap: 0.05, max: 0.028, focus: (f) => [HUBC, V([0.3, 0.92, 0.12]), smooth((f - 465) / 55)] },
  { exp: 1.0, ap: 0.01, max: 0.012, focus: () => [V([0.2, 0.95, 0.15]), null, 0] },
  { exp: 1.0, ap: 0.012, max: 0.012, focus: () => [V([0.2, 1.05, 0.12]), null, 0] },
];

let post = null;
export const plan = {
  frames: FRAMES,
  fps: FPS,
  world: 'painted',
  camera: cam,
  captions,
  render: () => post.composer.render(),
  async build(ctx) {
    const { scene, camera, renderer, overlay } = ctx;
    camera.near = 0.03; camera.far = 400;
    const M = makeMaterials(), fx = [];
    const car = new THREE.Group(), ext = new THREE.Group(); car.name = 'car'; ext.name = 'exterior'; scene.add(car, ext);
    buildCabin(car, M); buildExterior(ext, M); buildSky(scene); buildLights(scene, renderer);
    const driver = buildDriver(car, M), wheel = buildWheel(car, M, fx), dust = buildImpactDust(ext, fx);
    const glass = [];
    scene.traverse((o) => { if (o.isMesh && !o.userData.noSolid) { o.castShadow = true; o.receiveShadow = true; } if (o.material === M.glass) glass.push(o); });
    fx.push(...glass);                                                         // glass stays out of the DOF depth: focus goes through it
    post = buildPost(renderer, scene, camera, fx);
    const g = overlay.getContext('2d'), mono = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
    return [{
      update(t, frame) {
        const ms = msOf(t);
        // the world outside: closing on the barrier (slow-motion speed ramp), then the stop
        ext.position.x = t < IMPACT ? 1.4 * (IMPACT - t) : -0.06 * (1 - Math.exp(-(t - IMPACT) * 6));
        car.rotation.z = -0.012 * smooth(ms / 45);                           // nose dive under braking by the barrier
        dust(t);
        const contact = driver.update(ms);
        wheel.update(t, ms, contact);
        // lens per shot: which shot is this pass drawing (a dissolve draws the old one first)
        const c = cam.at(frame), old = c.blend && camera.position.distanceTo(V(c.blend.pos)) < 1e-5, s = SHOTS[Math.min(SHOTS.length - 1, Math.max(0, old ? c.seg - 1 : c.seg))];
        const [a, b, k] = s.focus(frame), da = camera.position.distanceTo(a), d = b ? da + (camera.position.distanceTo(b) - da) * k : da;
        Object.assign(post.bokeh.uniforms.focus, { value: d }); post.bokeh.uniforms.aperture.value = s.ap; post.bokeh.uniforms.maxblur.value = s.max;
        renderer.toneMappingExposure = s.exp;
        for (const o of glass) o.visible = s !== SHOTS[4];                    // the 3/4 shot looks through the windshield edge: drop the pane so the dummy reads crisp
        post.grain.uniforms.seed.value = (Math.floor(frame) % 97) * 1.37;
        // millisecond counter (top right corner)
        g.save(); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = 10;
        g.font = `600 54px ${mono}`; g.fillStyle = 'rgba(236,232,224,0.94)'; g.fillText(`~${Math.round(ms)} ms`, 1012, 150);
        g.font = `500 22px ${mono}`; g.fillStyle = 'rgba(236,232,224,0.62)'; g.fillText('SIMULATION · SLOW MOTION', 1012, 188);
        g.restore();
      },
    }];
  },
};
