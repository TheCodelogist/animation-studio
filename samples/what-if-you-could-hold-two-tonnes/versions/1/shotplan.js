import {
  movie,
  moonlight,
  ease,
  snap,
  glint,
  glow,
  burst,
  chalk,
  grasp,
  walk,
  run,
  line,
  white,
  rect,
  ink,
  cream,
  frond,
  place,
  path,
  oval,
  pi,
} from 'styles/ink-hero/ink.js';
import { travel, dock, tackle, rope, force, clock, cabin, skywalk, pillow } from './env.js';
import { small, vela, crowd, haul, regrip, sailor, pick } from './crew.js';
import { WORDS } from './words.js';

const cuts = [
  "You're",
  'At',
  ["You're", 1],
  ['The', 2],
  'He',
  'One',
  'It',
  ['You', 2],
  'Forty',
  'Without',
  'Wake',
  ['You', 4],
  ['At', 1],
  ['The', 6],
  'Five',
  ['You', 6],
];
const names = [
  'Midnight',
  'The alarm clock',
  'Last pick',
  'Pillow talk',
  'All hands laugh',
  'Take a bow',
  'One fan',
  'Look up',
  'Sky sprint',
  'Count the lines',
  'The bargain',
  'Wake me',
  'Eleven hours',
  'Four metres',
  'The chime',
  'Five more?',
  'Reset',
];

function lens({ i, n, u }) {
  const a = ease(u),
    pan = ease(n, 0, 21),
    whip = ease(u, 0.86, 1),
    lift = ease(u, 0.1, 0.94);
  return [
    { x: 1147 + 88 * a, y: -197 + 3 * a, h: 251 + 89 * a, night: true, sea: 0.83, blur: 7, roll: 0.08 - 0.02 * a },
    {
      x: 1235 - 629 * pan,
      y: -194 - 106 * pan,
      h: 340 + 855 * pan + 47 * u,
      night: true,
      sea: 0.74,
      roll: 0.06 - 0.12 * pan + 0.06 * a,
      speed: whip + Math.sin(pan * pi) * 0.75,
    },
    { x: -162 + 315 * a, y: -160 + 7 * u, h: 605 - 79 * a, roll: -0.08 + 0.13 * a, sea: 0.75 },
    { x: 4 - 11 * a, y: -169 + 7 * u, h: 552 - 16 * a, sea: 0.66, blur: 6, roll: 0.06 - 0.12 * u },
    { x: -118 + 71 * a, y: -155, h: 604 - 60 * a, roll: -0.09 + 0.12 * u, speed: 0.55 },
    { x: 751 + 113 * a, y: -153, h: 570 - 35 * u, roll: -0.11 + 0.13 * u, hit: n >= 11 && n < 13, speed: 0.69 * Math.sin(pi * a) },
    { x: 215 + 5 * u, y: -5, fov: 12, h: 44 - 22 * a, blur: 8, roll: 0.13 - 0.19 * u },
    { x: -182 + 70 * a + 5 * whip, y: -265 - 21 * a, h: 254 - 27 * a, roll: 0.17 - 0.27 * a, blur: 8, speed: 0.8 * whip },
    { x: n * 14 + 88 + 173 * whip, y: -129, h: 468 + 104 * whip, sea: 0.89, roll: -0.14 + 0.2 * a, speed: 0.84 },
    { x: -97 + 127 * a, y: -530 + 6 * u, h: 506 - 42 * a, sea: 0.82, roll: 0.092 - 0.11 * u, blur: 3 },
    { x: -4 - 6 * u, y: -218 - 6 * a, h: 397 - 20 * a, sea: 0.72, blur: 7, roll: -0.06 + 0.09 * u },
    { x: -11 + 20 * a, y: -229 + 7 * a, h: 388 + 28 * a, sea: 0.62, blur: 4, roll: 0.06 - 0.07 * u },
    { x: 10 + 48 * a, y: -135 - 8 * u, h: 481 - 41 * a, roll: -0.08 + 0.14 * u, night: true },
    { x: 543 + travel(800 * lift), y: -138, h: 523 - 16 * a, night: true, sea: 0.75, roll: -0.09 + 0.16 * u, speed: 0.7 * Math.sin(pi * lift) },
    { x: 592 + 15 * u, y: -286, h: 1224 - 46 * a, night: true, sea: 0.71, roll: -0.05 + 0.05 * u },
    { x: 7 + 8 * a, sea: 0.93, y: -240 + 16 * u, h: 366 + 49 * a, night: true, roll: -0.12 + 0.17 * a, blur: 6 },
    { x: 98 + 4 * a, y: -233 - 4 * u, h: 311 - 14 * a, night: true, roll: 0.044 - 0.09 * u },
  ][i];
}

function bells(g, f, d, night, lit = 0, strike = 0) {
  dock(g, f, night, night);
  tackle(g, f, d, lit, snap(d, 115, 80));

  if (night) {
    rect(g, -1800, -1300, 4000, 1470, '#13194057');
    glow(g, 0, -178, 402, '#ffb648', 0.54);
    for (const x of [-325, 303]) {
      oval(g, x, -765, 12, 18, '#ffeb9a', 2);
      glow(g, x, -765, 112, '#ff8542');
    }
  }
  // The striker sits on the fixed frame. Its hinge is independent of the tackle.
  place(g, -307, -186, 1, 0.36 - 0.85 * strike);
  line(g, 'M0 0 V137', 17);
  line(g, 'M0 0 V137', 11, '#cf7d53');
  oval(g, 0, 0, 16, 16, '#a9abcb', 3);
  oval(g, 0, 0, 8, 8, ink);
  rect(g, -18, 108, 47, 40, '#432049', 7, 3);
  rect(g, -16, 110, 41, 7, '#db8973', 2);
  g.restore();
}

function bedtime(g, s) {
  const { i, f, n, u } = s,
    sleepy = i === 15,
    day = i === 3,
    k = snap(n, 4, 17),
    sway = Math.sin(f * 0.23);
  if (!sleepy) dock(g, f, false, true);
  const x = sleepy ? -129 : -92,
    y = -209 - 34 * k + sway * 4 - (sleepy ? 27 * (1 - k) : 0) - (i === 11 ? 28 * ease(n, 52, 71) : 0);
  const angle = -0.06 + 0.071 * sway;
  const clutch = (g) => {
    sailor(g, f, x, {
      dir: 1,
      lean: 0.18 * k - 0.11,
      tilt: sleepy ? -0.32 * k : day ? 0.11 * sway : -0.24 * k,
      mood: sleepy ? 'sheep' : 'smug',
      speak: n > 3 && u < 0.91,
      covered: true,
      hands: [
        [-69, y + 7 - 69 * Math.sin(angle)],
        [69, y + 7 + 69 * Math.sin(angle)],
      ],
      down: sleepy ? 32 * (1 - k) : 0,
    });
    pillow(g, x, y, angle);
  };
  if (sleepy) moonlight(g, clutch);
  else clutch(g);
  if (sleepy) {
    for (let j = 0; j < 7; j++) {
      const a = ease(n, j, 41 + j),
        sign = j % 2 ? 1 : -1;
      place(g, x + sign * (50 + 108 * a), y - 47 - 560 * a * (1 - a) + 32 * Math.sin(j * 6 + a * 9), 0.6 + a * 0.6, a * 7 + j);
      g.globalAlpha *= 1 - a;
      path(g, 'M0 11 Q-12 1 -3 -10 L-2 -6 0 -16 C8 -7 9 -1 6 4 L3 2 4 7Z', cream, 1);
      line(g, 'M0 15 Q3 6 0 -8', 1, '#a7939a');
      g.restore();
    }
  }
  const j = snap(n, day ? 27 : 7, 14);
  const flex = day ? snap(n, 16, 17) - ease(n, 57, 72) : 0;
  small(g, f, day ? 151 : 159, {
    hands: [
      [-63, -111],
      [day ? 55 + 54 * flex : sleepy ? 90 + 17 * j : 26, day ? -114 - 121 * flex : sleepy ? -190 - 33 * j : -153 - 12 * j],
    ],
    elbows: [
      [-53, -165],
      [day ? 61 + 32 * flex : 69, day ? -161 - 18 * flex : -165],
    ],
    angles: [1.5, day ? 1.5 - 2.78 * flex : sleepy ? -0.37 : 3.08],
    grip: i === 11 || flex > 0.34 ? true : 'rest',
    lean: day ? 0.09 - 0.17 * j : 0.17 - 0.34 * j,
    tilt: -0.25 + 0.13 * j,
    face: day ? (j > 0.6 ? 'dry' : 'shock') : sleepy ? (n < 31 ? 'dry' : 'joy') : n < 37 ? 'ready' : 'calm',
    look: [0.68 - 0.34 * ease(u, 0.64, 0.77), day ? -0.2 + 0.86 * flex : -0.17],
    wind: 0.21,
    light: sleepy ? 'night' : 'day',
    spring: 0.68 * Math.sin(j * pi),
  });
}

function rigDetail(g, f, n, u) {
  const a = ease(n, 6, 60);
  bells(g, f, 800 * a, true, 0, ease(n, 65, 74) - ease(n, 76, 89));
  haul(g, f, 800 * a, 0.32 + 0.68 * a);
  // A simultaneous enlarged gauge keeps the ten-centimetre change readable at harbour scale.
  place(g, 957, -577, 1, -0.05 + 0.05 * u);
  const rim = oval(g, 0, 0, 192, 192, '#2d3459', 13);
  g.save();
  g.clip(rim);
  g.scale(6.7, 6.7);
  g.translate(-227, 22);
  rect(g, 180, -68, 96, 94, '#335487');
  tackle(g, f, 800 * a, 0, snap(a, 0, 0.22));
  g.restore();
  line(g, rim, 6, cream);
  g.restore();
  line(g, 'M808 -451 H410 L251 -24', 3, cream);
  if (n >= 73) {
    burst(g, -222, -67, (n - 73) / 22, 277);
    for (let j = 0; j < 3; j++) {
      const b = ease(n, 73 + j * 3, 92 + j * 3);
      place(g, 0, -160, 1 + b * 2);
      g.globalAlpha *= 1 - b;
      line(g, 'M-154 -204 Q-309 -78 -231 31 M163 -192 Q291 -77 241 30', 5, '#ffe397');
      g.restore();
    }
  }
}

export const plan = movie(
  WORDS,
  cuts,
  lens,
  (g, s, v) => {
    const { i, n, f, u } = s,
      whip = ease(u, 0.89, 1);
    if (i === 0 || i === 1) {
      bells(g, f, 800, true);
      haul(g, f, 800);
      if (i) {
        g.save();
        g.globalAlpha = ease(n, 14, 24);
        chalk(g, 'M499 -502 Q407 -375 162 -244 L221 -237 M162 -244 L193 -287', 0.389, 5);
        clock(g, 612, -569, 127, 12);
        oval(g, 612, -569, 132, 132, null, 5, cream);
        glint(g, 67, -189, 69 * Math.sin(pi * u));
        g.restore();
      } else glint(g, 1201, -166, 24 * Math.sin(pi * ease(n, 0, 29)));
    } else if (i === 2 || i === 4) {
      dock(g, f);
      crowd(g, f, n, i === 4);
      const last = snap(n, i === 2 ? 47 : 7, 17);
      small(g, f, i === 4 ? 0 : 174, {
        hands: [
          [-63 + 19 * last, -115 - 32 * last],
          [61 + 4 * last, -108 - 8 * last],
        ],
        lean: 0.11 - 0.18 * last,
        tilt: 0.22 - 0.32 * last,
        face: i === 4 ? 'dry' : last > 0.62 ? 'shock' : 'calm',
        look: [i === 4 ? 0.67 - 1.28 * ease(n, 15, 24) : 0.64, -0.27],
        spring: 0.6 * Math.sin(last * pi),
        wind: 0.3,
      });
      if (i === 2) pick(g, -367 + 357 * snap(n, 33, 23), -128 - 51 * last, -0.29 + 0.22 * last);
      frond(g, -577, 163, 0.76, -0.52, f);
    } else if ([3, 11, 15].includes(i)) bedtime(g, s);
    else if (i === 5) {
      const d = 200 * ease(n, 7, 34),
        k = walk(-travel(d)),
        [near, far] = regrip(d),
        bow = snap(n, 42, 17) - 0.14 * ease(n, 60, 70);
      if (!v.hit) bells(g, f, d, false);

      sailor(g, f, 613 + travel(d), {
        feet: k.feet.reverse().map(([x, y]) => [x, y * 1.44]),
        wrap: true,
        down: 16 + k.crouch - 19 * bow,
        lean: 0.16 - 0.39 * ease(n, 6, 19) + 1.43 * bow,
        tilt: -0.36 * bow,
        covered: [n <= 42, true],
        flourish: n > 46,
        elbows: [
          [-13 * bow, -180 - 78 * bow],
          [91 + 67 * bow, -202 - 6 * bow],
        ],
        mood: n < 39 ? 'pull' : 'smug',
        hands: [
          [113 - near - 183 * bow, -166 - 141 * bow + 62 * Math.sin(bow * pi)],
          [157 - far, -166],
        ],
      });
      rope(g, d, f);
      const skin = ['#eaab77', '#b46465'];
      if (n <= 42) grasp(g, 500 + travel(d) + near, -166, skin, 1.26);
      grasp(g, 456 + travel(d) + far, -166, skin, 1.23, true);
      small(g, f, 1083, {
        lean: 0.04 + 0.14 * bow,
        tilt: 0.2 * bow,
        face: n < 39 ? 'dry' : 'worry',
        look: [0.76, 0.31 + bow * 0.42],
        wind: 0.41 + 0.2 * bow,
      });
      if (v.hit) {
        g.save();
        g.globalCompositeOperation = 'source-in';
        rect(g, -600, -1200, 2600, 1800, ink);
        g.globalCompositeOperation = 'destination-over';
        rect(g, -600, -1200, 2600, 1800, cream);
        g.restore();
        burst(g, 521, -166, 0.16, 175, true);
      } else burst(g, 635, 0, (n - 13) / 17, 127);
    } else if (i === 6) {
      const a = ease(n, 6, 32);
      bells(g, f, 200 * a, false);
      burst(g, 220, -4, (n - 29) / 19, 8);
    } else if (i === 7) {
      const k = snap(n, 45, 13);
      small(g, f, 0, {
        lean: 0.24 - 0.32 * k,
        tilt: 0.13 - 0.39 * k,
        look: [0.61, 0.66 - 1.56 * k],
        hands: [
          [-59, -109],
          [52, -117],
        ],
        face: n < 30 ? 'dry' : n < 56 ? 'shock' : 'mad',
        spring: Math.sin(k * pi),
        wind: 0.34,
      });
      if (n > 45) line(g, 'M69 -321 l13 -16 M78 -306 l19 -4 M57 -337 l5 -19', 4, white);
    } else if (i === 8) {
      skywalk(g, f, n * 14, 1030);
      const x = n * 14;
      for (let j = 0; j < 4; j++) {
        const xx = j * 794 - 238 - x * 0.72;
        path(g, `M${xx} 302 l-49 -302 h23 l50 302Z`, '#261934');
      }
      oval(g, x, 0, 68, 8, '#28182d99');
      vela(g, f, { ...run(x), x, face: n < 15 ? 'ready' : 'mad', look: [0.69, -0.13] });
      for (let j = 0; j < 6; j++) burst(g, 54 + j * 172, 0, (x - j * 172 - 99) / 187, 61);
    } else if (i === 9) {
      const progress = ease(n, 3, 74);
      const scale = 390 / 534,
        step = walk(534 * progress),
        tip = -195 + 390 * progress;
      const count = 1 + 39 * progress;
      place(g, 0, -402, 0.57);
      skywalk(g, f, 0, 1800);
      g.restore();
      tackle(g, f, 0, count, 0);

      for (let j = 0; j < 4; j++) {
        const x = -155 + 100 * j;
        chalk(g, `M${x} -563 v-83 l-15 19 m15 -19 l15 19`, 0.089 * ease(count, 4 + j * 10, 10 + j * 10), 4);
      }
      const y = -167 + 6 * step.swing;
      vela(g, f, {
        ...step,
        x: tip - 106 * scale,
        y: -402,
        scale,
        grip: true,
        lean: 0.18 + 0.08 * step.swing,
        tilt: -0.15 + 0.07 * Math.sin(0.3 * n),
        wind: 0.92,
        face: n > 61 ? 'calm' : 'ready',
        look: [0.67, 0.65],
        hands: [
          [-68 - 20 * step.swing, -123],
          [106, y],
        ],
        elbows: [
          [-56 - 15 * step.swing, -158],
          [71, y + 17],
        ],
        bothFront: true,
      });
      glint(g, tip + 6, -402 + y * scale, 20 + 7 * Math.sin(count * pi));
    } else if (i === 10) {
      skywalk(g, f, 0, 780);
      const tug = snap(n, 11, 23) - ease(n, 55, 60),
        release = ease(n, 57, 73);
      const ring = n < 59 ? 0 : 15 * Math.sin((n - 59) * 0.86) * Math.exp(-0.093 * (n - 59));
      const pull = 29 * tug;
      const cord = `M108 -610 Q108 -284 ${108 + pull + ring} -205 Q108 -105 108 70`;
      line(g, cord, 11);
      line(g, cord, 7, '#e88c43');
      line(g, cord, 2, cream);
      small(g, f, 243, {
        lean: 0.23 - 0.31 * tug - 0.13 * release,
        tilt: -0.12 - 0.18 * release,
        face: n < 42 ? 'ready' : n < 85 ? 'shock' : 'calm',
        wind: 0.77,
        spring: ring * 0.06,
        grip: n < 59 ? true : 'rest',
        look: [0.66, 0.3 - 0.65 * release],
        hands: [
          [-62, -145],
          [135 - pull - 46 * release, -205 + 40 * release],
        ],
        elbows: [
          [-64, -163],
          [61, -162 + 18 * release],
        ],
        angles: [1.65, 0],
      });
      if (n >= 59 && n < 78) burst(g, 108, -205, (n - 59) / 19, 62);
      force(g, -58, -291, ease(n, 29, 74));
      glint(g, 14, -314, 39 * Math.sin(pi * ease(n, 65, 90)));
    } else if (i === 12) {
      const a = ease(n, 2, 51);
      cabin(g, f, 1 + 11 * a);
      oval(g, 57, -4, 61, 8, '#14132a98');
      vela(g, f, {
        sit: true,
        projection: 0.77,
        y: -4,
        face: n < 40 ? 'tired' : 'ready',
        lean: -0.035 + 0.1 * Math.sin(pi * a),
        tilt: 0.14 - 0.29 * snap(n, 35, 15),
        light: 'slats',
        dusk: ease(1 + 11 * a, 5, 9),
        look: [0.59, 0.93 - 1.36 * a],
        wind: 0.1,
      });
    } else if (i === 13) {
      const d = 800 * ease(u, 0.1, 0.94);
      bells(g, f, d, true);

      for (let j = 0; j < 5; j++) {
        const x = 500 + travel(200 * j);
        line(g, `M${x} 0 l-60 91`, 7, white);
        if (d >= j * 200) glow(g, x, 0, 49, '#ffb653');
        burst(g, x, 0, (d - j * 200) / 130, 67);
      }
      haul(g, f, d, u);
      frond(g, 1204 - d * 0.5, 288, 1.16, -0.5, f, true);
    } else if (i === 14) rigDetail(g, f, n, u);
    else {
      const a = snap(n, 40, 16),
        reach = snap(n, 7, 21) - ease(n, 63, 85);
      cabin(g, f, 12, a / 12);
      vela(g, f, {
        x: 38,
        lean: 0.14 * reach,
        face: n < 40 ? 'dry' : n < 80 ? 'joy' : 'dry',
        tilt: -0.16 + 0.22 * a - 0.13 * ease(n, 77, 87),
        light: 'slats',
        look: [0.69 - 0.66 * ease(n, 74, 81), 0.25 - 0.24 * ease(n, 74, 81)],
        wind: 0.18,
        hands: [
          [-60, -119],
          [71 + 68 * reach, -219 - 38 * reach],
        ],
        elbows: [
          [-54, -168],
          [99, -175 - 24 * reach],
        ],
        grip: true,
        angles: [1.5, -0.51 + 0.52 * a - 1.84 * (1 - reach)],
      });
      glint(g, 201, -300, 23 * Math.sin(pi * ease(n, 46, 67)));
    }
    // Carry a single sweep across the cut, keyed to the end of the outgoing shot.
    if ((i === 1 || i === 7 || i === 12) && whip > 0) {
      const h = v.h,
        x = v.x + h * (1.2 - 2.5 * whip);
      place(g, x, v.y, h, -0.19);
      path(g, 'M0 -1 H2.5 V1 H0Z', i === 1 ? '#fff6cf' : '#1b162f');
      line(g, 'M-.03 -1 V1 M-.08 -1 V1', 0.012, i === 1 ? '#ffd978' : '#ffb964');
      g.restore();
    }
  },
  { names }
);
