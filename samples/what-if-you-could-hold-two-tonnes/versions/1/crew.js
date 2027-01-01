import { rope, travel } from './env.js';
import { moonlight, snap, limb, hand, grasp, createHero, walk, ink, cream, white, place, path, line, rect, oval, cel, ease } from 'styles/ink-hero/ink.js';

export const vela = createHero();
export function small(g, f, x, p = {}) {
  oval(g, x, 0, 81, 8, '#31224d77');
  const rock = Math.sin(f * 0.139);
  vela(g, f, {
    x,
    dir: -1,
    wind: 0.35,
    ...p,
    ...(p.feet
      ? {}
      : {
          lean: (p.lean ?? 0) + 0.035 * rock,
          crouch: 4 + 3 * Math.sin(0.21 * f),
          rest: true,
          feet: [
            [-24, 0],
            [39, 0],
          ],
        }),
  });
}
function holdFace(f) {
  return f < 36 ? 'mad' : f < 104 ? 'ready' : 'calm';
}
// Take turns locking each hand to a fibre while the other slips back for another bite.
export function regrip(d) {
  const phase = (d - travel(d)) / 22;
  return [0, 0.5].map((offset) => {
    const u = (phase + offset) % 1;
    return 22 * (Math.min(u, 1 - u) - offset);
  });
}
export function haul(g, f, d, u = 1) {
  const k = walk(-travel(d)),
    load = ease(u, 0.03, 0.18) - ease(u, 0.84, 1);
  const lean = -0.07 - 0.055 * Math.cos(d * 0.035) - 0.03 * Math.sin(f * 0.15) - 0.085 * load;
  const [near, far] = regrip(d);
  moonlight(g, (layer) => {
    small(layer, f, 546 + travel(d), {
      feet: k.feet.reverse(),
      side: true,
      crouch: k.crouch + 10 + load * 12 + 53 * (1 - ease(f, 0, 58)),
      lean,
      tilt: 0.08 + 0.2 * load,
      wind: 0.21 + load * 0.5,
      face: u < 0.2 ? 'ready' : d < 793 ? 'mad' : holdFace(f),
      look: [f < 65 ? 0.48 : 0.74, 0.56 - 0.81 * ease(u, 0.73, 0.94)],
      strain: f < 33,
      spring: f < 59 ? 0.29 * Math.sin(f * 0.61) : 0,
      key: 1.13,
      covered: true,
      hands: [
        [46 - near, -166],
        [84 - far, -166],
      ],
      elbows: [
        [-8 + 18 * load, -145 + 5 * Math.sin(f * 0.18)],
        [35 + 8 * load, -134 - 8 * load],
      ],
      wrap: true,
    });
    rope(layer, d, f);
    grasp(layer, 462 + travel(d) + far, -166, undefined, 0.96, true);
    grasp(layer, 500 + travel(d) + near, -166);
  });
}

const skin = ['#eaab77', '#b46465'],
  oil = ['#ff803e', '#ad3846'];
function head(g, f, c, mood, speak) {
  const sheep = mood === 'sheep',
    smug = mood === 'smug',
    laugh = mood === 'laugh',
    squint = mood === 'pull';
  const [base, shade] = c.skin;
  cel(
    g,
    'M-25 -14 Q-23 -38 16 -28 L26 -17 25 -4 34 8 27 11 25 29 Q23 34 12 35 L-11 29 -25 10Z',
    base,
    shade,
    'M-31 -40 H30 V-16 L12 -13 -5 -18 -8 -4 0 1 -7 7 -2 19 27 28 25 38 -34 34Z',
    'M22 -26 L22 -5 34 12 37 -24Z',
    1.7
  );
  path(g, 'M14 -2 L22 10 12 8 10 6 15 7Z', shade);
  line(g, 'M15 1 L21 8 17 9 M5 12 L1 17 M21 24 L15 25', 0.7, '#703946');
  for (const s of [-1, 1]) {
    place(g, s === -1 ? 4 : 22, -3, s === 1 ? 0.73 : 1, 0, s);
    if (laugh || squint || (f + c.seed) % 101 < 3) line(g, 'M-6 1 Q-2 -4 7 0', 1.7);
    else {
      path(g, sheep ? 'M-6 0 Q0 -7 7 0 Q2 6 -6 0Z' : 'M-6 0 Q-1 -4 7 -2 Q4 5 -6 0Z', white, 1);
      oval(g, 2 * s, sheep ? 1 : 0, 2, 2.3, ink);
      oval(g, 2 * s + 0.6, -1, 0.7, 0.7, white);
    }
    place(g, 0, sheep ? -9 : -6, 1, sheep ? 0.37 : smug && s === -1 ? 0.05 : -0.34);
    path(g, 'M-8 2 L-8 -1 Q0 -5 8 -2 L10 2 6 0Z', c.brow);
    g.restore();
    g.restore();
  }
  place(g, 14, 17);
  const open = speak ? Math.floor(f * 0.4) % 3 : 0;
  if (sheep && !open) oval(g, 1, 0, 3, 2, '#69223b', 1);
  else if (laugh || open === 2) {
    path(g, 'M-10 -3 Q-1 0 11 -5 Q7 15 -10 -3Z', '#6d253a', 1.2);
    path(g, 'M-8 -2 Q-1 0 10 -4 L8 0 Q-1 4 -8 -2Z', white);
  } else if (squint || open === 1) path(g, 'M-9 1 Q-5 -4 7 -2 L9 3 Q2 1 -9 3Z', white, 1.1);
  else line(g, smug ? 'M-10 -4 Q-3 3 8 0' : 'M-9 0 Q1 6 8 -2', 1.55);
  g.restore();
  cel(
    g,
    'M-19 13 Q-31 9 -34 -12 L-40 -11 -33 -23 -40 -30 Q-25 -29 -16 -43 L-14 -39 Q-5 -49 29 -39 L40 -43 Q40 -23 20 -20 L-5 -24 -15 -1Z',
    c.hair,
    c.dark,
    'M-48 -39 Q-19 -13 9 -27 L5 -24 Q34 -21 41 -40 V16 H-40Z',
    'M-30 -47 L36 -48 51 -40 20 -36 Q-9 -45 -30 -29Z',
    2
  );
  line(g, 'M-13 -28 Q1 -35 18 -31 M-26 -14 L-19 -9', 1.1, '#ffffff81');
  oval(g, -21, 5, 7, 10, base, 1.3);
  line(g, 'M-25 4 Q-24 -1 -19 4 L-22 7', 1, shade);
  if (c.cap && !c.fall) {
    path(g, 'M-33 -14 Q-43 -55 4 -50 Q31 -49 32 -23 L48 -16 Q39 -12 18 -16Z', c.cap, 2);
    line(g, 'M-30 -21 Q-1 -26 31 -22', 3, cream);
  }
  if (sheep) path(g, 'M-12 -9 Q-22 6 -13 5 Q-8 4 -12 -9Z', '#aae8ff', 0.8);
}

const looks = [
  { skin, hair: '#fff2c3', dark: '#a294af', brow: '#543246', top: oil },
  { skin: ['#ad6447', '#77334c'], hair: '#382139', dark: '#241331', brow: ink, top: ['#5872b4', '#364071'], cap: '#ecac4a' },
  { skin: ['#f7c79d', '#c0766c'], hair: '#773849', dark: '#4b243b', brow: '#4d2733', top: ['#67a974', '#285275'], cap: '#315574' },
  { skin: ['#ba7958', '#874354'], hair: '#32284c', dark: '#201735', brow: ink, top: ['#c95366', '#812950'] },
];
export function sailor(
  g,
  f,
  x,
  {
    scale = 1,
    y = 0,
    dir = -1,
    style = 0,
    mood = 'smug',
    lean = 0,
    tilt = 0,
    hands,
    covered = false,
    flourish = false,
    speak = false,
    down = 0,
    wrap = false,
    fall = 0,
    elbows,
    feet = [
      [-51, 0],
      [55, 0],
    ],
  } = {}
) {
  const c = looks[style],
    hip = -194 + down,
    role = style === 0;
  place(g, x, y, scale, 0, dir);
  oval(g, 0, 0, 113, 12, '#3b28576f');
  const sx = Math.sin(lean) * 111,
    sy = hip - Math.cos(lean) * 111;
  for (const s of [1, -1]) {
    const [a, b] = feet[s > 0 ? 1 : 0];
    limb(g, [s * 25, hip], [s * 24 + a * 0.58 + down * 0.57, (hip + b) * 0.5], [a, b - 17], 26, ['#384778', '#242446'], true);
    place(g, a, b, 1, 0, wrap ? 1 : s);
    cel(g, 'M-21 -25 H13 L24 -15 Q47 -14 48 -2 L-22 -2Z', '#39314a', '#19162b', 'M-28 -25 L9 -14 46 -8 V6 H-26Z', null, 2.5);
    rect(g, -23, -7, 71, 6, '#ffe1a5', 1, 2);
    g.restore();
  }
  function arm(i) {
    const s = i ? 1 : -1,
      h = hands?.[i] ?? [s * 76, -172 + down],
      shoulder = [sx + 43 * s, sy + 14 * s * lean];
    const e = elbows?.[i] ?? [(h[0] + shoulder[0]) / 2 + s * 27, (h[1] + sy) / 2 + 32];
    limb(g, shoulder, e, h, 26, c.top, true);
    const a = Math.atan2(h[1] - e[1], h[0] - e[0]);
    place(g, ...h, 1, a);
    rect(g, -33, -18, 24, 36, '#2d3053', 3, 2);
    rect(g, -28, -18, 6, 36, cream);
    g.restore();
    if (covered === true || covered?.[i]) return;
    hand(g, ...h, { scale: 1.27, angle: a, skin: c.skin, grip: flourish ? false : 'rest' });
  }
  arm(1);
  place(g, 0, hip, 1, lean);
  cel(
    g,
    'M-52 -110 Q-30 -135 41 -123 Q60 -117 58 -85 L43 6 Q0 20 -53 5 L-44 -48Z',
    ...c.top,
    'M-53 -139 L18 -111 -32 -79 -13 -49 -20 -54 -6 18 H-65Z',
    'M46 -132 L55 -83 41 4 H66 V-130Z'
  );
  path(g, 'M-52 -112 Q-32 -140 49 -123 L58 -86 22 -78 -47 -87Z', '#283455', 2);
  path(g, 'M-16 -116 H37 L22 -61Z', '#fff4de', 1.5);
  line(g, 'M-5 -101 L32 -98 M4 -87 L29 -85 M22 -61 L26 5', 3, '#36385a');
  path(g, 'M-31 -143 L-2 -122 21 -63 -36 -99 -22 -106Z', c.top[0], 2);
  rect(g, -34, -53, 37, 28, c.top[1], 4, 1);
  rect(g, -35, -54, 39, 10, c.top[0], 1, 1.5);
  rect(g, -19, -157, 39, 36, c.skin[1], 5, 2);
  place(g, 3, -161, role ? 1 : 0.96, tilt);
  head(g, f, { ...c, fall, seed: style * 47 }, mood, speak);
  g.restore();
  g.restore();
  arm(0);
  if (fall) {
    place(g, sx * (1 - fall) - 143 * fall - 78 * Math.sin(Math.PI * fall), (sy - 52) * (1 - fall) - 450 * fall * (1 - fall) + 14 * fall, 1, -fall * 6.28);
    path(g, 'M-33 -14 Q-43 -55 4 -50 Q31 -49 32 -23 L48 -16 Q39 -12 18 -16Z', c.cap, 2);
    line(g, 'M-30 -21 Q-1 -26 31 -22', 3, cream);
    g.restore();
  }
  g.restore();
}

export function crowd(g, f, n, laugh) {
  const count = laugh ? 3 : 6;
  for (let j = 0; j < count; j++) {
    const dir = j < 2 || !laugh ? 1 : -1;
    const beat = n - [6, 0, 4][j % 3];
    const bend = laugh ? snap(beat, 0, 16) : 0,
      shake = Math.sin(beat * 0.62);
    const slap = j === 1;
    const lean = 0.09 + 0.05 * Math.sin(0.14 * f + j) + bend * ((j === 0 ? -0.26 : slap ? 0.62 : 0.21) + 0.102 * shake);
    const down = 7 + bend * (slap ? 39 : 17) + bend * 9 * shake;
    const cheekX = 161 * Math.sin(lean);
    const cheekY = -194 + down - 161 * Math.cos(lean);
    const wipe = bend * (0.5 + 0.5 * Math.cos(beat * 0.34));
    const smack = bend * (0.5 + 0.5 * Math.cos(beat * 0.62));
    const hands =
      j === 0
        ? [
            [-85 + 62 * bend, -169 - 65 * bend + 12 * shake],
            [78 - 69 * bend, -163 - 23 * bend],
          ]
        : slap
          ? [
              [-72 + 126 * smack, -166 + 68 * smack],
              [92, -170 + 83 * smack],
            ]
          : [
              [-78 + (cheekX + 90) * bend, -167 + (cheekY + 167) * bend + 20 * wipe],
              [74 - 59 * bend, -165 - 43 * bend],
            ];
    sailor(g, f, laugh ? [-514, -245, 224][j] : -752 + (j - 2.5) * 266, {
      dir,
      scale: laugh ? 0.91 : 0.88 + 0.035 * (j % 3),
      style: laugh ? [1, 2, 3][j] : (j % 3) + 1,
      down,
      lean,
      tilt: bend * ((j === 0 ? -0.33 : -0.22) + 0.17 * shake),
      mood: laugh ? 'laugh' : 'smug',
      hands,
      fall: laugh && slap ? ease(beat, 5, 37) : 0,
    });
    if (laugh && j === 2) {
      for (let k = 0; k < 3; k++) {
        const a = ease(beat, 5 + k * 7, 18 + k * 7);
        if (a > 0 && a < 1) oval(g, 224 - 0.91 * cheekX - 15 - 63 * a, 0.91 * cheekY + 84 * a * a - 38 * a, 4, 7, '#a3f2ff', 1, ink, -0.6);
      }
    }
  }
}
export function pick(g, x, y, angle) {
  place(g, x, y, 1.65, angle);
  cel(g, 'M-440 -59 L-34 -23 -34 28 -420 78Z', ...oil, 'M-446 -13 L-271 -25 -312 -14 -29 10 V36 L-431 85Z', 'M-441 -65 L-44 -23 V-17 L-443 -48Z', 4);
  rect(g, -52, -26, 29, 55, '#2d3053', 5, 3);
  rect(g, -44, -26, 7, 55, cream);
  cel(
    g,
    'M-23 -13 Q-15 -25 -4 -23 L39 -20 Q52 -19 47 -11 Q45 -7 20 -7 Q25 -3 21 2 Q24 7 18 11 Q21 19 11 20 Q-10 25 -23 13Z',
    ...skin,
    'M-30 -1 L-9 6 8 4 25 0 V29 H-30Z',
    'M-22 -23 H45 L49 -16 -12 -18Z',
    2.8
  );
  line(g, 'M20 -7 L10 -7 Q4 -3 9 1 H21 M9 1 Q4 5 8 10 H18 M8 10 Q5 14 9 17 M-15 -8 Q0 -18 6 -12 Q8 -6 -4 -6 L-8 0', 1.6);
  g.restore();
}
