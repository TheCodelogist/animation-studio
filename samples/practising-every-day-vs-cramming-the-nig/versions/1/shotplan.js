// Practising every day vs cramming the night before - "versus" style. The picture is flat 2D line-art drawn on the overlay
// (env.js, with its own 2D cuts and push-ins); the 3D camera only drifts over an empty black stage so the kit's lint holds.
// No captions: the versus style reads as a thumbnail with few words (labels, counters, calendar).
import { cameraPath } from 'kit/camera.js';
import { WORDS } from './words.js';
import { makeTimeline, createVersus } from './env.js';

const fps = 30, T = makeTimeline(WORDS);
const frames = Math.ceil((T.end + 1) * fps);
const camera = cameraPath({ pos: [0, 0, 6], look: [0, 0, 0], fov: 40 }).drift(frames, { by: [0.3, 0, 0] });

export const plan = {
  world: 'painted', fps, frames, camera, captions: [],
  payoff: Math.round((T.be + 0.9) * fps),                                    // YOU lands on the friend's desk
  async build(ctx) {
    ctx.scene.background = new ctx.THREE.Color('#000');
    return [await createVersus(ctx, T)];
  },
};
