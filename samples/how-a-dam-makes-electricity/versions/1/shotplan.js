// How a dam makes electricity - voxel valley at winter dusk. Shots (word-timed):
//  A  0-202   three-quarter over the dam: water pours over the crest past a still turbine; on "through" the deep gate preview-opens and the turbine turns
//  B  202-350 downstream over the town: windows flicker and fade ("the town needs more electricity")
//  C  350-588 the cut face, square on: more water over the top, the turbine stays still; push in as the deep gate slides open
//  D  588-863 follow the water down the penstock to the turbine, magnets turning inside the copper coils, then along the tailrace to the river
//  E  863-end back on the opening shot: no spill, water leaves at the base, every window lit
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { buildWorld } from './env.js';

const captions = captionsFromWords(WORDS, { tail: 1.0 });
const f = (w, n = 0) => wordFrame(captions, w, n);
const OPEN = { pos: [10.4, 11.2, 17.4], look: [0.4, 1.4, 2.4], fov: 57 };   // wide enough for the town (left) and the cut turbine hall (right)

const camera = cameraPath(OPEN)
  .key(113, { pos: [11.0, 10.6, 16.2], look: [1.0, 1.5, 2.2] })
  .key(f('On'), { pos: [11.6, 9.8, 15.0], look: [1.8, 1.5, 2.0] })
  .dissolve(12, { pos: [2.6, 3.6, 13.4], look: [-0.4, 1.0, 5.0], fov: 50 })
  .key(f('So'), { pos: [4.4, 3.2, 12.8], look: [0.2, 1.2, 4.6] })
  .dissolve(12, { pos: [14.2, 3.6, 1.6], look: [4.8, 2.4, 1.2], fov: 58 })
  .key(500, { pos: [12.4, 3.4, 0.4], look: [4.6, 2.6, -0.4] })           // the gate side comes into frame on "A gate"
  .key(560, { pos: [14.4, 2.9, 0.5], look: [4.4, 2.3, 0.4] })            // side cut-away: lake, gate, whole penstock and turbine in one frame
  .key(660, { pos: [14.0, 2.6, 0.9], look: [4.4, 2.1, 0.8] })            // slow drift while the water slides down the pipe
  .key(705, { pos: [11.6, 1.9, 1.8], look: [4.2, 1.5, 1.6] })            // the turbine
  .key(765, { pos: [9.8, 1.6, 2.4], look: [4.0, 1.4, 2.2] })             // magnets inside the copper coils
  .key(815, { pos: [10.2, 1.0, 3.4], look: [4.4, 0.0, 3.4] })            // tailrace
  .key(f('It', 2), { pos: [9.4, 0.8, 5.4], look: [4.6, -0.2, 4.6] })        // out into the river
  .dissolve(12, OPEN)
  .key(captions.frames, { pos: [9.0, 10.6, 17.6], look: [0.0, 1.3, 3.0] });

export const plan = {
  frames: captions.frames,
  captions,
  camera,
  look: 'golden',
  payoff: f('lit'),
  build: async (ctx) => buildWorld(ctx),
};
