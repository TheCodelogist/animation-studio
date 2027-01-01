import { movie, createHero, ease, oval, quay, run, snap, chalk, glow, glint, place, path, burst, frond } from 'styles/ink-hero/ink.js';
import { WORDS } from './words.js';
import { beacon, boat, rocks, slam, surf } from './env.js';

const vela = createHero();
function lens({ i, n, u }) {
  const whip = ease(u, 0.88, 1);
  return {
    night: true,
    ...[
      { x: -6 - 43 * ease(u), y: 6, h: 408 - 159 * ease(u), roll: 0.08 - 0.11 * u, blur: 4, sea: 0.8 },
      { x: -24 + 126 * u + 130 * whip, y: -54, h: 260 + 235 * u, roll: -0.08 + 0.13 * u, blur: 2, sea: 0.36, speed: whip * 0.55 },
      { x: n * 11 + 78 + 170 * whip, y: -131, h: 478 - 39 * u, roll: -0.18 + 0.09 * u, blur: 2, sea: 0.24, speed: 0.86 },
      { x: 4 + 14 * u, y: 4, h: 161 - 34 * u, roll: -0.22 + 0.15 * u, hit: n >= 10 && n < 12, blur: 10, speed: 0.75 * (1 - ease(n, 8, 12)) },
      { x: 149 - 6 * u, y: -268, h: 260 - 18 * u, blur: 7, roll: 0.06 - 0.1 * u },
      { x: 108 + 47 * u, y: 26, h: 399 + 85 * u, blur: 3, sea: 0.48 },
      { x: 38 - 270 * u, y: -107, h: 470 + 120 * u, roll: -0.09 + 0.09 * ease(u), blur: 2, sea: 0.33 },
    ][i],
  };
}
export const plan = movie(
  WORDS,
  ['And', 'Vela', 'She', 'but', ['The', 5], 'There'],
  lens,
  (g, { i, f, n, u, word }, v) => {
    if (i === 1 || i === 6) {
      surf(g, f);
      for (let j = 0; j < 12; j++) glint(g, Math.sin(j * 38) * 400, 15 + j * 9, Math.max(0, Math.sin(j * 51 + f * 0.14)) ** 8 * 11, 0.25);
    }
    if (i === 0) {
      beacon(g, 0, 0, 1, n * 0.054, n < word('dark') && !(n >= 32 && n < 37));
      const recoil = snap(n, 51, 13);
      vela(g, f, {
        x: -179,
        y: 387,
        scale: 1.1,
        light: 'night',
        lean: 0.09 - 0.18 * recoil,
        tilt: -0.28,
        hands: [
          [-59, -106],
          [61, -97],
        ],
        wind: 0.6,
        look: [0.76, -0.6],
        face: n < 53 ? 'calm' : 'shock',
      });
    } else if (i === 1) {
      boat(g, -65 + u * 222, 0, f, 1);
      rocks(g, 428, 56, 1.28);
      rocks(g, 312, 139, 0.82);
      const start = snap(n, 16, 19);
      vela(g, f, {
        x: -236,
        y: 312,
        scale: 1.1,
        light: 'night',
        lean: 0.07 + 0.15 * start,
        tilt: 0.3 - 0.54 * start,
        hands: [
          [-60, -113],
          [113, -156],
        ],
        elbows: [
          [-52, -165],
          [90, -179],
        ],
        grip: true,
        wind: 0.81,
        look: [0.9, 0.32],
        face: n < 21 ? 'shock' : 'mad',
      });
    } else if (i === 2) {
      const x = n * 11;
      quay(g, true);
      for (let k = 0; k < 5; k++) burst(g, k * 170 + 58, 0, (n - (k * 170) / 11 - 9) / 14, 44);
      oval(g, x, 0, 82, 10, '#17112894');
      vela(g, f, { light: 'night', ...run(x), x, face: f < word('races') ? 'worry' : f < word('cliff') ? 'ready' : 'mad', look: [0.81, -0.32] });
      for (let j = 0; j < 4; j++) {
        const post = -56 + j * 365 - x * 0.74;
        path(g, `M${post} 249 l-7 -224 10 -19 38 1 9 14 14 146Z`, '#15132b');
        path(g, `M${post - 6} 25 l10 -19 36 1 -7 7Z`, '#544677');
      }
      frond(g, 446 - 0.81 * x, 229, 0.87, -0.83, f, true);
      frond(g, 1139 - 0.81 * x, 218, 0.92, -0.49, f, true);
    } else if (i === 3) slam(g, n, v.hit);
    else if (i === 4) {
      const up = snap(n, 9, 16),
        down = ease(n, 33, 50);
      vela(g, f, {
        light: 'night',
        lean: 0.23 - 0.28 * up + 0.16 * down,
        tilt: -0.31 * up + 0.35 * down,
        elbows: [
          [-49, -158],
          [49 + 20 * down, -169 - 8 * down],
        ],
        angles: [1.5, 1.2 - 2.05 * down],
        wind: 0.4,
        spring: Math.sin(0.49 * (n - 9)) * Math.exp(-Math.abs(n - 9) * 0.095),
        crouch: 12 - 12 * up + 8 * down,
        face: n < 9 ? 'mad' : n < 34 ? 'shock' : 'worry',
        look: [0.62 - 0.26 * up + 0.13 * down, -up + down],
        hands: [
          [-54, -107],
          [55 + 43 * down, -124 - 99 * down],
        ],
      });
      glow(g, 175, -268, 190, '#ffb955', 0.38 + 0.21 * Math.cos(n * 0.27));
    } else if (i === 5) {
      const angle = -1.5 + u * 3;
      beacon(g, 0, 0, 1, angle, n >= 9);
      vela(g, f, {
        x: -156,
        y: 321,
        light: 'night',
        wind: 0.48,
        face: n < 25 ? 'dry' : 'joy',
        tilt: -0.16 + 0.21 * ease(n, 19, 40),
        lean: 0.1 * ease(n, 4, 30),
        look: [0.86, -0.3],
      });
      place(g, 264, 0, 1);
      glow(g, 0, 0, 100, '#61ceff', 0.2);
      chalk(g, 'M-107 34 Q11 -70 113 32 M101 1 L113 32 80 26', ease(n, 12, 65) * 0.16, 3);
      chalk(
        g,
        'M-40 68 Q4 74 50 64 L36 86 H-26Z M-12 68 V32 H17 L27 68 M-12 45 H18 M-18 31 H22 M0 31 V12 L-23 16 0 22 M-59 94 q12 -6 24 0 t24 0 t24 0 t24 0',
        ease(n, 23, 90) * 0.29,
        2.2
      );
      g.restore();
    } else {
      const turn = 1 - 2 * ease(n, 34, 72),
        a = ease(n, 24, 32);
      beacon(g, 309, -218, 0.24, -1.2, true, false);
      rocks(g, 309, 43, 1.04);
      if (a > 0) {
        g.save();
        g.globalAlpha = a;
        path(g, 'M312 -222 L-1100 148 -1100 465 313 -202Z', '#ffe19e60');
        glow(g, 3, 0, 330, '#ffba4c', a * 0.61);
        g.restore();
      }
      boat(g, -108 + n * 2.1 - 596 * ease(n, 47, 148), 2, f, turn);
      const cheer = snap(n, 31, 18);
      vela(g, f, {
        x: 234,
        y: 40,
        scale: 0.24,
        dir: -1,
        face: 'joy',
        light: 'night',
        wind: 0.7,
        look: [0.75, 0],
        lean: 0.16 * cheer,
        hands: [
          [-71, -146],
          [91, -151 - 111 * cheer + 18 * Math.sin(n * 0.33)],
        ],
      });
      glint(g, 305, -219, 138 * Math.sin(Math.PI * ease(n, 21, 49)));
    }
  },
  { names: ['Blackout', 'On the rocks', 'Cliff sprint', 'The switch', 'No beam?', 'The sweep', 'Homeward'] }
);
