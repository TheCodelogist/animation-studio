// How a canal lock lifts a boat - clean-line comic. Camera holds like a panel, then moves (one continuous path).
//   "This dog is sleeping at the bottom of a lock."            close on the dog asleep, deep in the chamber (hold), pull back
//   "Soon it will be about two metres higher."                 wide: high walls, the higher canal; a 2 M dimension line
//   "The engine is off, and the lock has no pump."             stern close (ENGINE OFF), pan along bare walls (NO PUMP)
//   "So the owner turns a handle at the top end of the lock."  pan up to the owner winding the paddle post
//   "Water from the higher canal flows in, and the boat rises." wide cut-away: jets pour in, the boat rises
//   "But the higher water pushes the top gates shut."          high on the top gates: arrows press them, shrinking
//   "When both water levels are the same, ..."                 split panel: BEFORE (low) / NOW (level)
//   "... the owner opens the gates."                           the owner pushes the beam, the gates swing open
//   "The dog wakes, about two metres higher."                  bookend of frame 0, two metres up: the dog wakes
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { buildLock, D } from './env.js';
import { createInk, captionBox, letters, gutters } from './look.js';

const caps = captionsFromWords(WORDS, { tail: 1.0 });
const F = caps.frames, W = (w, n = 0) => wordFrame(caps, w, n);
const T = {
  dim0: W('two') - 8, dim1: W('engine') - 12,
  turn0: W('turns'), turn1: W('turns') + 85, flow0: W('turns') + 15, flow1: W('same') - 10,
  arr0: W('But') + 4, arr1: W('When') - 2, split0: W('When') - 1, split1: W('owner', 1) - 2,
  walk0: W('When') + 6, walk1: W('owner', 1) - 4, open0: W('owner', 1) + 2, open1: W('opens') + 40,
  wake: W('wakes'), payoff: W('wakes') + 29,
};

const K = [   // [frame, pos, look, fov]
  [0, [-2.9, -0.3, 2.9], [-0.7, -1.15, 0], 34],
  [36, [-2.9, -0.3, 2.9], [-0.7, -1.15, 0], 34],          // panel hold on the sleeping dog
  [80, [-1.2, 0.2, 9.5], [-0.4, -1.0, 0], 36],            // pull back, still on the dog
  [130, [3.6, 2.2, 23], [3.6, -0.2, 0], 42],              // pulled back: walls, gates, the higher canal
  [164, [3.6, 2.15, 22.4], [3.65, -0.2, 0], 42],
  [206, [3.3, 2.0, 21.2], [3.8, -0.3, 0], 42],
  [242, [-2.6, -1.1, 3.3], [-5.0, -1.95, 0], 34],         // the stern: engine off
  [258, [-2.45, -1.12, 3.25], [-4.9, -1.95, 0], 34],
  [300, [6.0, -1.0, 4.5], [7.2, -1.8, -1.2], 40],         // along the bare walls to the top end (under the near gate beam)
  [348, [-2.0, 3.6, -0.7], [8.0, 0.2, -0.7], 43],         // side-view panel: owner whole on the left third, gates + paddle post large in the middle, water below
  [455, [-1.8, 3.55, -0.7], [8.0, 0.2, -0.7], 43],
  [505, [3.2, 1.6, 21], [3.4, -0.4, 0], 42],              // cut-away: water pours in
  [590, [3.2, 2.2, 20.5], [3.5, 0.1, 0], 42],             // ... and the boat rises
  [628, [12.5, 3.4, 0.5], [7.2, -0.6, -0.6], 48],         // the top gates from upstream (cut face kept out of frame)
  [680, [11.9, 3.1, 0.4], [7.2, -0.6, -0.6], 48],
  [713, [2.9, -1.4, 19], [2.9, -1.8, 0], 44],             // split panel view: dog, boat and gates in each panel, above the captions
  [800, [3.0, -1.35, 18.5], [2.95, -1.8, 0], 44],
  [836, [2.6, 3.8, 6.5], [5.6, 0, -2.4], 50],             // owner pushes the beam
  [856, [2.75, 3.7, 6.3], [5.6, 0, -2.4], 50],
  [905, [-4.6, 2.3, 4.6], [-0.6, 0.9, 0], 38],            // bookend, two metres up: the whole dog on the roof, waking
  [F, [-4.4, 2.25, 4.4], [-0.6, 0.92, 0], 37],
];
const cam = cameraPath({ pos: K[0][1], look: K[0][2], fov: K[0][3] });
for (const [f, pos, look, fov] of K.slice(1)) cam.key(f, { pos, look, fov });

let lock, ink, g, curF = 0;
const v = new THREE.Vector3();
const splitAt = (f) => f >= T.split0 && f < T.split1;
const px = (p, camera, FW, FH) => { v.set(...p).project(camera); return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? [(v.x + 1) / 2 * FW, (1 - v.y) / 2 * FH] : null; };

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: T.payoff,
  async build({ scene, renderer, overlay, W: FW, H: FH }) {
    lock = buildLock(scene, T);
    ink = createInk(renderer, FW, FH);
    g = overlay.getContext('2d');
    return [{
      update(t, frame, camera) {
        const f = frame; curF = f; lock.pose(f);
        if (splitAt(f)) {
          gutters(g, FW, FH);
          captionBox(g, 'BEFORE', 170, 80, 42); captionBox(g, 'NOW', 130, FH / 2 + 80, 42);
          return;
        }
        if (f >= T.dim0 && f < T.dim1) { const p = px(lock.dimMid, camera, FW, FH); if (p) captionBox(g, '2 M', p[0] - 95, p[1], 40); }
        if (f >= W('engine') && f < W('and') + 2) captionBox(g, 'ENGINE OFF', FW / 2, 230);
        if (f >= W('no') && f < W('So')) captionBox(g, 'NO PUMP', FW / 2, 230);
        if (f >= W('about', 1)) captionBox(g, '+2 M', FW / 2, 230, 52);
        const head = lock.dogHead.getWorldPosition(new THREE.Vector3()), near = head.distanceTo(camera.position) < 12, hp = near && px([head.x, head.y + 0.3, head.z], camera, FW, FH);   // a point above the head, so the marks clear it
        if (hp && f < T.wake) for (let i = 0; i < 3; i++) { const ph = (t * 0.5 + i / 3) % 1; letters(g, 'z', hp[0] - 20 - ph * 50, hp[1] - 20 - ph * 140, 30 + ph * 26); }
        if (hp && f >= T.wake && f < T.wake + 26) letters(g, '!', hp[0], hp[1] - 40, 84);
      },
    }];
  },
  // the clean-line pass; during the split, two panels of the same camera: the low water then, the water now
  render(renderer, scene, camera) {
    if (splitAt(curF)) ink.render(scene, camera, [{ y: 0.5, h: 0.5, before: () => lock.pose(curF, { level: D }) }, { y: 0, h: 0.5, before: () => lock.pose(curF) }]);
    else ink.render(scene, camera);
  },
};
