// A barista explains why the lid matters: she talks with her hands, reaches for the cup, then lifts it with the lid on.
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords } from 'kit/captions.js';
import { createPhoto } from 'kit/photo.js';
import { createPerson } from 'kit/people.js';
import { track } from 'kit/direction.js';
import maya from 'kit/people/maya.js';
import { WORDS } from './words.js';
import { cafe, paperCup, steam, TOP, CUP } from './env.js';

const captions = captionsFromWords(WORDS, { tail: 1 }), frames = captions.frames;
const at = (i) => Math.round(WORDS[i].start * 30);                 // the frame a word starts on
const CLOSE = at(8) - 6, END = at(19) - 6, STEAM = at(14);
const CUP_AT = [-0.13, TOP + CUP / 2, 0.3];                         // in reach of her right hand, on the left of the picture
const camera = cameraPath({ pos: [0.42, 1.5, 2.55], look: [0, 1.3, 0], fov: 33 })
  .key(CLOSE, { pos: [0.28, 1.5, 2.2], look: [0, 1.3, 0], fov: 33 })
  .dissolve(8, { pos: [-0.38, 1.32, 1.0], look: [-0.12, 1.07, 0.3], fov: 28 })
  .key(END, { pos: [-0.28, 1.29, 0.92], look: [-0.12, 1.08, 0.3], fov: 28 })
  .dissolve(8, { pos: [0.3, 1.5, 1.75], look: [-0.02, 1.36, 0], fov: 33 })
  .key(frames - 1, { pos: [0.26, 1.5, 1.68], look: [-0.02, 1.36, 0], fov: 33 });

export const plan = {
  world: 'painted', frames, camera, captions,
  direction: { events: [
    { id: 'reach', subject: 'cup', from: STEAM, to: STEAM + 24, contact: STEAM + 18, sound: { at: 'contact', name: 'paper cup grab', seconds: 0.6 } },
    { id: 'lift', subject: 'cup', from: at(21), to: at(21) + 26 },
  ] },
  async build(ctx) {
    const photo = await createPhoto(ctx, { background: '#1d3b40', key: [-1.9, 3.1, 2.6], target: [0, 1.1, 0], area: 1.6, aperture: 0.009 });
    plan.render = photo.render;
    await cafe(ctx.scene);
    const { cup, lid } = paperCup(ctx.scene); photo.focusOn(cup);
    const lift = track([{ frame: at(21), value: [0, 0, 0] }, { frame: at(21) + 26, value: [-0.03, 0.26, -0.02], ease: 'settle' }]);
    const props = { update(t, frame) {                               // the cup moves; her hand follows it (hold)
      const d = lift.at(frame); cup.position.set(CUP_AT[0] + d[0], CUP_AT[1] + d[1], CUP_AT[2] + d[2]); cup.rotation.z = d[1] * 0.35;
      lid.visible = frame >= END; } };
    const puffs = steam(ctx.scene, cup, (f) => (f < END ? 1 : 0));

    const host = await createPerson({ scene: ctx.scene, photo, who: maya, name: 'maya', at: [0, 0, 0] });
    host.play('talk', { from: 0, offset: 4.6 }).play('idle', { from: CLOSE - 4, fade: 14 })
      .hold({ hand: 'right', on: cup, grip: 'cup', from: STEAM, contact: STEAM + 18 })
      .look('camera').look(cup, { from: CLOSE, fade: 10 }).look('camera', { from: END - 10 })
      .mood('happy', { from: at(21) }).say(WORDS);
    return [props, puffs, host, photo];
  },
};
