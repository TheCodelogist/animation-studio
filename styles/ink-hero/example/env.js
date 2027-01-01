import { moonlight, ink, cream, white, seed, place, rect, oval, cel, line, path, glow, glint, wash, hand, ease, burst } from 'styles/ink-hero/ink.js';

export function beacon(g, x, y, scale, angle, light, ray = true) {
  place(g, x, y, scale);
  cel(
    g,
    'M-66 84 L66 84 114 640 H-125Z',
    '#d4d5ee',
    '#64659b',
    'M-96 74 L96 74 85 155 20 127 32 246 5 218 26 666 H-143Z',
    'M56 110 L84 481 118 637 81 92Z'
  );
  for (let j = 0; j < 4; j++) {
    place(g, 9, 164 + j * 119);
    rect(g, -16, -7, 29, 61, '#33305a', 11, 2);
    rect(g, -10, -3, 17, 51, '#ffc980', 8);
    line(g, 'M-11 20 H10 M0 0 V49', 3);
    rect(g, -23, 46, 45, 6, '#9193bd', 1, 1);
    g.restore();
  }
  rect(g, -87, -82, 174, 164, wash(g, -80, 160, '#18132b', '#32609c', '#1c1740'), 5, 4);
  path(g, 'M-107 -77 Q-69 -137 -9 -142 L0 -178 8 -142 Q76 -127 108 -77Z', '#bd4257', 3);
  path(g, 'M-104 -79 Q-73 -127 -10 -140 Q-42 -119 -50 -79 L10 -98 V-79Z', '#62224b');
  line(g, 'M7 -139 Q68 -118 97 -83', 4, '#ffa879');
  for (let i = -1; i < 2; i++) rect(g, i * 78 - 6, -75, 12, 149, '#363654', 1, 2);
  for (let i = 0; i < 5; i++) rect(g, -86, -53 + i * 24, 170, 1, '#b9ffff78');
  const proj = Math.sin(angle),
    wide = Math.abs(Math.cos(angle));
  rect(g, -32, 42, 64, 32, '#a24444', 4, 3);
  rect(g, -54, -44, 108, 91, '#555782', 16, 3);
  rect(g, -52, -36, 104, 7, '#ffc688', 2);
  oval(g, proj * 41, 0, 16 + wide * 30, 49, '#fbba65', 4);
  oval(g, proj * 41, 0, 12 + wide * 28, 44, light ? '#fff1af' : '#475180', 3);
  for (let i = 0; i < 4; i++) oval(g, proj * 41, 0, (10 + wide * 26) * (1 - i * 0.19), 40 - i * 8, null, 1, light ? white : '#8595cc');
  path(g, 'M-86 10 L-35 -74 H-19 L-86 43Z M-60 73 L28 -74 H48 L-36 73Z', '#dbfcff28');
  rect(g, -105, 67, 210, 24, '#414266', 4, 3);
  for (let i = -4; i <= 4; i++) rect(g, i * 25 - 2, 35, 4, 33, '#444464', 0, 1.3);
  rect(g, -109, 30, 218, 7, '#737397', 3, 2);
  rect(g, -114, 77, 228, 12, '#b45355', 2, 3);
  if (light && ray) {
    place(g, proj * 41, 0, 1, 0, proj > 0 ? 1 : -1);
    g.globalCompositeOperation = 'screen';
    g.globalAlpha *= Math.min(1, Math.abs(proj) * 5);
    const end = 1700;
    path(g, `M0 -32 L${end} -238 V250 L0 32Z`, '#ffd36769');
    for (let i = -3; i < 4; i++) path(g, `M0 ${6 * i} L${end} ${65 * i + 12} v${i % 2 ? 14 : 42}Z`, '#ffeb9f42');
    g.globalAlpha = 1;
    glow(g, 0, 0, 260);
    glow(g, 0, 0, 130, '#ffb12a', 1);
    glint(g, 0, 0, 40 + wide ** 9 * 153, 0.24);
    g.restore();
  }
  if (light && !ray) glow(g, 0, 0, 245);
  g.restore();
}
export function boat(g, x, y, f, turn) {
  const bob = Math.sin(f * 0.14),
    port = 0.5 - 0.5 * turn,
    front = 1 - Math.abs(turn);
  const foam = seed(942);
  for (let j = 0; j < 47; j++) {
    const t = (f * 0.018 + foam()) % 1;
    const cx = x - turn * (84 + 390 * t),
      cy = y + (foam() - 0.5) * (29 + 49 * t) + 9;
    line(g, `M${cx} ${cy} l${turn * (13 + foam() * 86)} ${t * 6}`, foam() * 3, '#d1f9ff54');
  }
  place(g, x, y + 6 * bob, 1, 0.065 * bob + 0.17 * front);
  oval(g, 0, 1, 124, 11, '#112347b3');
  g.save();
  g.scale(0.48 + 0.52 * Math.abs(turn), 1);
  g.save();
  g.translate(port * 34, 0);
  const pole = port * 88;
  line(g, `M${-68 + pole} -48 L${-59 + pole} -132 L${10 - 46 * port} -132 ${75 - 167 * port} -40 M${-57 + pole} -128 L${32 - 110 * port} -43`, 3);
  g.save();
  g.translate(pole, 0);
  rect(g, -65, -144, 7, 100, '#d86c52', 1, 2);
  path(g, `M-65 -141 q-29 ${bob * 8} -57 -6 l16 10 -17 10 Q-97 -120 -65 -123Z`, '#ff673f', 2);
  g.restore();
  cel(g, 'M-67 -44 L-55 -88 H24 L43 -45Z', '#fff0b9', '#a68495', 'M-61 -92 L-18 -92 -16 -36 H-80Z', null);
  rect(g, -66, -94, 99, 9, '#eb5446', 2, 3);
  for (let i = 0; i < 3; i++) rect(g, -52 + i * 28, -78, 20, 24, '#ffc35d', 3, 3);
  glow(g, -5, -65, 69, '#ffa534');
  glint(g, 27, -88, 13 + bob * 5);
  g.restore();
  const prow = turn * 117;
  cel(
    g,
    `M-118 ${-47 - 11 * port} Q${prow} -39 121 ${-58 + 11 * port} L98 -12 Q89 8 -92 3Z`,
    '#db4447',
    '#702755',
    `M-120 -43 Q-61 -28 82 -39 L${prow * 0.46} 16 H-124Z`,
    'M91 -10 L120 -61 105 -58Z',
    4
  );
  line(g, `M-111 ${-40 - 11 * port} Q${prow * 0.5} -30 115 ${-51 + 11 * port}`, 6, cream);
  line(g, `M${prow} -46 l${-12 * turn} 42`, 2, ink);
  for (let i = 0; i < 3; i++) {
    oval(g, -26 - 35 * turn + i * 35, -23, 12, 13, '#373453', 2);
    oval(g, -26 - 35 * turn + i * 35, -23, 6, 7, '#aa4254', 1);
  }
  g.restore();
  g.restore();
  const rand = seed(673);
  for (let i = 0; i < 68; i++) {
    const a = rand() * 183 - 105,
      h = rand() * 44;
    path(g, `M${x + a + Math.sin(f * 0.24 + i) * 11} ${y + h + bob * 6 + 10} l${rand() * 39} -1 -13 3Z`, i % 5 ? '#160e38a8' : '#ff935899');
  }
  for (let i = 0; i < 95; i++) {
    const u = (rand() + f * 0.037) % 1,
      k = i % 2 ? 1 : -1;
    oval(
      g,
      x + k * (86 * (0.48 + 0.52 * Math.abs(turn)) + u * rand() * 97),
      y + 6 * bob + rand() * 13 - 4 - 105 * u * (1 - u) * rand(),
      (1 - u) * 13,
      rand() * 3,
      '#d2faffbc'
    );
  }
}
export function rocks(g, x, y, s) {
  place(g, x, y, s);
  cel(
    g,
    'M-130 9 L-73 -96 -51 -89 -12 -154 21 -128 50 -45 88 -66 114 5Z',
    '#585588',
    '#262044',
    'M-135 0 L-78 -85 -72 -15 -19 -151 1 -90 -11 -61 30 -16 72 -40 90 -67 119 17 H-140Z',
    'M-12 -155 L18 -120 42 -57 26 -117Z',
    2
  );
  path(g, 'M-141 2 Q-116 -10 -116 -32 Q-86 -5 -14 -10 L-44 0 Q71 -3 113 -15 L141 -4 67 8Z', '#8fb4e4');
  g.restore();
}
export function slam(g, n, hit) {
  const press = ease(n, 10, 13),
    go = ease(n, 3, 10),
    away = ease(n, 22, 44);
  rect(g, 40, -140, 210, 300, '#2c2c51', 2, 3);
  rect(g, 29, -78, 116, 156, wash(g, -75, 140, '#979cc4', '#32345e'), 7, 2);
  for (let i = -1; i <= 1; i += 2)
    for (let j = 0; j < 2; j++) {
      oval(g, 42 + j * 82, 65 * i, 5, 5, '#dfdcf7', 1.3);
      line(g, `M${39 + j * 82} ${65 * i + 2} l6 -4`, 1);
    }
  oval(g, 49, 0, 25, 56, '#f69b41', 2);
  oval(g, 42, 0, 21, 50, '#432a4d', 2);
  const rand = seed(42);
  for (let i = 0; i < 92; i++) {
    const x = rand() * 82 + 37,
      y = rand() * 130 - 65;
    path(g, `M${x} ${y} l3 -1 -2 2Z`, i % 2 ? '#fff6b580' : '#17163368');
  }
  const x = press * 19;
  rect(g, x, -35, 48 - x, 70, press > 0.5 ? '#ad3254' : '#9f2041', 5, 2);
  oval(g, x, 0, 15, 35, press > 0.5 ? '#ffad43' : '#ff4939', 2);
  line(g, `M${x - 11} -14 q6 -20 12 -15`, 2, cream);
  if (hit) {
    rect(g, -240, -170, 480, 340, ink);
    oval(g, x, 0, 15, 35, cream);
  }
  const pressHand = (g) => {
    place(g, x - 42 - 94 * (1 - go) - 90 * away, 0, 1, away * 0.24);
    cel(g, 'M-220 -10 L-67 -20 -28 -16 -27 20 -220 38Z', '#1bd4bb', '#187395', 'M-230 1 L-99 7 -130 -2 -25 9 V42 H-230Z', 'M-206 -17 L-20 -10 V-25Z', 2);
    rect(g, -47, -20, 20, 42, '#2b3051', 3, 2);
    rect(g, -43, -19, 4, 38, '#ffdb67');
    hand(g, 0, 0, { scale: 2.15 });
    if (hit) path(g, 'M-222 -14 L-25 -19 Q-21 -33 12 -27 Q31 -24 25 11 Q17 33 -27 20 L-222 40Z', cream);
    g.restore();
  };
  if (hit) pressHand(g);
  else moonlight(g, pressHand);
  burst(g, x - 14, 0, (n - 10) / 16, 107, hit);
  if (n > 16) glow(g, 20, 0, 90, '#ff7335', 0.66);
}

export function surf(g, f) {
  const rand = seed(981);
  for (let i = 0; i < 360; i++) {
    const y = rand() * 340 - 58,
      x = ((rand() * 1600 + f * 1.45) % 1600) - 830,
      k = Math.sin(f * 0.18 + i * 3.1);
    path(g, `M${x} ${y} l${32 + 24 * k} ${k * 3} -16 3 5 -2Z`, i % 5 === 0 ? '#f7f6ff85' : i % 2 ? '#09092e77' : '#88c9ff4d');
  }
}
