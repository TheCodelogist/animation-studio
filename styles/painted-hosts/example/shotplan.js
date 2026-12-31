// WHY AN ICE CUBE CRACKS (about 30 s): wide on the evening kitchen counter - a snap, the host jumps back; the glass is whole; push in to the
// cracked cube; empty air above it ("Nothing hit it", the crack replayed); dissolve to the giant cutaway cube in warm tea: heat arrows warm the
// outside, it swells, the blue centre stays small and shakes "no"; the crack splits it and sound rings spread; dissolve back to the first wide shot.
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';                                         // the voice is the timing master
import { createCharacter } from 'kit/character.js';
import { buildEnv, CUBE_K, H0, H1, CUBE_C } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 0.75 });
const FRAMES = caps.frames;
const W = (w, n = 0) => wordFrame(caps, w, n);
// every key on the frame its word is SPOKEN
const B = { glass0: W('glass'), snap: W('snap'), glass1: W('glass', 1), broke: W('broke'), ice: W('ice'), cube: W('cube'), nothing: W('Nothing'), hit: W('hit'), it2: W('it', 1),
  You: W('You'), warm: W('warm'), heats: W('heats'), outer: W('outer'), part: W('part', 1), gets: W('gets'), bigger: W('bigger'), Heat: W('Heat'), slowly: W('slowly'),
  cold: W('cold'), not2: W('not', 1), bigger2: W('bigger', 1), Ice: W('Ice', 2), bend: W('bend'), splits: W('splits'), snap2: W('snap', 1),
  The: W('glass', 2) - 10, fine: W('fine'), Only: W('Only'), cracked: W('cracked') };
B.crack = 6;                                                                // the snap itself: the crack runs in the first frames
B.pay = Math.floor(WORDS.at(-1).end * 30 + 1e-6) + 1;

// ---- camera: kitchen wide -> push to the cube -> air above it -> dissolve to the cutaway -> dissolve back to the same wide ----
const CK = [CUBE_K[0], CUBE_K[1], CUBE_K[2]], CC = [CUBE_C[0], CUBE_C[1], CUBE_C[2]];
const WIDE = { pos: [0.36, 1.22, 2.6], look: [0.26, 1.02, -0.7], fov: 50 };              // glass left of centre, host right, both whole
const camera = cameraPath({ ...WIDE, set: 'kitchen' })
  .key(B.glass0, { pos: [0.35, 1.21, 2.45], look: [0.25, 1.03, -0.7] })
  .key(B.snap, { pos: [0.33, 1.2, 2.25], look: [0.22, 1.04, -0.7], fov: 49 })
  .key(B.glass1, { pos: [0.28, 1.2, 1.95], look: [0.15, 1.06, -0.72], fov: 48 })           // the glass is whole: it glints
  .key(B.broke, { pos: [0.2, 1.2, 1.5], look: [0.06, 1.1, -0.75], fov: 46 })
  .key(B.ice, { pos: [0.05, 1.24, 0.15], look: CK, fov: 40 })                                // push in to the ice cube (lens kept 0.65 m+ off the glass)
  .key(B.cube, { pos: [0.03, 1.23, 0.0], look: CK, fov: 38 })
  // the whole glass with the cube in it, in the upper half (1 m tall frame at the glass, its foot on the frame centre), empty air above the rim
  .key(B.nothing, { pos: [0.0, 1.0, 0.7], look: [0, 0.91, -0.75], fov: 38 })
  .key(B.hit, { pos: [0.01, 1.0, 0.66], look: [0, 0.91, -0.75] })
  .key(B.it2, { pos: [0.03, 1.24, 0.0], look: CK })                                          // back down: the crack runs again
  .key(B.You, { pos: [0.025, 1.23, -0.03], look: CK })
  // dissolve: change of place (kitchen -> inside the drink, cutaway); no camera move can enter a cut-open cube
  .dissolve(10, { pos: [CC[0] + 0.1, 1.65, 3.6], look: [CC[0], 1.45, CC[2]], fov: 54, set: 'cut' })
  .key(B.warm, { pos: [CC[0] + 0.08, 1.63, 3.45], look: [CC[0], 1.46, CC[2]] })
  .key(B.heats, { pos: [CC[0] + 0.05, 1.6, 3.25], look: [CC[0], 1.48, CC[2]], fov: 52 })
  .key(B.outer, { pos: [CC[0] - 0.02, 1.58, 3.1], look: [CC[0], 1.5, CC[2]] })
  .key(B.bigger, { pos: [CC[0] + 0.04, 1.6, 3.0], look: [CC[0], 1.5, CC[2]], fov: 52 })
  .key(B.Heat, { pos: [CC[0] + 0.1, 1.62, 3.15], look: [CC[0], 1.5, CC[2]] })
  .key(B.cold, { pos: [CC[0] + 0.04, 1.52, 2.4], look: CC, fov: 44 })                        // in on the cold blue centre (2.4 m off the face)
  .key(B.bigger2, { pos: [CC[0] + 0.02, 1.51, 2.3], look: CC })
  .key(B.Ice, { pos: [CC[0] + 0.12, 1.56, 2.8], look: CC, fov: 48 })
  .key(B.splits, { pos: [CC[0] + 0.06, 1.52, 2.6], look: CC, fov: 46 })
  .key(B.snap2, { pos: [CC[0] + 0.12, 1.64, 3.5], look: [CC[0], 1.48, CC[2]], fov: 54 })     // back out: the rings spread
  .key(B.The, { pos: [CC[0] + 0.15, 1.66, 3.75], look: [CC[0], 1.47, CC[2]] })
  // dissolve: back to the kitchen (change of place), the bookend wide shot of frame 0
  .dissolve(10, { pos: [0.46, 1.27, 3.0], look: [0.28, 1.02, -0.7], fov: 50, set: 'kitchen' })
  .key(B.fine, { pos: [0.38, 1.23, 2.7], look: WIDE.look })
  .key(B.Only, { pos: [0.33, 1.21, 2.35], look: [0.2, 1.05, -0.72], fov: 49 })
  .key(B.cracked, { pos: [0.3, 1.2, 2.15], look: [0.17, 1.06, -0.72], fov: 48 })
  .key(FRAMES - 1, { pos: [0.34, 1.21, 2.45], look: [0.22, 1.04, -0.72], fov: 50 })
  .kick(B.crack, [0, 8]).kick(B.it2, [0, 5]).kick(B.splits, [0, 10], 3).kick(B.snap2, [6, 0]).kick(B.pay, [0, 8], 3);

// ---- host poses ----
const WIDEARMS = { handL: [-0.6, -0.12], handR: [0.6, -0.12], elbowL: -1, elbowR: 1, footL: [-0.45, 0], footR: [0.45, 0] };

let env;
export const plan = {
  world: 'painted',
  frames: FRAMES, camera, captions: caps, payoff: B.pay,
  async build(ctx) {
    env = buildEnv(ctx, B);
    const host = createCharacter({ outfit: { top: '#2f6fd0', bottom: '#273a7e', pockets: true, buttons: true }, hair: '#3b2a4a', headSize: 0.45, sun: env.world.sunArray, shadow: '#2c3478' });
    host.timeline([
      { f: 0, pos: H0, pose: 'leanIn', facing: 'left', expr: 'focus' },                                       // leaning in at the glass
      { f: B.crack, pos: H0, pose: 'startle', expr: 'shock', ease: 2, pop: true },                            // SNAP: he jumps back
      { f: B.crack + 8, pos: H1, move: 'smooth' },
      { f: B.snap, expr: ['wide', 'teeth', 'worry'], mark: 'sweat', pop: true },
      { f: B.glass1, pose: 'point', expr: 'focus', mark: null, ease: 5 },                                    // the glass: whole
      { f: B.broke, pose: 'shrug', expr: 'smirk', ease: 4, pop: true },                                      // ...not what broke
      { f: B.ice, pose: 'point', expr: ['wide', 'o', 'raised'], ease: 4, pop: true },
      { f: B.nothing, pose: 'shrug', expr: ['wide', 'o', 'raised'], ease: 4 },
      { f: B.You + 5, visible: false, pose: 'point', expr: 'smug' },                                         // mid-dissolve: the cutaway is a diagram place, no host (he and his shadow cluttered the frame edge)
      { f: B.heats, expr: 'grin', pop: true },
      { f: B.bigger, pose: WIDEARMS, expr: 'joy', ease: 4, pop: true },                                      // it gets bigger
      { f: B.Heat, pose: 'akimbo', expr: 'smug', ease: 5 },
      { f: B.cold, pose: 'point', expr: ['wide', 'smile', 'raised'], ease: 4, pop: true },
      { f: B.not2, expr: 'smirk', pop: true },
      { f: B.Ice, pose: 'akimbo', expr: 'focus', ease: 5 },
      { f: B.splits, pose: 'startle', expr: 'shock', mark: 'sweat', ease: 2, pop: true },                     // it splits
      { f: B.snap2, pose: 'handsOnHead', expr: ['wide', 'teeth', 'worry'], ease: 3, pop: true },
      { f: B.The + 5, visible: true, pose: 'stand', expr: 'worry', mark: null },                     // mid-dissolve: back at the counter
      { f: B.fine, pose: 'stand', expr: ['closed', 'smile', ''], mark: 'breath', pop: true },                 // relieved sigh
      { f: B.Only, pose: 'point', expr: 'grin', mark: null, ease: 4 },
      { f: B.pay, pose: WIDEARMS, expr: 'laugh', ease: 3, pop: true },
      { f: B.pay + 9, expr: 'joy' },
    ]);
    ctx.scene.add(host.object);
    return [env.world, ...env.mods, host];
  },
};
