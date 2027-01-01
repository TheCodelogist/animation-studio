import { pi, ink, white, cream, seed, place, rect, oval, path, line, cel, wash, glow, chalk, quay } from 'styles/ink-hero/ink.js';

const steel = '#3e4571';
function wheel(g, x, y, r, turn) {
  place(g, x, y, r / 30, turn);
  oval(g, 0, 0, 30, 30, '#223054', 3);
  oval(g, 0, 0, 26, 26, '#ce6e38', 2);
  oval(g, 0, 0, 22, 22, '#ffbb56', 1.5);
  for (let j = 0; j < 6; j++) {
    g.rotate(pi / 3);
    oval(g, 0, 15, 4, 5, steel, 1.3);
  }
  oval(g, 0, 0, 9, 9, '#9faac0', 1.5);
  oval(g, 0, 0, 6, 6, steel, 1);
  g.restore();
}

export function dock(g, f, night = false, low = false) {
  const rand = seed(685);
  for (let j = -6; j <= 9; j++) {
    const x = j * 204;
    place(g, x, -26, 0.51 + rand() * 0.29, 0.04 * Math.sin(f * 0.082 + j));
    const mast = (rand() * 178 + 137) * (low ? 0.48 : 1);
    line(g, `M0 0 V${-mast} M-72 0 L0 ${-mast + 39} 80 -3`, 2, '#3e5477');
    path(g, `M-6 -39 L-7 ${-mast + 57} Q-56 -110 -58 -41Z`, '#fffbdfc9');
    line(g, `M-11 -43 L-13 ${-mast + 88} M-16 -44 L-23 -80`, 1.4, '#688bb0');
    path(g, `M3 ${-mast} q29 ${Math.sin(f * 0.18 + j) * 10} 64 10 L3 ${23 - mast}Z`, j % 2 ? '#e25455' : '#ffe3a8');
    path(g, 'M-94 -14 Q-8 -6 94 -20 L77 9 H-73Z', '#587294', 1.7, '#353752');
    line(g, 'M-86 -8 Q-7 -2 86 -14', 5, cream);
    line(g, 'M-96 12 H100', 3, '#d8fff7');
    g.restore();
  }
  quay(g, night);
  for (let i = 0; i < 54; i++) {
    const x = rand() * 3700 - 1850,
      y = rand() * 95;
    path(g, `M${x} ${y} l-90 6 -134 0 59 -7Z`, '#37255224');
  }
}
function metal(g, x, y, w, h) {
  rect(g, x, y, w, h, steel, 2, 2.6);
  rect(g, x + 2, y + 1.3, w - 4, 4, '#acbddd');
  rect(g, x + 1, y + h - 7, w - 2, 6, '#252444');
  for (const i of [x + 8, x + w - 8]) oval(g, i, y + h / 2, 3, 3, '#d7e3ea', 1);
}

function bell(g, d) {
  place(g, 0, -d / 40);
  line(g, 'M-161 -427 L0 -347 161 -427', 19);
  line(g, 'M-161 -427 L0 -347 161 -427', 13, '#854744');
  oval(g, 0, -336, 34, 34, '#82434a', 4);
  oval(g, 0, -338, 19, 20, ink, 4, '#e68c47');
  const shape = 'M-214 -23 Q-137 -78 -132 -199 C-128 -359 128 -359 132 -199 Q137 -78 214 -23Z';
  cel(
    g,
    shape,
    wash(g, -300, 290, '#ffdf7d', '#ea9646', '#d8733e'),
    '#944552',
    'M-156 -350 L41 -344 Q-69 -299 -51 -154 L-66 -181 Q-70 -110 -38 -69 Q-23 -52 147 -35 L-5 -6 H-239Z',
    'M24 -312 Q126 -270 123 -167 Q127 -87 189 -26 L207 -30 143 -162 141 -302Z',
    4
  );
  g.save();
  g.clip(new Path2D(shape));
  const rand = seed(77);
  for (let i = 0; i < 410; i++) {
    const x = rand() * 355 - 180,
      y = -rand() * 291 - 19;
    line(g, `M${x} ${y} l${rand() * 13} -2`, rand() * 2, i % 2 ? '#fff6bd4f' : '#51204942');
  }
  path(g, 'M29 -292 Q98 -275 96 -185 L85 -212 81 -193 Q75 -267 29 -292Z M97 -177 L110 -142 101 -149Z', '#fffac5');
  for (const y of [-238, -222, -79, -68]) {
    const d = `M-200 ${y - 6} Q0 ${y + 27} 200 ${y - 6}`;
    line(g, d, 9, '#67314b');
    line(g, d, 5, '#ffba52');
    line(g, d, 1, cream);
  }
  g.restore();
  rect(g, -221, -36, 442, 35, wash(g, -36, 35, '#ffdf72', '#dc7743', '#894053'), 6, 3);
  rect(g, -218, -32, 104, 26, '#874453');
  rect(g, 126, -34, 72, 6, cream);
  for (let j = -6; j <= 6; j++) oval(g, j * 32, -18, 4, 4, '#ed9c50', 1.5);
  path(g, 'M-69 -177 L-56 -190 H55 L69 -177 V-123 L56 -110 H-55 L-69 -123Z', '#412947', 3);
  line(g, 'M-63 -176 L-54 -184 H54 L63 -176 V-125 L54 -116 H-54 L-63 -125Z', 2, '#ffcf69');
  line(g, 'M-35 -160 C-32 -184 -1 -170 -13 -155 L-34 -132 H-8 M17 -170 V-140 Q17 -126 32 -134 M8 -158 H30', 7, cream);
  g.restore();
}

function flower(g, k, f) {
  place(g, 221, 0.1, 0.077);
  const a = -1.32 * (1 - k) + Math.sin(f * 0.23) * 0.05;
  path(g, 'M0 0 Q-57 -3 -58 -28 Q-20 -28 0 0 Q31 -39 50 -37 Q42 -2 0 0Z', '#689941', 2);
  place(g, 0, 0, 1, a);
  line(g, 'M0 2 Q9 -17 0 -40', 5, '#396435');
  place(g, 0, -46, 0.92, -a * 0.27);
  for (let j = 0; j < 9; j++) {
    g.rotate((2 * pi) / 9);
    oval(g, 0, -14, 5.5, 12, white, 1, '#52294c');
  }
  oval(g, 0, 0, 10, 10, '#ffae23', 1.6);
  g.restore();
  g.restore();
  g.restore();
}
export function tackle(g, f, d, lit = 0, bloom = 1) {
  for (const x of [-351, 277]) {
    rect(g, x, -762, 53, 767, steel, 3, 4);
    rect(g, x + 10, -762, 29, 759, '#6574a0');
    rect(g, x + 46, -762, 6, 762, cream);
    for (let y = -55; y > -740; y -= 82) metal(g, x - 3, y, 60, 19);
    metal(g, x - 16, -29, 86, 31);
  }
  metal(g, -379, -760, 745, 54);
  const bottom = -442 - d / 40;
  oval(g, 0, 1, 224, 8, '#46233782');
  bell(g, d);
  metal(g, -217, bottom - 4, 434, 31);
  metal(g, -217, -720, 434, 44);
  if (lit > 0) {
    g.save();
    g.globalAlpha *= Math.min(1, lit * 0.22);
    rect(g, -206, -678, 412, bottom + 678, '#201839b7');
    g.restore();
  }
  for (let j = 0; j < 40; j++) {
    const x = -195 + j * 10;
    rect(g, x - 2, -680, 4, bottom + 680, j < lit ? '#fffcb4' : '#ffad52', 0, 1.2);
    if (j < lit) line(g, `M${x} -676 V${bottom}`, 7, '#ffe34099');
    if (!(j % 2)) {
      wheel(g, x + 5, bottom, 4, (-(j + 1) * d) / 200);
      line(g, `M${x} ${bottom} a5 5 0 0 0 10 0`, 2.2, '#ffbe56');
      if (j !== 38) {
        wheel(g, x + 15, -680, 4, ((j + 2) * d) / 200);
        line(g, `M${x + 10} -680 a5 5 0 0 1 10 0`, 2.2, '#ffbe56');
      } else rect(g, -200, -692, 10, 15, '#cd6941', 3, 1.3);
    }
  }
  if (lit > 0) glow(g, -195 + lit * 10, -541, 98, '#fff07a', 0.37);
  const route = 'M195 -680 Q195 -707 222 -707 H296 Q323 -707 323 -680 V-196 Q323 -166 353 -166 H380';
  line(g, route, 10);
  line(g, route, 6, '#e68c40');
  line(g, route, 2, cream);
  wheel(g, 222, -680, 24, d / 24);
  wheel(g, 296, -680, 24, d / 24);
  wheel(g, 353, -196, 27, -d / 27);
  line(g, 'M327 -196 H353', 10, steel);
  rect(g, 230, -68, 32, 70, '#dce8f0', 3, 1);
  for (let i = 1; i < 12; i++) rect(g, 231, -5 * i, i % 4 ? 8 : 18, 0.85, ink);
  rect(g, 223, -22, 48, 4, '#ed173c', 0.6, 0.55);
  flower(g, bloom, f);
  rect(g, 508, -158, 13, 157, '#53435e', 2, 1.5);
  metal(g, 497, -12, 36, 14);
  rect(g, 500, -161, 29, 7, '#6d6683', 1, 1.5);
}

// Travel plus the paid-out tail must equal the distance pulled, in 200 units per metre.
export const travel = (d) => d * 0.89;
export function rope(g, d, f) {
  const end = 533 + travel(d);
  const y = -166;
  rect(g, 378, y - 5, end - 378, 10, '#c5663f', 3, 1.6);
  rect(g, 379, y - 4, end - 380, 5, '#ffcd72', 2);
  for (let x = end - 6 + ((d - travel(d)) % 7); x > 380; x -= 7) {
    line(g, `M${x} ${y - 4} l-5 8`, 1.15, '#75344e');
    line(g, `M${x - 2} ${y - 4} l-2 3`, 1, cream);
  }

  place(g, end, y);
  const l = 66 + d - travel(d),
    sway = 6 * Math.sin(0.15 * f) + l * 0.03;
  const trail = `M-3 0 C56 0 93 9 94 47 Q97 60 ${94 + sway} ${l}`;
  line(g, trail, 12);
  line(g, trail, 9.5, '#b25336');
  line(g, trail, 6, '#ffbd61');
  g.save();
  g.lineCap = 'butt';
  g.setLineDash([1.45, 5.55]);
  g.lineDashOffset = travel(d) - d;
  line(g, trail, 9, '#853f4a');
  g.restore();
  place(g, 94 + sway, l, 1, -0.09);
  rect(g, -8, -9, 16, 18, '#ef4145', 2, 1.8);
  rect(g, -7, -6, 14, 4, white);
  g.restore();
  g.restore();
}

export function force(g, x, y, u) {
  place(g, x, y);
  const shadow = g.createRadialGradient(0, 9, 47, 0, 9, 171);
  shadow.addColorStop(0, '#165398bc');
  shadow.addColorStop(1, '#16539800');
  rect(g, -180, -164, 362, 362, shadow);
  chalk(
    g,
    'M-58 -30 L-72 4 H-44 M-50 -22 V22 M-18 -3 C-43 5 -40 -35 -22 -29 C-4 -23 -22 11 -34 22 M10 -29 C-8 -29 -9 23 10 22 C26 22 29 -29 10 -29Z M46 22 V-29 L77 22 V-28',
    u * 0.32,
    3.4
  );
  chalk(g, 'M-81 48 H82 M59 37 L82 48 59 60', Math.max(0, u - 0.48) * 0.4, 3);
  g.restore();
}

export function clock(g, x, y, r, hour, alarm = 0) {
  place(g, x, y, r / 64);
  oval(g, 0, 0, 64, 64, '#a64e42', 3);
  oval(g, 0, -2, 61, 61, '#ffca63', 2);
  oval(g, 0, 0, 55, 55, '#263054', 2);
  oval(g, 0, 0, 50, 50, wash(g, -50, 100, '#d7b796', '#fff2bd', '#ffd387'), 1);
  for (let j = 0; j < 60; j++) {
    g.rotate(pi / 30);
    line(g, j % 5 ? 'M0 -46 V-43' : 'M0 -47 V-38', j % 5 ? 0.9 : 3);
  }
  for (const [a, h, w, c] of [
    [hour / 12, 26, 6, ink],
    [hour, 40, 3, ink],
    [alarm, 44, 2.5, '#e42f3c'],
  ]) {
    place(g, 0, 0, 1, a * 2 * pi);
    line(g, 'M0 8 V-' + h, w, c);
    if (c !== ink) path(g, 'M0 -46 L-5 -36 H5Z', c);
    g.restore();
  }
  oval(g, 0, 0, 5, 5, '#ef5137', 1.7);
  path(g, 'M-46 -20 Q-31 -49 -10 -48 L-37 23Z M-6 -46 L-26 14 3 -47Z', '#ffffff44');
  g.restore();
}

export function pillow(g, x, y, a) {
  place(g, x, y, 1, a);
  cel(
    g,
    'M-74 -55 Q-60 -49 -49 -46 Q-8 -63 52 -44 L76 -54 68 -32 C76 -10 58 -11 57 6 Q56 24 68 34 L74 52 45 43 Q0 59 -50 43 L-77 51 -67 32 Q-54 19 -57 5 C-58 -9 -76 -14 -65 -34Z',
    '#fff4dd',
    '#b59ec8',
    'M-72 -42 Q-57 -24 -64 25 L-40 14 -51 33 Q2 47 47 32 L36 14 69 37 87 67 H-83Z',
    'M-60 -56 L-35 -37 45 -45 60 -56Z',
    3
  );
  line(g, 'M-65 -34 L-39 -18 M68 -32 L39 -19 M-53 39 L-39 23', 2, '#97688e');
  for (const sign of [-1, 1]) {
    place(g, 62 * sign, 7, 1, 0, sign);
    line(g, 'M-6 -6 l-22 -7 19 12 M-6 11 l-16 12', 1.7, '#a57385');
    cel(
      g,
      'M13 -10 Q8 -20 -6 -15 L-17 -12 C-24 -11 -22 -5 -18 -5 Q-26 0 -19 3 Q-23 8 -16 10 Q-17 15 -10 15 L5 13 Q17 10 15 -4Z',
      '#eaab77',
      '#b46465',
      'M-25 -6 Q-2 8 5 3 L15 -5 19 23 H-24Z',
      'M-22 -15 L6 -20 10 -13 -21 -8Z',
      1.7
    );
    line(g, 'M-18 -5 L-4 -8 M-19 3 L-3 -1 M-16 10 L-3 6', 1.38);
    path(g, 'M12 -8 Q10 -12 4 -8 L-2 -1 Q-6 5 0 7 Q3 7 8 3', '#eaab77', 1.6);
    line(g, 'M-1 0 l3 -2 2 2', 1, '#b46465');
    g.restore();
  }
  g.restore();
}

export function cabin(g, f, hour, alarm = 0) {
  const dusk = Math.max(0, Math.min(1, (hour - 5) / 4));
  rect(g, -720, -610, 1440, 940, wash(g, -500, 600, '#101932', '#375185', '#322a50'));
  const rand = seed(810);
  for (let i = 0; i < 520; i++) {
    const x = rand() * 920 - 460,
      y = rand() * 670 - 555;
    line(g, `M${x} ${y} l${rand() * 36} -4`, rand() * 4, '#83abee14');
  }
  path(g, 'M-590 117 L590 -224 V380 H-590Z', wash(g, -138, 387, '#1a1b37', '#5e5072'));
  line(g, 'M-590 116 L590 -225', 14, '#1e1937');
  for (let j = 0; j < 20; j++) line(g, `M${j * 61 - 640} ${103 - j * 17.6} l340 196`, 2, '#16172e88');
  place(g, -163, -255, 1, -0.18);
  rect(g, -152, -144, 292, 236, '#171732', 9, 6);
  rect(g, -140, -130, 268, 212, wash(g, -120, 210, '#3172a4', '#a9dcf3', '#426498'), 4, 3);
  g.save();
  g.globalAlpha = 1 - dusk;
  rect(g, -140, -130, 268, 212, wash(g, -130, 212, '#8bdefe', '#fffde4', '#ffcf93'), 4);
  g.restore();
  oval(g, -67, -67 + 125 * (1 - dusk), 32, 32, '#eefcff');
  glow(g, -67, -67, 129, '#83cfff', 0.79);
  for (let j = 0; j < 13; j++) rect(g, -137, -122 + j * 16, 262, 4, '#23355a');
  rect(g, 5, -140, 9, 229, '#212242');
  rect(g, -164, 85, 319, 14, '#6074a3', 3, 3);
  g.restore();
  for (let j = 0; j < 7; j++) path(g, `M-287 ${-359 + j * 19} l278 -50 406 331 -186 48Z`, '#8dceff0a');
  for (let x = 88; x < 480; x += 82) {
    rect(g, x, -469, 79, 280, '#26325459', 6, 1.5);
    for (let y = -443; y < -200; y += 123) oval(g, x + 12, y, 3, 3, '#8080a5', 1);
  }
  rect(g, 90, -342, 174, 287, '#482b43', 10, 4);
  rect(g, 101, -329, 151, 261, '#684050', 5, 2);
  rect(g, 122, -198, 109, 127, '#1d1d3b', 6, 3);
  const swing = 0.34 * Math.sin(f * 0.16);
  place(g, 177, -204, 1, swing);
  line(g, 'M0 0 V95', 5, '#f7ab51');
  oval(g, 0, 93, 17, 17, '#ffd775', 2);
  g.restore();
  clock(g, 177, -257, 70, hour, alarm);
  glow(g, 177, -257, 155, '#ff9149', 0.36);
  for (const [x, y] of [
    [-125, 31],
    [83, -46],
    [-195, 3],
  ]) {
    rect(g, x, y, 16, 80, '#211a34', 3, 2);
    rect(g, x + 3, y + 2, 4, 67, '#46385b');
  }
  path(g, 'M-213 -24 L16 -97 107 -73 -121 9Z', '#29213c', 3);
  path(g, 'M-121 9 L107 -73 V-46 L-121 42Z', '#15132a', 3);
  path(g, 'M-210 -35 L7 -103 98 -80 -121 0Z', '#58668d', 2);
  line(g, 'M-199 -30 L-121 -4 95 -78', 4, '#a4afc3');
  glow(g, -162, -201, 630, '#ffba77', 0.69 * (1 - dusk));
}

export function skywalk(g, f, x, width) {
  const rand = seed(438);
  rect(g, x - width, -1500, width * 2, 2000, wash(g, -430, 560, '#63d1f740', '#c8f5ffba', '#249dcddd'));
  glow(g, x + 294, -301, 321, '#ffffff', 0.98);
  oval(g, x + 294, -301, 26, 26, white);
  for (let j = -10; j < 25; j++) {
    const xx = j * 69 - x * 0.13,
      y = -62 + rand() * 123;
    path(g, `M${xx} ${y} h44 l-8 5 h-31Z`, '#405e8f9e');
    path(g, `M${xx + 21} ${y - 3} l2 -32 16 32Z`, '#f9ffffc4');
    line(g, `M${xx + 23} ${y} v-37`, 1, '#659abd');
    line(g, `M${xx - 29} ${y + 6} h74`, 1.8, '#d0fff7');
    for (let k = 0; k < 7; k++) {
      const r = rand() * 48 + 14;
      oval(g, xx + rand() * 84, y + 56, r, r * 0.85, '#ebffff6b');
    }
  }
  for (let j = 0; j < 62; j++) {
    const xx = x + ((rand() * 2100 + 2100 - f * 3) % 2100) - 1050;
    path(g, `M${xx} ${-rand() * 450} l${rand() * 167} -3 -24 2Z`, '#ffffffa1');
  }
  for (let j = -3; j < 13; j++) {
    const xx = j * 175;
    rect(g, xx, -148, 8, 154, '#443453', 2, 1.5);
    rect(g, xx, -145, 3, 145, '#ffde8a');
    line(g, `M${xx} -143 h175 M${xx} -76 h175`, 4, '#4b3959');
    if (j % 3 === 0) path(g, `M${xx} -143 q-55 ${Math.sin(f * 0.15) * 12} -89 16 l88 18Z`, '#f74143', 2);
  }
  metal(g, -600, -1, 2800, 40);
  for (let j = -4; j < 16; j++) {
    const xx = j * 130;
    line(g, `M${xx} 38 l65 88 65 -88`, 17, '#402941');
    line(g, `M${xx} 35 l65 88 65 -88`, 5, '#ee8947');
  }
}
