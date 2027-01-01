import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { createToon, cuts, sets, studio, beat, ease, journey, sparkle, oval, rect } from 'styles/deadpan-toon/toon.js';
import { createPip } from 'styles/deadpan-toon/pip.js';
import { WORDS } from './words.js';
import { looks, supermarket, bag, label, sundae, tube, streak } from './env.js';

const captions = captionsFromWords(WORDS, {
    tail: 1.25,
    chunks:
      `What if you|could see|how long|every queue|will take?|Guess at random|and another|line wins|two times|in three.|Your ice cream|has two minutes.|You sprint|for one.|"Which line?"|asks a stranger.|You point.|Six shoppers follow.|By sunset,|there's a queue|round the block|to ask you|where to queue.|Then you|spot it.|One line.|Three tills.|First in line|gets the|next free till,|so one|slow till|can't trap you.|You wave|them through.|You're out|in ninety seconds.|At home,|your brother|offers you|a straw.|"For your|ice cream."`.split(
        '|',
      ),
  }),
  frames = captions.frames;
const word = (s, i = 0) => wordFrame(captions, s, i);
const starts = [
  0,
  word('how'),
  word('Guess'),
  word('Your'),
  word('You', 1),
  word('Which'),
  word('You', 2),
  word('Six'),
  word('By'),
  word('to'),
  word('Then'),
  word('One', 1),
  word('First'),
  word('so'),
  word('You', 6),
  word("You're"),
  word('At', 1),
  word('For', 1),
];
const { sin, PI } = Math;
const rush = (u) => (u < 0.74 ? u / 0.87 : 1 - (1 - u) ** 2 / 0.4524);
const views = [
  (u) => [-0.22 - 0.02 * u, 2.08, 2.11 - 0.19 * u, 0, -0.09 + 0.18 * u],

  (u) => [0, 1.35, 12.25 - 0.76 * u, 2.1, 0.46 + 0.09 * u, 0.63, 25],
  (u) => {
    const wide = ease(u, 0.15, 0.49);
    return [
      -0.42 + 0.42 * wide,
      1.89 - 0.54 * wide,
      2.4 + 9.55 * wide - 0.35 * u,
      6.12 - 4.02 * wide,
      0.14 + 0.41 * wide ** 3,
      0.08 + 0.55 * wide,
      7 + 18 * wide,
    ];
  },
  (u) => [0.85 - 0.64 * ease(u, 0.35, 0.92), 1.72 + 0.1 * ease(u, 0.35, 0.92), 1.52 + 1.56 * ease(u, 0.3, 1), 0, 0.12 - 0.23 * u],
  (u) => [-2.38 + 5.64 * rush(u), 1.3, 4.67 + 0.52 * u, 0, 0.09 - 0.17 * u, 0.075],
  (u) => [-0.34 + 0.02 * u, 1.69, 3.82 - 0.37 * u, 0, -0.07 + 0.14 * u],
  (u) => [0.57 + 0.26 * u, 2.02, 2.27 - 0.16 * u, 0, 0.08 - 0.11 * u],
  (u) => [3.66 - 4.65 * u, 1.45, 5.54 + 3.51 * u, 0, 0.04 + 0.12 * u, 0.19],
  (u) => [
    -5.24 + 9.36 * ease(u, 0, 0.99),
    1.23,
    4.76 + 11.3 * ease(u, 0.03, 0.9),
    -3.14 * ease(u, 0.02, 0.96),
    0.12 + 0.65 * ease(u, 0.03, 1),
    0.11 + 0.48 * ease(u, 0.12, 0.96),
    27,
  ],
  (u) => [-4.79 - 0.5 * u, 1.56, 5.91 - 0.31 * u, 0, -0.18 + 0.23 * u],
  (u) => [-6.29 + 0.05 * u, 1.97, 2.04 - 0.1 * u, 0, 0.09 - 0.18 * u],

  (u) => [0, 1.43, 11.4 - 0.8 * u, 3.1, 0.58 + 0.1 * u, 0.63, 27],
  (u) => [0.31 + 1.1 * u, 1.36, 10.15 - 1.33 * u, 2.58 - 0.68 * u, 0.64 - 0.16 * u, 0.57, 27],
  (u) => [-0.12 + 0.6 * u, 1.23, 9.1 - 0.65 * u, 2.83 - 0.28 * u, 0.63 + 0.13 * u, 0.51, 27],
  (u) => [-0.45 + 0.07 * u, 1.92, 2.6 - 0.24 * u, 2.42, 1.108 + 0.01 * u, 0.08],
  (u) => [-1.95 + 3.88 * u, 1.32, 4.91 - 0.35 * u, 0, 0.14 - 0.22 * u, 0.08],
  (u) => [-0.04 + 0.13 * u, 1.54, 3.59 - 0.26 * u, 0, -0.16 + 0.19 * u],
  (u) => [0.01 - 0.74 * ease(u, 0.25, 0.94), 1.75 + 0.17 * ease(u, 0.19, 0.88), 1.24 + 1.1 * ease(u, 0.18, 0.85), 0, 0.13 - 0.23 * u],
];
const camera = cuts(starts, frames, views);
const cues = [
  ['glint', 'sparkle', 11],
  ['times', 'pop', starts[1] + 8],
  ['lose', 'bell', starts[2] + 64],
  ['drip', 'soft pop', word('two', 1)],
  ['dash', 'quick swish', word('sprint')],
  ['brake', 'soft pop', starts[4] + 45],
  ['point', 'snap', word('point') + 6],
  ['crowd', 'crowd rush', starts[7] + 3],
  ['block', 'swoosh', starts[8] + 18],
  ['ask', 'pop', starts[9] + 12],
  ['idea', 'ping', word('spot') + 4],
  ['line', 'quick swish', starts[11]],
  ['free', 'checkout beep', starts[12] + 29],
  ['next', 'checkout beep', starts[13] + 9],
  ['straw', 'click', starts[16] + 51],
  ['drink', 'soft pop', starts[17] + 4],
];
const direction = {
  events: cues.map(([id, name, from]) => ({ id, subject: 'queue', from, to: from + 7, sound: { at: 'start', name, seconds: 0.65 } })),
};
const carry = (angle = 0) => ({ grip: 'basket', prop: bag, x: 58, y: -82, angle });
function cup(melt, y, angle = 0, straw = 0) {
  return { grip: 'cup', x: 98, y, angle, prop: (g, w) => sundae(g, w, melt, straw) };
}
const point = (v) => ({ x: -51 - 33 * v, y: 128 - 80 * v, lifted: true, angle: v * 2.02, kind: 'point' });
const speak = (q) => (sin(q * 0.79) > 0.15 ? 'o' : 'smile');
function phone(g, w) {
  rect(g, -10, -26, 20, 39, 3, '#424271', w);
  rect(g, -8, -24, 16, 31, 2, '#67d7df');
  oval(g, 0, 10, 1, 1, 'white');
}
const lanes = [5, 8, 1];
export const plan = {
  world: 'painted',
  frames,
  captions,
  camera,
  sets: sets(starts),
  direction,
  payoff: word('cream', 1),
  build(ctx) {
    const draw = studio(ctx, plan),
      place = supermarket(ctx.scene),
      pip = createPip(),
      cast = looks.map((l, i) => createToon({ ...l, seed: i + 3 }));
    return [
      {
        update(t, f, cam, set) {
          const n = +set.slice(1),
            q = f - starts[n],
            u = q / ((starts[n + 1] ?? frames) - starts[n]),
            step = sin(t * 5);
          const active = n === 1 || n === 4 || (n === 12 && q > 26) ? 2 : n === 13 && q > 8 ? 1 : -1;
          place(n, active);
          draw(
            cam,
            f,
            n >= 16 ? 'kitchen' : n === 15 ? 'peach' : n >= 8 && n <= 10 ? 'peach' : 'indoor',
            [5, 0.48, 0.61, 8 - 5 * u, 0.9, 3, 4, 0.64, 0.45, 2, 6, 0.38, 0.58, 0.56, 2, 1.1, 3, 6][n],
            (s) => {
              const person = (i, x, z, p) => cast[i](s, [x, 0, z], { tilt: 0.045 * sin(i + t * 3), sway: sin(t * 4 + i), ...p });
              const hero = (x, z, p) =>
                pip(s, [x, 0, z], {
                  bob: 1.05 * step,
                  tilt: 0.023 * step,
                  right: cup(n < 5 ? 0.01 : n < 8 ? 0.21 : n < 11 ? 0.65 : 0.94, 66 + step * 1.5),
                  ...p,
                });
              if (n === 0) {
                const see = beat(q, 9),
                  turn = beat(q, 27);
                hero(0, 0, {
                  face: q < 12 ? 'pleased' : q < 31 ? 'alarm' : 'doubtful',
                  turn: -0.03 - 0.5 * turn,
                  look: -turn,
                  nod: 0.51 - 1.28 * see,
                  tilt: -0.16 * see + 0.21 * turn,
                  right: cup(0, 64 + 6 * see),
                });
                s.cel([-0.54, 2.72, 0.1], 1, (g) => sparkle(g, 0, 0, 18 * sin(PI * ease(q, 5, 26))));
              } else if (n < 3) {
                const blind = n === 2,
                  choose = beat(q, 11, 17),
                  react = beat(q, 73, 17);
                for (let j = 0; j < 3; j++) {
                  const x = (j - 1) * 3.55,
                    pop = beat(q, j * 6 + 2, 15);
                  const customers = [
                    [3, 6, 10],
                    [8, 7, 2],
                    [5, 9],
                  ][j];
                  customers.forEach((k, i) => {
                    const z = i * 1.97 + (j === 1 ? 0 : j === 0 ? 0.65 : 1.12);
                    const v = j === 1 ? 0 : blind ? ease(q, 57 + i * 6, 93 + i * 6) : ease(q, 6 + i * 7, 42 + i * 7);
                    const dist = j === 1 ? 0 : (blind ? 0.27 : 0.67) * (j === 2 ? 1 : 0.68);
                    const prev = blind ? (j === 2 ? 0.67 : 0.46) : 0;
                    const lane = blind && j === 1 ? x + [0.89, 1.18, 1.23][i] : x;
                    const route = journey([lane, z - prev], [lane, z - prev - dist], v, looks[k].size);
                    person(k, lane, route.z, {
                      ...route.pose,
                      direction: 1,
                      back: i !== 2 || k === 10,
                      lean: 5 * sin(t * 2 + k),
                      turn: 0.96,
                      nod: -0.3 * pop,
                      face: j === 1 ? 'glum' : 'pleased',
                      right: i % 2 ? carry(0.1 * step) : { kind: 'fist', x: 48, y: -102 + 10 * sin(k + t), angle: -0.63 },
                      left: { kind: 'fist', x: -49, y: -94, angle: 0.38 },
                    });
                  });
                  if (j === 1)
                    hero(x - 0.46, 6.12, {
                      face: blind ? (q < 68 ? 'bright' : 'glum') : 'alarm',
                      blink: blind && q < 55,
                      turn: blind ? -0.58 * react : -0.68 + 0.65 * beat(q, 19) + 0.65 * beat(q, 41),
                      nod: -0.65 * pop + 0.8 * (blind ? react : 0),
                      lean: -7 + 9 * react,
                      left: blind
                        ? {
                            lifted: true,
                            x: -62 - 15 * choose,
                            y: 81 - 36 * choose + 59 * react,
                            kind: q >= 10 && q < 68 ? 'point' : 'fist',
                            angle: 1.8 + 1.08 * choose - 2.6 * react,
                          }
                        : { kind: 'fist' },
                    });
                  label(
                    s,
                    [x - 0.87, 4.55, -0.92],
                    blind && q < 61 ? '?' : lanes[j],
                    (blind ? ease(q, 48, 57) : pop) * 1.95,
                    blind ? j !== 1 && q >= 61 : j === 2,
                    'min',
                    sin(PI * ease(q, j * 6 + 1, j * 6 + 26)),
                  );
                }
              } else if (n === 3) {
                const drop = ease(q, 8, 48),
                  gasp = beat(q, 41);
                hero(0, 0, {
                  face: q < 44 ? 'dry' : 'alarm',
                  nod: 0.57 - 0.91 * gasp,
                  turn: 0.1 - 0.53 * gasp,
                  left: { x: -43, y: 103, kind: 'fist', angle: 1.1 },
                  right: cup(0.27 * drop, 63 + 1.8 * step, -0.05 + 0.11 * drop),
                });
                label(s, [1.61, 2.19 + 0.12 * gasp, 0.04], 2, 0.69 * beat(q, 40), false, 'min', sin(PI * ease(q, 34, 62)));
              } else if (n === 4 || n === 7 || n === 15) {
                const chase = n === 7,
                  exit = n === 15,
                  side = chase ? -1 : 1;
                const distance = u * 6.36,
                  dash = n === 4,
                  v = dash ? rush(u) : u,
                  skid = dash ? ease(q, 39, 45) - ease(q, 47, 54) : 0;
                const route = journey([chase ? 2 : exit ? -1.95 : -3.3, 0], [chase ? -4.36 : exit ? 1.96 : 3.18, 0], v, 1, !exit);
                hero(route.x, 0, {
                  ...route.pose,
                  direction: side,
                  turn: side * (exit ? 0.15 : 0.93),
                  lean: side * ((exit ? 10 : 75) * route.pose.weight - 74 * skid),
                  bob: route.pose.bob + 12 * skid,
                  face: chase ? 'alarm' : exit ? 'pleased' : 'bright',
                  tilt: side * (0.18 - 0.4 * skid),
                  right: {
                    ...cup(exit ? 0.99 : 0.28, (exit ? 63 : 67) + (exit ? 4 : 9) * route.pose.swing, -0.11 * route.pose.swing),
                    x: 102 + 5 * route.pose.swing,
                  },
                });
                if (!exit)
                  s.cel([route.x - side * 1.01, 1.44, 0.01], 1, (g) => {
                    g.scale(side, 1);
                    streak(g, 23, 4 * step, 99 + step * 9);
                    streak(g, 42, 84 + step * 6, 92 - step * 8);
                    if (skid)
                      for (let j = 0; j < 5; j++) oval(g, 46 - j * 17, 135 - 12 * sin(j), skid * (7 + j), skid * 6, '#fff4dccc');
                  });
                if (dash) label(s, [4.01, 3.24, 0], 1, 0.98 * ease(v, 0.52, 0.61), true);
                if (chase)
                  for (let i = 0; i < 6; i++) {
                    const k = [4, 3, 6, 7, 8, 2][i],
                      row = i % 2,
                      x = 4.86 + Math.floor(i / 2) * 2.68 + row * 1.61 - distance,
                      z = -row * 2.68;
                    const route = journey([x + distance, z], [x + distance - 6.36, z], u, looks[k].size, true);
                    person(k, x, z, {
                      ...route.pose,
                      direction: -1,
                      turn: -0.74,
                      lean: -11,
                      face: i % 2 ? 'ready' : 'bright',
                      sway: route.pose.swing,
                    });
                  }
                if (exit) label(s, [route.x - 1.56, 2.58, 0], 90, 1.05 * beat(q, 22), true, 'sec', sin(PI * ease(q, 23, 51)));
              } else if (n === 5 || n === 6) {
                const ask = beat(q, 7),
                  v = n === 6 ? beat(q, 7, 16) : 0;
                const shift = n === 5 ? beat(q, 18) : 1;
                hero(1.03, 0, {
                  face: n === 6 ? 'pleased' : q < 19 ? 'bright' : 'doubtful',
                  turn: 0.12 - 0.73 * shift,
                  tilt: 0.11 * shift - 0.17 * v,
                  left: n === 6 ? point(v) : { x: -43, y: 116, angle: 0.38, kind: 'fist' },
                });
                if (n === 5)
                  person(4, -1.22, -0.12, {
                    face: 'bright',
                    turn: 0.74,
                    mouth: q < 27 ? speak(q) : undefined,
                    right: { lifted: true, x: 49 + 29 * ask, y: -107 - 84 * ask, angle: -2.72 * ask, kind: 'point' },
                  });
              } else if (n === 8 || n === 9 || n === 10) {
                const glance = beat(q, n === 10 ? 15 : 24, 14);

                for (let i = 0; i < 30; i++) {
                  const k = [4, 3, 1, 6, 5, 9, 0, 2, 10, 11, 8, 7][i % 12],
                    offset = 0.1 * sin(i * 6.9),
                    x = i < 7 ? -3.63 + i * 1.84 : i < 9 ? 9.3 + (i - 7) * 1.24 : i < 16 ? 10.71 + offset : 10.93 + 1.9 * (i - 16),
                    z = i < 7 ? offset : i < 9 ? -0.52 - 1.39 * (i - 7) : i < 16 ? -3.56 - 1.88 * (i - 9) : -16.72 + offset;
                  const ask = n === 8 ? beat(q, 7 + i * 6, 16) : 1 - 0.92 * ease(q, 11 + i * 8, 28 + i * 9),
                    wait = sin(i * 7 + t * 2.2),
                    down = 0.5 + 0.5 * wait;
                  const idle = { kind: 'fist', x: -46, y: -102 + 5 * wait, angle: 0.37 };
                  const pose = {
                    face: 'dry',
                    turn: -0.76 + 0.13 * wait,
                    tilt: 0.12 * wait,
                    lean: 7 * wait,
                    left: idle,
                    right: carry(0.08 * wait),
                  };
                  if (i < 2)
                    Object.assign(pose, {
                      face: ask > 0.42 ? 'doubtful' : 'bright',
                      nod: -0.4 * ask,
                      left: {
                        lifted: true,
                        x: -50 - 26 * ask,
                        y: -95 - 86 * ask,
                        angle: 2.71 * ask,
                        kind: ask > 0.42 ? 'point' : 'fist',
                      },
                    });
                  else if (i % 5 === 2)
                    Object.assign(pose, {
                      nod: 0.71,
                      face: 'bright',
                      right: { x: 89, y: -161 + 5 * wait, grip: 'phone', prop: phone, angle: 0.2 },
                      turn: 0.25,
                    });
                  else if (i % 5 === 4)
                    Object.assign(pose, {
                      mouth: 'o',
                      blink: wait > 0.15,
                      tilt: 0.19 * wait,
                      left: { kind: 'fist', x: -9, y: -189 + 6 * wait, angle: 2.6 },
                    });
                  else if (i % 5 === 0) {
                    pose.right = { kind: 'fist', x: 42, y: -129, angle: -1.21 };
                    s.cel([x + 0.66, 0.62, z + 0.13], 1, bag);
                  } else if (i % 5 === 1) Object.assign(pose, { lean: -13 * down, turn: -1, face: 'alarm', nod: -0.41 * down });
                  else Object.assign(pose, { left: { x: 4, y: -142, kind: 'fist', angle: 1.48, watch: true }, nod: 0.65 * down });
                  person(k, x, z, pose);
                }
                hero(-6.32, 0, {
                  face: n === 10 ? (q < 17 ? 'dry' : 'alarm') : n === 9 ? 'glum' : 'doubtful',
                  turn: 0.61 - 0.73 * glance,
                  tilt: 0.12 - 0.24 * glance,
                  nod: n === 10 ? 0.4 - 0.98 * glance : n === 9 ? -0.55 * glance : 0.21 * glance,
                  left: n === 8 && glance < 0.92 ? point(1 - glance) : { kind: 'fist', x: -43, y: 117, angle: 0.49 },
                });
                if (n === 9) label(s, [-6.38, 3.44, 0.1], 64, 1.06 * beat(q, 9), false);
                if (n === 10) s.cel([-6.91, 2.7, 0.1], 1, (g) => sparkle(g, 0, 0, 21 * sin(PI * ease(q, 17, 40))));
              } else if (n <= 14) {
                s.rail([1.12, 1.08, 2], [1.12, 1.08, 10.4], 0.14, '#d94b36');
                const a = n === 11 ? 0 : n === 12 ? ease(q, 28, 84) : 1,
                  b = n < 13 ? 0 : n === 13 ? ease(q, 9, 71) : 1;
                person(7, -4.34, 0.12, {
                  face: 'glum',
                  turn: -0.89,
                  lean: -7,
                  nod: 0.6 + step * 0.18,
                  left: { x: 4, y: -146 + 8 * step, kind: 'fist', angle: 1.34, watch: true },
                  right: carry(0.1 * step),
                });
                for (const [i, k, x, v] of [
                  [0, 4, 3.11, a],
                  [1, 3, 0.02, b],
                ]) {
                  const z = 2.4 + (i ? 2.1 * (1 - a) : 0);
                  const route = journey([0, 4.5], [0, 2.4], a, looks[k].size);
                  const go = i
                    ? journey([0, 2.4], [x, 0.18], v, looks[k].size)
                    : v < 0.28
                      ? journey([0, 2.4], [0, 1.11], v / 0.28, looks[k].size)
                      : journey([0, 1.11], [x, 0.18], (v - 0.28) / 0.72, looks[k].size);
                  person(k, go.x, v ? go.z : z, {
                    ...(i && !v ? route.pose : go.pose),
                    face: v > 0.6 ? 'pleased' : 'ready',
                    turn: 0.89 + 0.11 * v,
                    back: v > 0.81,
                    lean: 6 * sin(t + k),
                    right: carry(0.1 * step),
                    left: { kind: 'fist' },
                  });
                }
                const wave = n === 14 ? beat(q, 6) - beat(q, 39) : 0,
                  beckon = n === 12 || n === 13 ? beat(q, 6) - beat(q, 35) : 0;
                for (let i = 0; i < 4; i++) {
                  const k = [0, 2, 8, 6][i],
                    z = 6.6 + 2.1 * i;
                  const route = journey(
                    [0, z - (a === 1 ? 2.1 : 0)],
                    [0, z - (a === 1 ? 4.2 : 2.1)],
                    a === 1 ? b : a,
                    i ? looks[k].size : 1,
                  );
                  if (i)
                    person(k, 0, route.z, {
                      ...route.pose,
                      back: i === 2,
                      turn: 0.97,
                      lean: 7 * sin(k + t),
                      right: i === 1 ? { ...carry(), y: -99 } : { kind: 'fist' },
                      left: { kind: 'fist', x: -47, y: -125, angle: 1.23 },
                    });
                  else
                    hero(-0.28, route.z, {
                      ...route.pose,
                      right: cup(0.94, n === 14 ? 55 : 65),
                      face: n === 11 ? 'alarm' : n === 13 && q < 40 ? 'dry' : n === 12 && q < 30 ? 'bright' : 'pleased',
                      turn: 0.54 + 0.23 * beat(q, 22) - 1.12 * wave,
                      nod: -0.29 * step,
                      tilt: 0.12 * wave,
                      left: {
                        lifted: true,
                        x: -60 - 20 * wave - 16 * beckon,
                        y: n === 14 ? 85 - 40 * wave : 121 - 51 * beckon,
                        angle: n === 14 ? 1.33 + (1.62 + 0.31 * sin(q * 0.42)) * wave : 2.29 * beckon,
                      },
                    });
                }
                if (n === 11) label(s, [0, 4.0, 5.89], 1, 1.58 * beat(q, 5), true, 'line');
                if (n === 12 || n === 13)
                  s.cel([n === 12 ? 2.14 : -1.41, 3.79, -1.48], 1, (g) =>
                    sparkle(g, 0, 0, 36 * sin(PI * ease(q, n === 12 ? 27 : 8, n === 12 ? 54 : 35))),
                  );
              } else if (n === 16) {
                const offer = beat(q, 35, 22),
                  notice = beat(q, 59);
                hero(-1.12, 0, {
                  turn: 0.17 - 0.24 * notice,
                  left: { x: -48, y: 121, kind: 'fist', angle: 0.31 },
                  nod: 0.24 + 0.41 * notice,
                  face: q < 61 ? 'bright' : 'dry',
                  right: cup(1, 69),
                });
                person(0, 1.17, 0, {
                  turn: -0.64,
                  face: 'pleased',
                  right: { x: 36, y: -109, angle: 0.55, kind: 'fist' },
                  lean: -5 * offer,
                  nod: 0.4 * offer,
                  left: {
                    x: -83 - 14 * offer,
                    y: -145 - 21 * offer,
                    grip: 'pinch',
                    angle: 0.27 - 0.55 * offer,
                    prop: (g) => tube(g, 0, 19, 0),
                  },
                });
              } else {
                const up = beat(q, 21, 19);
                hero(-0.82, 0, {
                  turn: 0.11 - 0.26 * up,
                  nod: 0.6 - 0.97 * up,
                  face: q < 24 ? 'alarm' : 'dry',
                  blink: q === 22 || q === 23,
                  left: { x: -60, y: 124, kind: 'fist', angle: 0.27 },
                  right: cup(1, 72 - 12 * up, 0.048 * step, 1),
                });
                person(0, 1.01, 0, { turn: -0.65, face: 'pleased', mouth: q < 43 ? speak(q) : undefined });
              }
            },
          );
        },
      },
    ];
  },
};
