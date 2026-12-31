// "How a toaster knows when to pop the bread up" in the clay diorama style, 5 shots on one counter set.
//   shot 1 "This toaster ... / So the child holds ... / But when the hand lifts ..."  wide, the lever springs back up; push in while the
//          hand holds it down; the hand lifts, the shell turns see-through and the stretched spring flings the bread up
//   shot 2 "With the plug in, the lever stays down."   the hand pushes the plug into the socket, pans to the lever: it stays down
//   shot 3 "A magnet holds it there, but only with power."   cutaway: the magnet under the carriage plate glows blue, wires glow red
//   shot 4 "But then what makes the lever rise?"   close over the slots: the slices turn golden in the red glow
//   shot 5 "A timer waits, then cuts the power ... / And the spring pulls the toast up."   cutaway push to the timer ring filling,
//          the magnet's glow fades; pull back to the first shot as the golden toast pops
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { lightDiorama, tiltShift, stepped } from 'styles/clay-diorama/clay.js';
import { WORDS } from './words.js';
import { buildKitchen, buildToaster, buildPlug, buildHand, springGeo, TOASTER, KNOB_UP, KNOB_DOWN, SOCKET, PLUG0 } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 1.0, maxWords: 3, maxChars: 14 });
const F = caps.frames, W = (w, n = 0) => wordFrame(caps, w, n);
const HOLD = W('holds'), LIFT = W('lifts'), HID = W('hidden'), PULL = W('pulls'), WITH = W('with'), PLUG = W('plug'), IN = W('in');
const LEV = W('lever', 1), STAYS = W('stays'), DOWN2 = W('down', 2), S3 = W('a', 1), S4 = W('but', 1), S5 = W('a', 2);
const CUTS = W('cuts'), MAG = W('magnet', 1), END = W('and'), POP = W('pulls', 1);
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => (x = clamp(x), x * x * (3 - 2 * x));
const win = (f, a, b, ni = 12, no = 10) => ease((f - a) / ni) * (1 - ease((f - b) / no));

// camera: smooth moves inside each shot, dissolves on sentence starts
const WIDE = { pos: [1.0, 2.3, 3.8], look: [0.25, 1.3, 0], fov: 42 };
const cam = cameraPath(WIDE)
  .key(W('so'), { pos: [0.97, 2.25, 3.6], look: [0.25, 1.3, 0], fov: 42 })
  .key(W('but'), { pos: [0.85, 1.95, 2.6], look: [0.3, 1.35, 0], fov: 40 })
  .key(WITH - 1, { pos: [0.8, 1.8, 2.3], look: [0.28, 1.3, 0], fov: 40 });
// close shots stand back 2+ m with a narrow lens: nothing solid within 2 m of the lens
cam.dissolve(4, { pos: [1.15, 1.95, 1.7], look: [0.88, 1.15, -0.45], fov: 30 })
  .key(IN, { pos: [1.1, 1.92, 1.75], look: [0.9, 1.22, -0.6], fov: 30 })
  .key(LEV + 4, { pos: [1.0, 1.9, 2.05], look: [0.45, 1.3, -0.1], fov: 30 })
  .key(S3 - 1, { pos: [0.98, 1.88, 2.0], look: [0.4, 1.3, 0], fov: 30 });
cam.dissolve(10, { pos: [1.1, 1.75, 2.4], look: [0.32, 1.08, 0], fov: 17 })
  .key(S4 - 1, { pos: [1.02, 1.72, 2.3], look: [0.32, 1.07, 0], fov: 16 });
cam.dissolve(10, { pos: [-0.9, 2.6, 2.0], look: [-0.12, 1.5, 0], fov: 22 })
  .key(S5 - 1, { pos: [-0.82, 2.55, 1.95], look: [-0.12, 1.5, 0], fov: 21 });
// front-right of the timer, away from the heating wires (x <= 0.1, z <= 0.145): the dial (z 0.23) is the nearest part, the wires behind it
cam.dissolve(10, { pos: [0.95, 1.55, 2.3], look: [0.2, 1.22, 0.23], fov: 18 })
  .key(MAG, { pos: [0.75, 1.45, 2.15], look: [0.2, 1.22, 0.23], fov: 12 })
  .key(POP - 4, WIDE)
  .key(F - 1, { pos: [1.05, 2.33, 3.95], look: [0.25, 1.3, 0], fov: 42 });

// key tracks: [frame, value]; a value may be a function of the frame (the hand following the knob or the plug)
function track(keys, f) {
  const val = (v) => (typeof v === 'function' ? v(f) : v);
  if (f <= keys[0][0]) return val(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) { const [f0, a] = keys[i], [f1, b] = keys[i + 1];
    if (f < f1) { const u = ease((f - f0) / (f1 - f0)), A = val(a), B = val(b); return Array.isArray(A) ? A.map((x, j) => x + (B[j] - x) * u) : A + (B - A) * u; } }
  return val(keys.at(-1)[1]);
}
// lever: 0 = up, 1 = held down
const LEVER = [[0, 0], [8, 1], [12, 1], [15, 0], [HOLD - 6, 0], [HOLD, 1], [LIFT, 1], [LIFT + 30, 0.7], [PULL - 1, 0.7], [PULL + 2, 0],
  [LEV, 0], [STAYS, 1], [POP, 1], [POP + 3, 0]];
const knobY = (f) => KNOB_UP + (KNOB_DOWN - KNOB_UP) * track(LEVER, f);
const K = (f) => [TOASTER[0] + 0.5, TOASTER[1] + knobY(f) + 0.025, 0];              // hand pressing the knob
const ABOVE = [0.52, 1.57, 0.02], AWAY = [0.66, 1.62, 0.14], REST = [0.85, 1.005, 0.35];
const PLUGT = [[0, PLUG0], [WITH, PLUG0], [PLUG, [0.92, 1.32, -0.45]], [IN, SOCKET]];
const P = (f) => { const p = track(PLUGT, f); return [p[0] - 0.02, p[1] + 0.05, p[2]]; };   // hand gripping the plug top
const HAND = [[0, K], [12, K], [16, [0.72, 1.28, 0.18]], [34, REST], [HOLD - 18, REST], [HOLD - 8, ABOVE], [HOLD, K], [PULL - 1, K], [PULL + 6, AWAY], [PULL + 24, REST],
  [WITH - 20, REST], [WITH - 4, P], [IN + 6, P], [LEV - 8, ABOVE], [LEV, K], [DOWN2, K], [DOWN2 + 8, AWAY], [DOWN2 + 26, REST]];
const jump = (f, f0, h) => (f < f0 || f > f0 + 16 ? 0 : h * 4 * ((f - f0) / 16) * (1 - (f - f0) / 16));

const RAW = new THREE.Color('#ecc995'), GOLD = new THREE.Color('#d48a3a'), CR0 = new THREE.Color('#a5552c'), CR1 = new THREE.Color('#8a4220');
let toaster, plug, hand;
export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: POP + 8,
  async build(ctx) {
    const { scene } = ctx;
    buildKitchen(scene);
    toaster = buildToaster(scene); plug = buildPlug(scene); hand = buildHand(scene);
    lightDiorama(ctx, { keyDir: [-3, 6, 4], size: 3 });   // after everything is added: every mesh casts and receives shadows
    toaster.halo.castShadow = false;
    plan.render = tiltShift(ctx, { focus: 0.45, amount: 2.2 });
    const T = toaster;
    return [{
      update(t, f) {
        const sf = stepped(t) * 30;   // stop-motion frame for props and the hand
        const ky = knobY(sf);
        T.carriage.position.y = ky;
        const hop = jump(sf, 15, 0.1) + jump(sf, PULL + 1, 0.3) + jump(sf, POP + 1, 0.35);
        T.bread.forEach((b) => { b.position.y = ky + 0.2 + hop; });
        T.spring.geometry = springGeo(0.53 - (ky + 0.0125));
        plug.place(track(PLUGT, sf));
        hand.place(track(HAND, sf));
        hand.hand.visible = hand.arm.visible = !(f >= PULL + 6 && f < WITH + 4);   // a clean spring cutaway: the child is out of it

        // power: on once the lever is down with the plug in; the timer fills, then cuts it
        const on = ease((sf - STAYS) / 6) * (1 - ease((sf - CUTS) / (MAG - CUTS)));
        const heat = ease((sf - STAYS) / 45) * (1 - ease((sf - CUTS) / 20));
        T.magMat.emissiveIntensity = 1.6 * on; T.halo.material.opacity = 0.55 * on;
        T.wireMat.emissiveIntensity = 1.8 * heat; T.slotMat.emissiveIntensity = 1.2 * heat; T.glow.intensity = 0.9 * heat;
        const tp = clamp((sf - STAYS) / (CUTS - STAYS)), lit = sf >= STAYS ? Math.floor(tp * 12 + 1e-6) : 0;
        T.beads.forEach((b, i) => { b.material.emissiveIntensity = i < lit ? 2 : 0; });
        T.pointer.rotation.z = -tp * Math.PI * 2;
        const g = clamp((sf - STAYS - 10) / (CUTS + 40 - STAYS));
        T.crumb.color.copy(RAW).lerp(GOLD, g); T.crust.color.copy(CR0).lerp(CR1, g);
        // cutaway: the shell turns see-through in shots 1 (spring), 3 (magnet) and 5 (timer)
        const see = Math.max(win(f, HID - 12, WITH - 1, 12, 5), win(f, S3, S4), win(f, S5 - 12, MAG, 12, 24));
        T.shell.opacity = 1 - 0.9 * see; T.shell.depthWrite = see < 0.5;
        T.body.visible = !(f >= S5 + 2 && f < MAG);   // timer shot: no shell film between the lens and the dial
      },
    }];
  },
};
