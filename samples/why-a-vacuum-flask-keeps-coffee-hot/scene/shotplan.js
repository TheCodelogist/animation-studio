// Why a vacuum flask keeps coffee hot - seen through a thermal camera.
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords } from 'kit/captions.js';
import { WORDS } from './words.js';
import { createThermal } from './thermal.js';
import { buildKitchen, buildCutaway } from './env.js';

const captions = captionsFromWords(WORDS, { tail: 1.0 });
// first frame of each of the 7 sentences: [0, Heat, This, So, But, The, So]
const starts = [0, ...WORDS.flatMap((w, i) => (i && /[.!?]$/.test(WORDS[i - 1].word) ? [Math.round(w.start * 30)] : []))];
const [, S1, S2, S3, S4, S5, S6] = starts, END = captions.frames;
const T = { starts, air: Math.round(WORDS.find((w) => w.word === 'almost').start * 30) };

// kitchen coordinates are x10 (the set is scaled up, see env.js)
const HOME = { pos: [-0.3, 2.0, 11], look: [-0.3, 1.4, 0], fov: 40 };
const camera = cameraPath({ ...HOME, set: 'kitchen' })
  .key(S1, { pos: [-0.3, 1.85, 9.6], look: [-0.3, 1.35, 0] })                                      // both bottles filled, slow push
  .dissolve(12, { pos: [-1.2, 1.6, 4.4], look: [-1.45, 0.65, 0], fov: 40, set: 'kitchen' })         // the open cup leaking heat
  .key(S2, { pos: [-1.35, 1.5, 3.6], look: [-1.45, 0.65, 0] })
  .dissolve(12, { pos: [-0.72, 0.5, 4.8], look: [-0.72, 0.5, 0], fov: 40, set: 'cutaway' })        // push into the double wall
  .key(S3, { pos: [-0.72, 0.5, 3.8], look: [-0.72, 0.5, 0] })
  .key(S3 + 45, { pos: [0, 0.45, 7.6], look: [0, 0.45, 0] })                                       // both flasks: arrows stop at the gaps
  .key(S4, { pos: [0, 0.45, 8.2], look: [0, 0.45, 0] })
  .key(S4 + 40, { pos: [-0.68, 0.5, 3.1], look: [-0.66, 0.5, 0] })                                 // waves cross the gap
  .key(S5, { pos: [-0.68, 0.5, 2.7], look: [-0.66, 0.5, 0] })
  .key(S6, { pos: [-0.68, 0.5, 2.3], look: [-0.66, 0.5, 0] })                                      // and bounce off the shiny walls
  .dissolve(12, { ...HOME, set: 'kitchen' })                                                       // bookend: frame 0
  .key(END, { pos: [-0.3, 2.1, 12.2], look: [-0.3, 1.4, 0] });

let thermal;
export const plan = {
  world: 'painted',
  frames: END,
  camera,
  captions,
  payoff: Math.round(WORDS.at(-1).start * 30),
  render: (r, scene, cam) => thermal.render(r, scene, cam),
  async build(ctx) {
    thermal = createThermal(ctx);
    const kitchen = buildKitchen(T), cutaway = buildCutaway(T);
    ctx.sets.kitchen = kitchen.group; ctx.sets.cutaway = cutaway.group;
    ctx.scene.add(kitchen.group, cutaway.group);
    return [thermal, { update: (t, f) => kitchen.update(t, f) }, { update: (t, f) => cutaway.update(t, f) }];
  },
};
