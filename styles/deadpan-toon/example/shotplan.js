import { captionsFromWords, wordFrame } from 'kit/captions.js';
import {
  createToon,
  cuts,
  sets,
  studio,
  beat,
  ease,
  journey,
  hand,
  line,
  oval,
  rect,
  ink,
  sparkle,
} from 'styles/deadpan-toon/toon.js';
import { WORDS } from './words.js';
import { createPip } from 'styles/deadpan-toon/pip.js';
import { crew, pier, cameraBody, gull } from './env.js';

const captions = captionsFromWords(WORDS, {
    tail: 0.85,
    chunks:
      'You want|one good picture|of the|pier crew.|You set|the timer|for thirteen seconds.|You run|back into|the picture.|Everyone looks|at the camera.|For once,|nobody blinks.|Not even|the surprise guest.|And you get|a perfect|close-up of|a seagull.'.split(
        '|',
      ),
  }),
  frames = captions.frames,
  w = (s) => wordFrame(captions, s);
const starts = [
  0,
  wordFrame(captions, 'You', 1),
  wordFrame(captions, 'You', 2),
  w('Everyone'),
  wordFrame(captions, 'for', 1),
  w('Not'),
  w('And'),
];
const camera = cuts(starts, frames, [
  (u) => [-0.4 + 0.22 * u, 2.02, 2.57 - 0.51 * u, 0, -0.1 + 0.12 * u],
  (u) => [-0.04, 1.76, 0.96 - 0.1 * u, 0, 0.08 - 0.11 * u],
  (u) => [-6.8 + 7.33 * (0.75 * ease(u, -0.13, 0.92) + 0.25 * ease(u, 0.4, 0.8)), 1.55, 4.85 - 0.65 * u, 0, 0.12 - 0.2 * u, 0.07],
  (u) => [0.8 - 0.07 * u, 1.48, 5.05 - 0.14 * u, 0, 0.04 - 0.08 * u],
  (u) => [-0.12 + 0.15 * u, 2.33, 1.87 - 0.4 * u, 0],
  (u) => [0.83 - 0.11 * u, 1.66, 4.73 - 0.35 * u, 0],
  (u) => [0, 1.85 + 0.15 * ease(u, 0.25, 0.55), 2.64 - 0.69 * ease(u, 0.26, 0.71) - 0.08 * u, 0, 0.04 - 0.08 * u],
]);

export const plan = {
  world: 'painted',
  frames,
  captions,
  camera,
  sets: sets(starts),
  payoff: w('seagull'),
  build(ctx) {
    const draw = studio(ctx, plan),
      sea = pier(ctx.scene),
      cast = [createPip(), ...crew.slice(1).map(createToon)];
    return [
      {
        update(t, f, cam, set) {
          const n = +set.slice(1),
            q = f - starts[n],
            snap = w('perfect');
          sea(t);
          draw(cam, f, 'sea', [4, 11, 0.35, 0.7, 6, 1 + 3 * ease(q, 18, 48), 6][n], (s) => {
            if (n === 0) {
              const up = beat(q, 9, 18),
                check = beat(q, 49, 18),
                turn = beat(q, 77);
              cast[0](s, [0, 0, 0], {
                face: q < 50 ? 'pleased' : 'doubtful',
                turn: 0.45 - 0.5 * up - 0.78 * check + 0.92 * turn,
                tilt: 0.12 - 0.16 * up + 0.16 * check,
                nod: 0.8 * up - 0.8 * turn,
                look: -check + turn,
                sway: Math.sin(q * 0.22),
                left: {
                  x: -96 + 3 * up,
                  y: 86 - 22 * up,
                  grip: 'camera',
                  angle: -0.08,
                  prop(g, w) {
                    g.save();
                    g.translate(-30, 0);
                    cameraBody(g, w, 0, false);
                    g.restore();
                  },
                },
                right: { lifted: true, x: 55 + 19 * check, y: 128 - 74 * check, angle: -2.3 * check },
              });
            } else if (n === 1) {
              const press = ease(q, 15, 20) - ease(q, 26, 32),
                touch = ease(q, 0, 13) - ease(q, 30, 44);
              s.cel([0, 1.7, 0], 1.12, (g, w) => {
                rect(g, -7, 18, 14, 20, 3, '#494568', w);
                cameraBody(g, w, press, q > 35 && Math.floor((q - 36) / 8) % 2 === 0);
                g.save();
                g.translate(-25, -80 + 31.3 * touch + press * 4);
                g.rotate(-0.62);
                line(
                  g,
                  [
                    [-60, -40],
                    [0, 0],
                  ],
                  25,
                  ink,
                );
                line(
                  g,
                  [
                    [-60, -40],
                    [0, 0],
                  ],
                  23,
                  crew[0].top,
                );
                line(
                  g,
                  [
                    [-59, -43],
                    [-12, -12],
                  ],
                  4,
                  '#ff8770',
                );
                line(
                  g,
                  [
                    [-15, -21],
                    [-25, -6],
                  ],
                  9,
                  ink,
                );
                line(
                  g,
                  [
                    [-15, -21],
                    [-25, -6],
                  ],
                  7,
                  crew[0].trim,
                );
                hand(g, w, crew[0], 'point');
                g.restore();
                for (let j = 0; j < 3; j++) if (q > 35) sparkle(g, 34 + j * 6, -14 + 10 * j, 5 * Math.abs(Math.sin(q * 0.17 + j)));
              });
            } else if (n < 6) {
              const surprise = n === 5 ? beat(q, 20) : 0,
                prep = n === 3 ? beat(q, 13) : n > 3 ? 1 : 0;
              const route = journey([-9.15, 0], [0, 0], n === 2 ? Math.min(1, (q + 14) / 79) : 1, 1, true),
                run = route.x < 0;
              const brake = n === 2 ? ease(q, 60, 70) : 1;
              const squash = n === 2 ? beat(q, 64, 10) - beat(q, 74, 12) : 0;
              cast[0](s, [route.x, 0, 0], {
                ...(run ? { ...route.pose, direction: 1 } : {}),
                lean: 41 * (1 - brake) - 6 * squash + 3 * prep,
                tilt: run ? -0.06 : -0.07 * prep + 0.17 * surprise,
                turn: n === 2 ? 0.87 * (1 - brake) : n === 4 ? 0.8 - 0.8 * beat(q, 17) : -0.11,
                look: n === 4 && q < 15 ? 1 : 0,
                sway: Math.sin(t * 11) * (run ? 1 : 0.36),
                nod: surprise,
                blink: n >= 3 ? false : undefined,
                face: run ? 'ready' : surprise > 0.4 ? 'alarm' : n === 4 && q > 22 ? 'dry' : 'pleased',
                ...(run
                  ? {}
                  : { bob: squash * 14, right: { x: 56 - 29 * prep, y: 129 - 33 * prep, kind: 'fist', angle: -1.16 * prep } }),
              });
              for (const [i, x] of [
                [1, 1.73],
                [2, 3.73],
                [3, -2.03],
              ]) {
                const wave = Math.sin(t * 7 + i),
                  cheer = n === 3 ? beat(q, 9 + i * 3) : n === 4 ? 1 - ease(q, 0, 13) : 0;
                cast[i](s, [x, 0, i === 3 ? -1.85 : 0], {
                  face: surprise > 0.4 ? 'alarm' : cheer > 0.4 && q < 38 && n === 3 ? 'laugh' : 'bright',
                  turn: (n === 2 && i === 3 ? -0.6 + 1.26 * beat(q, 45) : -0.55) * (1 - prep) + surprise * (-0.32 * x),
                  tilt: wave * 0.06 + 0.14 * surprise,
                  lean: -x * prep * 3,
                  sway: wave,
                  nod: surprise,
                  blink: n >= 3 ? false : undefined,
                  [i === 3 ? 'left' : 'right']: {
                    x: (i === 3 ? -1 : 1) * (59 + wave * 5 + cheer * 11),
                    lifted: true,
                    y: -110 - 103 * cheer + wave * 6,
                    angle: (i === 3 ? 1 : -1) * cheer * (2.68 + 0.48 * wave),
                  },
                });
              }
              if (n === 5)
                s.cel(
                  [2.3 - 1.51 * ease(q, 0, 36), 3.21 - 1.47 * ease(q, 0, 36) + 0.06 * Math.sin(t * 9), 1.3],
                  0.8 + 1.15 * ease(q, 8, 47),
                  (g, w) => gull(g, w, f, 1, 1 - 0.6 * ease(q, 14, 32)),
                );
            } else {
              const land = beat(q, 4, 25),
                flash = 1 - ease(f, snap, snap + 8),
                up = beat(f, snap, 26);
              if (f < snap) {
                s.cel([0, 1.87, 0], 2.72, (g, w) => {
                  g.rotate(0.23 * (1 - land));
                  g.translate(0, 4 * (1 - land));
                  gull(g, w, f, 1);
                });
              } else {
                const glance = beat(f, snap + 42, 13);
                cast[0](s, [0.63, 0, 0], {
                  face: f < snap + 14 ? 'alarm' : 'dry',
                  tilt: -0.12 * up + 0.14 * glance,
                  turn: -0.68 + 0.57 * glance,
                  nod: 0.38 - 0.54 * glance,
                  blink: f >= snap + 39 && f < snap + 42,
                  left: {
                    x: -85 - 6 * up,
                    y: 104 - 34 * up,
                    grip: 'card',
                    angle: 0.17 - 0.27 * up,
                    prop(g, w) {
                      g.save();
                      g.translate(-58, -31);
                      g.scale(0.56, 0.56);
                      rect(g, -104, -72, 208, 151, 2, '#fff8ea', w);
                      rect(g, -97, -65, 194, 125, 0, '#67ccff');
                      oval(g, 53, -35, 18, 18, '#fff8b3');
                      g.scale(1.31, 1.31);
                      gull(g, w, f, 0);
                      if (up > 0.98) sparkle(g, 68, -44, 9 * Math.abs(Math.sin(q * 0.13)));
                      g.restore();
                    },
                  },
                });
                if (flash > 0) s.cel([0, 2, 0.4], 1, (g) => rect(g, -320, -300, 640, 600, 0, `rgba(255,255,244,${flash})`));
              }
            }
          });
        },
      },
    ];
  },
};
