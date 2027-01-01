// Deadpan Toon World. Paint the moving cels at output resolution, after the lens pass on the set.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const ink = '#260962',
  clamp = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, u) => a + (b - a) * u;
export function ease(x, a = 0, b = 1) {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export const beat = (x, a, n = 14) => {
  const u = (x - a) / n;
  return -0.09 * ease(u, -0.34, 0) + 1.19 * ease(u, 0, 0.62) - 0.1 * ease(u, 0.62, 1);
};
const { PI, sin, cos } = Math;
export function path(g, d, fill, w = 0, c = ink) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (w) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke(p);
  }
}
export function oval(g, x, y, a, b, fill, w, c) {
  const p = new Path2D();
  p.ellipse(x, y, a, b, 0, 0, 2 * PI);
  path(g, p, fill, w, c);
}
export function rect(g, x, y, a, b, r, fill, w, c) {
  const p = new Path2D();
  p.roundRect(x, y, a, b, r);
  path(g, p, fill, w, c);
}
export function line(g, points, w, c = ink) {
  const p = new Path2D();
  for (const [x, y] of points) p.lineTo(x, y);
  path(g, p, null, w, c);
}
export function grad(g, x, y, a, b, ...colors) {
  const v = g.createLinearGradient(x, y, a, b);
  colors.forEach((c, i) => v.addColorStop(i / (colors.length - 1), c));
  return v;
}
const tint = (c, u) =>
  '#' +
  [1, 3, 5]
    .map((i, j) =>
      Math.round(mix(parseInt(c.slice(i, i + 2), 16), u < 0 ? [41, 13, 90][j] : 255, Math.abs(u)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const arc = (g, x, y, a, b, h, w, c = ink) => {
  const p = new Path2D();
  p.moveTo(x, y);
  p.quadraticCurveTo((x + a) / 2, (y + b) / 2 + h, a, b);
  path(g, p, null, w, c);
};

// Head space is 100 units across. Turn and gaze are independent.
const faces = {
  dry: [9, 0, 0, 'flat'],
  pleased: [11, 0, 1, 'crook'],
  doubtful: [7, -1, -1, 'flat'],
  ready: [14, 2, 4, 'crook'],
  bright: [17, -2, 0, 'smile'],
  alarm: [19, -5, -3, 'o'],
  glum: [17, -2, -5, 'frown'],
  cross: [10, 1, 5, 'frown'],
  laugh: [0, -2, 0, 'grin'],
};
function head(g, L, p, w, f) {
  const t = p.turn || 0,
    h = L.hair,
    cut = L.cut,
    sw = p.sway || 0;
  const hair = grad(g, -30, -51, 25, 5, tint(h, 0.14), h, tint(h, -0.24)),
    gloss = tint(h, 0.31);
  if (cut === 'bob') {
    path(g, 'M-49 -8 Q-53 28 -62 40 Q-34 55 0 47 Q44 56 59 39 Q50 18 50 -6Z', hair, w);
    arc(g, -46, 7, -53, 38, 5, 1.4, gloss);
  }
  if (cut === 'puffs')
    for (const s of [-1, 1]) {
      g.save();
      g.translate(s * (43 + sw * 2), -34 + s * sw * 5);
      oval(g, 0, 0, 22, 22, hair, w);
      arc(g, -15, -6, 6, -15, -10, 3, gloss);
      g.restore();
    }
  const skin = g.createRadialGradient(-9, -14, 15, -3, -6, 56);
  skin.addColorStop(0, tint(L.skin, 0.26));
  skin.addColorStop(0.76, L.skin);
  skin.addColorStop(0.94, tint(L.skin, -0.11));
  skin.addColorStop(1, tint(L.skin, -0.18));
  oval(g, 0, 0, 50, 50, skin, w);
  g.save();
  const k = Math.abs(t);
  path(
    g,
    `M-49 9 C-61 -34 -25 -59 7 -53 Q56 -50 49 8 Q${39 + 9 * t} 1 ${37 + 10 * t} -19 Q${t * 27} -36 ${-37 + 10 * t} -19 Q${-39 + 9 * t} 1 -49 9Z`,
    hair,
    w,
  );
  g.translate(t * (cut === 'wool' ? 1 : 4), 0);
  g.rotate(sw * 0.043);
  if (cut === 'curl') {
    path(
      g,
      'M-46 -5 C-63 -13 -55 -39 -39 -39 C-51 -62 -16 -70 -5 -59 C12 -77 38 -60 34 -46 C56 -47 58 -16 37 -19 Q23 -18 20 -28 Q6 -20 -7 -30 Q-20 -20 -32 -26Z',
      hair,
      w,
    );
    path(g, 'M-35 -47 Q-31 -56 -19 -52 M2 -54 Q14 -62 24 -50 M38 -39 Q44 -38 44 -33', null, 3, gloss);
  } else if (cut === 'wave') {
    path(g, 'M-37 -25 C-28 -67 6 -53 38 -69 Q41 -59 36 -54 L49 -59 Q53 -19 16 -22 Q-11 -34 -37 -25Z', hair, w);
    path(g, 'M-19 -37 C-2 -49 15 -40 30 -53 M-5 -36 Q10 -33 19 -34', null, 2.5, gloss);
  } else if (cut === 'bob' || cut === 'puffs') {
    path(g, 'M-49 -4 C-60 -67 31 -76 48 -24 Q21 -22 8 -32 C-2 -20 -34 -19 -49 -4Z', hair, w);
    path(g, 'M-41 -25 Q-34 -40 -14 -44 M-37 -20 Q-24 -26 -20 -33 M20 -43 Q30 -40 34 -34', null, 2, gloss);
    line(
      g,
      [
        [-36, -30],
        [-26, -22],
      ],
      5,
      ink,
    );
    line(
      g,
      [
        [-36, -30],
        [-26, -22],
      ],
      2.8,
      L.trim,
    );
  } else if (cut === 'wool') {
    oval(g, -11 + sw * 4, -60, 10, 10, L.trim, w);
    path(g, 'M-51 -12 Q-55 -60 -12 -58 Q46 -62 51 -19Z', L.top, w);
    path(g, 'M-52 -10 Q-7 -26 52 -15 L51 -28 Q-12 -38 -52 -23Z', L.trim, w);
    for (let x = -44; x < 48; x += 7)
      line(
        g,
        [
          [x, -28 + x * x * 0.003],
          [x, -21 + x * x * 0.003],
        ],
        1,
        tint(L.trim, -0.24),
      );
  } else {
    path(g, 'M-43 -15 Q-35 -53 15 -45 M-38 -20 Q-25 -41 4 -40', null, 2, gloss);
  }
  g.restore();
  if (p.back) {
    oval(g, 0, 0, 50, 50, hair, w);
    if (cut === 'curl') path(g, 'M-48 -7 Q-56 -34 -32 -43 Q-6 -62 26 -41 Q55 -31 46 -6', hair);
    if (cut === 'bob') path(g, 'M-48 -8 Q-45 3 -60 40 Q-4 56 58 39 Q47 6 48 -9', hair);

    path(g, 'M-38 1 Q-26 38 18 36', null, 3, gloss);
    if (cut === 'wool') path(g, 'M-51 -11 Q-5 -24 52 -15 L51 -28 Q-12 -38 -52 -23Z', L.trim, w);
    return;
  }
  g.save();
  const eyeY = 7 + (p.nod || 0) * 8;
  g.translate(22 * t, eyeY);
  g.scale(1 - 0.32 * k, 1);
  const [open, lift, slope, mouth] = faces[p.face || 'dry'],
    gaze = p.look || 0;
  const blink = p.blink ?? (f + L.seed * 31) % 97 < 3;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 20 + gaze * 2, 0);
    const edge = clamp((Math.abs(t * 22 + s * 20) - 24) / 16);
    const y = Math.max(
      -15 + lift - (s === 1 && ['doubtful', 'pleased'].includes(p.face) ? 5 : 0),
      (cut === 'wool' ? -11 : -15) + edge * 8 - eyeY,
    );
    arc(g, -12, y + s * slope, 11, y - s * slope, p.face === 'pleased' && s === 1 ? -5 : -1.6, L.bold ? 6 : 4.75);
    if (blink || !open) arc(g, -9, 2, 9, 2, !open ? -10 : 5, 3.5);
    else {
      const lid = 7 - open * 0.64;
      g.save();
      g.beginPath();
      g.rect(-14, lid - 0.7, 28, 26);
      g.clip();
      oval(g, gaze * 2, lid + open - 10, 9.75, 10, grad(g, 0, -5, 3, 13, ink, '#391070'));
      if (open > 12) {
        oval(g, -3 + gaze * 2, lid + 4, 1.5, 1.5, '#fff');
        oval(g, 3 + gaze * 2, lid + open - 4, 0.78, 0.78, '#ecdfff');
      }
      g.restore();
      arc(g, -8.6, lid + 0.7, 8.6, lid + 0.7, open > 14 ? -3 : 1, 2.5);
      if (L.lash)
        line(
          g,
          [
            [s * 9, lid],
            [s * 12, lid - 3],
          ],
          2.3,
        );
    }
    if (L.freckles)
      for (const [x, y] of [
        [-3, 15],
        [2, 13],
        [6, 16],
      ])
        oval(g, s * x, y, 1, 1, '#ce867e');
    if (L.glasses) oval(g, 0, 0, 17, 17, null, 1.8, '#67334b');
    g.restore();
  }
  if (L.glasses) arc(g, -3 + gaze * 2, -2, 3 + gaze * 2, -2, -3, 2, '#67334b');
  const m = p.mouth || mouth;
  if (m === 'o') oval(g, 0, 20, 4.4, 4.9, ink);
  else if (m === 'grin') {
    path(g, 'M-11 16 L11 16 Q7 35 -7 26Z', ink, 2);
    arc(g, -4, 25, 6, 24, -3, 3, '#ff898d');
  } else {
    const a = m === 'flat' ? 5 : 8;
    arc(g, -a, 20, a, m === 'crook' ? 17 : 20, { flat: 0, smile: 7, crook: 5, frown: -4 }[m], 3.8);
  }
  g.restore();
}

// Empty hands rotate around the palm. A loaded hand instead pivots about its prop.
export function hand(g, w, L, kind = 'open', prop, curl = 1) {
  if (prop || kind === 'grip') return hold(g, w, L, 1, [-60, -12], { x: 0, y: 0, prop });
  const c = L.skin,
    shade = tint(c, -0.15);
  oval(g, 0, 0, 11, 10, grad(g, -5, -5, 5, 8, c, shade), w);
  const finger = (x, y, a, b, r = 7.2) => {
    const v = [
      [x, y],
      [a, b],
    ];
    line(g, v, r + w * 2, ink);
    line(g, v, r, grad(g, x - 3, y - 2, a + 3, b + 3, tint(c, 0.24), c, shade));
    line(
      g,
      [
        [x - 1, y - 1],
        [mix(x, a, 0.55) - 1, mix(y, b, 0.55) - 1],
      ],
      1.25,
      '#ffffff88',
    );
    if (b - y > 10) {
      arc(g, a - 2, b - 4, a + 2, b - 4, 1, 0.38, shade);
      oval(g, a, b - 0.25, 1.87, 2.32, tint(c, 0.28), 0.35, shade);
    }
  };
  for (let j = -1; j <= 1; j++) {
    const fold = kind === 'fist' || (kind === 'point' && j !== -1) ? curl : 0;
    finger(6.8 * j, 5, j * (9 - 2 * fold), (j ? 17 : 20) - fold * (j ? 10 : 13), 6.9);
  }
  finger(8, -5, kind === 'fist' ? 1 : 15, kind === 'fist' ? 1 : 5, 7.5);
}
function strokeLimb(g, points, r, w, c) {
  const [x, y] = points[0],
    [a, b] = points.at(-1);
  line(g, points, r + w * 2, ink);
  line(g, points, r, grad(g, x - 8, y - 8, a + 9, b + 4, tint(c, 0.13), c, tint(c, -0.19)));
  line(
    g,
    points.map(([x, y]) => [x - 5, y - 3]),
    r * 0.36,
    '#ffffff23',
  );
  line(
    g,
    points.map(([x, y]) => [x + 5, y + 4]),
    r * 0.28,
    '#26085920',
  );
  const [u, v] = points[1];
  line(
    g,
    [
      [mix(x, u, 0.16) - 7, mix(y, v, 0.16) - 4],
      [mix(x, u, 0.73) - 7, mix(y, v, 0.73) - 4],
    ],
    1.15,
    '#ffffff47',
  );
}
// The hand extends the forearm along its axis. Intersect the two reach
// circles on a fixed side so a moving target cannot flip the elbow.
const armLength = 36;
export function solveArm(start, x, y, bend, extension = 0, length = armLength) {
  const [sx, sy] = start;
  const fore = length + extension;
  const min = Math.sqrt(length ** 2 + fore ** 2 - 2 * length * fore * cos((PI * 50) / 180));
  const dx = x - sx,
    dy = y - sy;
  const reach = Math.min(length + fore, Math.max(min, Math.hypot(dx, dy)));
  const angle = Math.atan2(dy, dx);
  const along = (reach ** 2 + length ** 2 - fore ** 2) / (2 * reach);
  const height = Math.sqrt(Math.max(0, length ** 2 - along ** 2)) * bend;
  const ex = sx + cos(angle) * along - sin(angle) * height;
  const ey = sy + sin(angle) * along + cos(angle) * height;
  const tx = sx + cos(angle) * reach,
    ty = sy + sin(angle) * reach;
  const wrist = [mix(ex, tx, length / fore), mix(ey, ty, length / fore)];
  return { elbow: [ex, ey], wrist, target: [tx, ty] };
}

// Pump from the shoulder, keeping the fist ahead of the elbow even
// during the back swing.
export function runningHand(start, direction, side, phase) {
  const a = side === direction ? -0.14 + 0.62 * phase : -0.91 + 0.58 * phase;
  const b = a + PI / 2;
  return [start[0] + direction * armLength * (sin(a) + sin(b)), start[1] + armLength * (cos(a) + cos(b))];
}

export function hold(g, w, L, side, start, hand) {
  const { angle = 0, grip = 'pole', prop } = hand;
  const { top, trim, skin } = L;
  const basket = grip === 'basket' || grip === 'rope';
  const cup = grip === 'cup',
    flat = grip === 'camera' || grip === 'card';
  const pinch = grip === 'pinch',
    phone = grip === 'phone';
  const shade = tint(skin, -0.16),
    light = tint(skin, 0.23);
  const reach = cup ? 30 : basket ? 20 : 22;
  // Keep the far edge of the cup clear of the shoulder even when a
  // target is pulled in too close. The fingers need room beyond the cuff.
  const tx = cup ? start[0] + side * Math.max(60, side * (hand.x - start[0])) : hand.x;
  const {
    elbow,
    wrist: [ax, ay],
    target: [x, y],
  } = solveArm(start, tx, hand.y, basket ? -side : side, reach);
  // End the sleeve under the cuff, before its round cap can peek
  // through the narrower wrist.
  const points = [start, elbow, [mix(ax, elbow[0], 0.29), mix(ay, elbow[1], 0.29)]];
  strokeLimb(g, points, 23, w, top);
  if (!basket) {
    const [ex, ey] = elbow;
    const dx = (ex - ax) / armLength,
      dy = (ey - ay) / armLength;
    line(
      g,
      [
        [ex - side * dy * 11, ey + side * dx * 11],
        [ex - dx * 12 - side * dy * 11, ey - dy * 12 + side * dx * 11],
      ],
      w * 0.78,
      '#30164a74',
    );
  }
  if (L.lamp) {
    arc(g, start[0] - 8, start[1] - 6, start[0] + 8, start[1] - 6, -7, 3, '#ffe09d9c');
    const edge = [
      [ax + side * 8, ay + 2],
      [elbow[0] + side * 8, elbow[1]],
    ];
    line(g, edge, 1.75, '#88dfffaa');
    oval(g, elbow[0] + side * 6, elbow[1] + 4, 2, 1.3, '#bfeeff');
  }
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const near = basket || grip === 'card' ? side : -side;
  g.scale(near, 1);
  const u = near * ((ax - x) * cos(angle) + (ay - y) * sin(angle)),
    v = (ay - y) * cos(angle) - (ax - x) * sin(angle),
    a = Math.atan2(u, -v);
  g.save();
  g.translate(u, v);
  g.rotate(a);
  rect(g, -12, -6, 24, 12, 3, grad(g, -12, 0, 12, 0, tint(trim, -0.2), trim, trim, tint(trim, -0.14)), w);
  for (let i = -8; i <= 8; i += 4)
    line(
      g,
      [
        [i, -3],
        [i, 3],
      ],
      0.8,
      '#3310554f',
    );
  g.restore();
  const finger = (x, y, dx, dy, r = 5.8) => {
    const p = [
      [x, y],
      [dx, dy],
    ];
    line(g, p, r + w * 1.65);
    line(g, p, r, grad(g, x - 1, y - 3, dx + 1, dy + 3, light, skin, skin, shade));
    if (Math.hypot(dx - x, dy - y) > 8)
      line(
        g,
        [
          [x, y - 1],
          [mix(x, dx, 0.63), mix(y, dy, 0.63) - 1],
        ],
        0.8,
        '#ffffff88',
      );
  };
  const palm = (x, y, r, h) => {
    const p = new Path2D();
    p.ellipse(x, y, r, h, 0, 0, 2 * PI);
    const c = grad(g, x - r, y - h, x + r, y + h, light, skin, skin, shade);
    g.save();
    g.translate(u, v);
    g.rotate(a);
    g.beginPath();
    g.rect(-80, 5, 160, 90);
    g.clip();
    g.rotate(-a);
    g.translate(-u, -v);
    const wrist = [
      [u, v],
      [x + (!basket ? 3 : 0), y],
    ];
    line(g, wrist, 15 + 2 * w);
    path(g, p, c, w);
    line(g, wrist, 15, c);
    g.restore();
    g.save();
    g.translate(u, v);
    g.rotate(a);
    line(
      g,
      [
        [-9, 5],
        [9, 5],
      ],
      w,
    );
    g.restore();
  };
  if (basket) palm(0, -3, 13, 10);
  else if (cup) palm(5, 3, 18, 13);
  else if (grip === 'card') palm(-3, 3, 12, 12);
  else if (flat) palm(7, 3, 10, 15);
  else palm(6, 3, 11, 13);
  if (pinch) {
    finger(10, 1, -4, -6, 7);
    for (let i = 0; i < 3; i++) finger(12, 2 + i * 4, 6 + i * 1.6, 5 + i * 4, 5);
  }
  g.save();
  g.scale(near, 1);
  prop?.(g, w, side);
  g.restore();
  if (cup) {
    for (let i = 3; i >= 0; i--) {
      const y = -7.4 + i * 6.2;
      const x = -17 + i * 0.98;
      finger(x, y, x + 5.5 - (i === 3 ? 2 : 0), y + 0.6, 5.3);
    }
    finger(18, 4, 7, -3, 8.7);
  } else if (basket) {
    for (let i = 0; i < 4; i++) finger(-10 + i * 6.4, -3, -9 + i * 6.4, 4 + 2 * sin(i), 5.7);
    finger(12, -6, 5, -1, 7);
  } else if (grip === 'card') {
    finger(-9, 5, 6, -4, 8);
  } else if (flat) {
    for (let i = 0; i < 4; i++) finger(4, -10 + i * 6.4, -4 + Math.abs(i - 1), -9 + i * 6.3, 5.8);
  } else if (pinch) {
    finger(12, 4, 1, -2, 7.6);
  } else if (phone) {
    for (let i = 0; i < 3; i++) finger(-10, -2 + i * 6, -6, -1 + i * 6, 5.2);
    finger(12, 4, 3, -2, 7.5);
  } else {
    for (let i = 0; i < 4; i++) finger(-6, -9 + i * 6, 4 - i, -8 + i * 6, 5.5);
    finger(9, 2, 2, -6, 7.5);
  }
  g.restore();
}

export function gait(distance, running = false) {
  const stride = running ? 236 : 126,
    contact = running ? 0.35 : 0.5;
  const phase = (distance * 100) / stride,
    a = phase * 2 * PI;
  const feet = [0, 0.5].map((offset) => {
    const u = (((phase + offset) % 1) + 1) % 1,
      v = clamp((u - contact) / (1 - contact));
    return [stride * (contact * 0.5 - Math.min(contact, u) + contact * ease(v)), -(running ? 40 : 15) * sin(v * PI) ** 2];
  });
  return { feet, swing: cos(a - PI * contact + 0.95), bob: (running ? 9 : 3) * cos(a * 2 + 0.5), run: running };
}
// On a finite path each swing connects two fixed floor points, including the last short step.
export function journey(from, to, u, size = 1, run = false) {
  const dx = to[0] - from[0],
    dz = to[1] - from[1],
    length = Math.hypot(dx, dz);
  const count = Math.max(2, Math.round(length / (size * (run ? 1.29 : 0.6))));
  const phase = clamp(u) * count,
    j = Math.min(count - 1, Math.floor(phase)),
    v = phase - j;
  const weight = ease(phase, 0, 0.75) * ease(count - phase, 0, 0.75);
  const feet = [1, -1].map((s, i) => {
    const move = j - ((j + i) % 2),
      a = move < 2 ? 0 : (move - 0.5) / count,
      b = move < 0 ? 0 : move >= count - 2 ? 1 : (move + 1.5) / count;
    const k = move === j ? ease(v) : 1,
      d = mix(a, b, k) - u;
    return [
      (dx * d * 100) / size +
        s * (15 - 12 * ease(length, 0.8, 2) * ease(mix(a, b, k), 0, 1 / count) * ease(mix(a, b, k), 1, 1 - 1 / count)),
      -(run ? 49 : 15) * sin(k * PI),
      (dz * d * 100) / size,
    ];
  });
  return {
    x: mix(from[0], to[0], u),
    z: mix(from[1], to[1], u),
    pose: { feet, weight, run, swing: -cos(phase * PI), bob: weight * (run ? 8 : 3) * cos(phase * PI * 2) },
  };
}
export function createToon(look) {
  const L = { skin: '#fff1e6', legs: '#303159', trim: '#ffcd54', seed: 1, size: 1, ...look };
  return (stage, at, pose = {}) =>
    stage.cel(
      at,
      L.size,
      (g, w, f, ground) => {
        const { feet, swing = 0, bob = 0, run = false, lean = 0, tilt = 0, lift = 0 } = pose;
        const breath = sin(f * 0.105 + L.seed),
          side = pose.side || 1;
        g.scale(side, 1);
        g.translate(0, -lift);
        const hip = -99 + bob,
          x = lean,
          y = hip - 89 + breath * 1.2,
          moving = !!feet,
          weight = pose.weight ?? (moving ? 1 : 0);
        const leg = (s) => {
          const [reach, rise, depth = 0] = moving ? feet[s === 1 ? 0 : 1] : [s * 15, 0];
          const [px, py] = ground(side * reach, depth),
            a = px * side,
            b = py + rise;
          const at = [a, b - 17],
            start = [s * (14 - 9 * weight), hip - 1];
          const knee = [(start[0] + a) / 2 + (pose.direction || 1) * weight * (7 - rise * 0.68), (hip + b) / 2 - 5];
          strokeLimb(g, [start, knee, at], 25, w, L.legs);
          const toe = a + (pose.weight == null && moving ? 3 : s * 2);
          oval(g, toe, b - 9, 15, 9, L.trim, w);
          rect(g, toe - 16, b - 6, 32, 5, 2, '#fcf8f2', w);
          line(
            g,
            [
              [toe - 3, b - 13],
              [toe + 4, b - 13],
            ],
            2.4,
            '#fff',
          );
        };
        leg(-1);
        leg(1);
        const arms = [-1, 1].map((s, i) => {
          const A = pose[i ? 'right' : 'left'] || {};
          const ax = x + s * (35 - (run ? 6 : 18) * weight),
            ay = y + 19;
          const direction = pose.direction ?? 1;
          const [tx, ty] = run
            ? runningHand([ax, ay], direction, s, s * swing)
            : [x - s * swing * 49 + 9, y + 81 - swing ** 2 * 12 + s * swing * 12];
          const hx = A.x ?? mix(x + s * (51 + breath * 2), tx, weight);
          const hy = A.y ?? mix(y + 99 + breath * 2, ty, weight);
          return () => {
            const start = [ax, ay];
            if (A.prop) return hold(g, w, { ...L, lamp: stage.mood === 'kitchen' }, s, start, { ...A, x: hx, y: hy });
            const {
              elbow,
              target: [px, py],
            } = solveArm(start, hx, hy, run ? direction : A.lifted ? s : -s, 10, 37);
            strokeLimb(g, [[ax, ay], elbow, [px, py]], 24, w, L.top);
            const ang = Math.atan2(elbow[0] - px, py - elbow[1]);
            g.save();
            g.translate(px, py);
            g.rotate(ang);
            rect(g, -12, -17, 24, 11, 4, L.trim, w);
            line(
              g,
              [
                [-7, -13],
                [6, -13],
              ],
              2,
              '#fff7',
            );
            if (A.watch) {
              g.translate(0, -9);
              rect(g, -5, -26, 10, 24, 2, '#c85d39', w * 0.75);
              oval(g, 0, -14, 9, 9, '#fff3d3', w);
              line(
                g,
                [
                  [0, -19],
                  [0, -14],
                  [4, -13],
                ],
                1.75,
              );
            }
            g.restore();
            g.save();
            g.translate(px, py);
            g.rotate(A.angle ?? mix(s * 0.14, ang, weight));
            if (s === 1) g.scale(-1, 1);
            hand(g, w, L, A.kind || (weight ? 'fist' : 'open'), A.prop, A.curl ?? (A.kind ? 1 : weight));
            g.restore();
          };
        });
        if (weight) arms[0]();
        g.save();
        g.translate(0, hip);
        g.rotate(Math.atan2(x, hip - y));
        const hem = 2 + (pose.sway || 0) * 3;
        path(
          g,
          `M-39 ${hem} L-35 -66 Q-32 -93 0 -94 Q34 -92 35 -67 L40 ${hem} Q0 ${hem + 4} -39 ${hem}Z`,
          grad(g, -36, -60, 39, -40, tint(L.top, 0.17), L.top, L.top, tint(L.top, -0.21)),
          w,
        );
        if (L.stripe)
          for (const y of [-38, -29])
            line(
              g,
              [
                [-34, y],
                [34, y],
              ],
              5,
              L.trim,
            );
        rect(g, -40, hem - 6, 81, 9, 3, L.top, w);
        if (pose.back) {
          arc(g, -26, -64, 26, -64, 10, 2, L.trim);
        } else if (L.bib) {
          path(g, 'M-26 -76 L-16 -77 L-16 -48 H16 V-77 L26 -76 L26 -46 L35 -6 H-35 L-26 -46Z', L.bib, w);
          for (const s of [-1, 1]) oval(g, s * 21, -44, 3, 3, L.trim, w * 0.7);
          path(g, 'M-14 -33 H14 V-19 Q0 -9 -14 -19Z', tint(L.bib, 0.15), w * 0.8);
        } else {
          path(g, 'M-25 -86 Q-22 -50 0 -57 Q24 -54 26 -85Z', L.trim, w);
          if (L.zip) {
            line(
              g,
              [
                [0, -57],
                [0, -7],
              ],
              w,
            );
            rect(g, -2, -56, 4, 9, 2, L.trim, w * 0.7);
            for (const s of [-1, 1])
              line(
                g,
                [
                  [s * 29, -35],
                  [s * 18, -19],
                ],
                w * 1.5,
              );
          } else if (!L.stripe) {
            rect(g, 9, -51, 17, 17, 4, tint(L.top, 0.09), w * 0.76);
            line(
              g,
              [
                [10, -46],
                [25, -46],
              ],
              w * 0.7,
            );
          }
        }
        g.restore();
        if (!weight) arms[0]();
        arms[1]();
        g.save();
        g.translate(x + tilt * 18, y - 44);
        g.rotate(tilt);
        head(g, L, pose, w, f);
        g.restore();
      },
      pose.shadow !== false,
    );
}

const geo = new Map(),
  mats = new Map();
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function solid(p, geometry, x, y, z, c) {
  if (typeof c === 'string' && !mats.has(c))
    mats.set(c, new THREE.MeshPhongMaterial({ color: c, shininess: 22, specular: 0x272235 }));
  const m = new THREE.Mesh(geometry, mats.get(c) || c);
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
export function box(p, x, y, z, a, b, d, c, r = 0) {
  const key = [a, b, d, r].join();
  if (!geo.has(key)) geo.set(key, r ? new RoundedBoxGeometry(a, b, d, 2, r) : new THREE.BoxGeometry(a, b, d));
  return solid(p, geo.get(key), x, y, z, c);
}
const sphere = new THREE.SphereGeometry(1, 24, 16);
export function ball(p, x, y, z, a, b, d, c) {
  const m = solid(p, sphere, x, y, z, c);
  m.scale.set(a, b, d);
  return m;
}
export function tree(p, x, z, k = 1) {
  const t = group(p, x, 0, z);
  t.scale.setScalar(k);
  box(t, 0, 1.2, 0, 0.24, 2.4, 0.24, '#9d6545', 0.09);
  for (let j = 0; j < 8; j++)
    ball(t, 0.76 * cos(j * 2.4), 2.3 + j * 0.18, 0.65 * sin(j * 2.4), 0.82, 0.82, 0.77, ['#4eaa64', '#94cb56', '#70ba57'][j % 3]);
  ball(t, 0, 3.8, 0, 0.9, 0.8, 0.9, '#a4d257');
}
export function tiles(p, a, b, size = 1.6) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = a;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = b;
  g.fillRect(0, 0, 256, 256);
  g.fillRect(256, 256, 256, 256);
  g.strokeStyle = '#573e6a33';
  g.lineWidth = 2;
  for (let x = 0; x < 512; x += 256) for (let y = 0; y < 512; y += 256) g.strokeRect(x, y, 256, 256);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(25, 25);
  map.anisotropy = 8;
  const m = solid(
    p,
    new THREE.PlaneGeometry(size * 50, size * 50),
    0,
    0,
    0,
    new THREE.MeshPhongMaterial({ map, shininess: 16, specular: 0x242126 }),
  );
  m.rotation.x = -PI / 2;
}
export function sparkle(g, x, y, r) {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  path(g, 'M0 -1 Q.05 -.1 .77 0 Q.07 .08 0 1 Q-.08 .1 -.77 0 Q-.07 -.1 0 -1', '#fffde5');
  g.restore();
}

// One measured lens height in world units, independent of delivery aspect.
export function cuts(starts, end, views) {
  return {
    at(f) {
      const seg = Math.max(
          0,
          starts.findLastIndex((s) => s <= f + 0.00001),
        ),
        a = starts[seg],
        b = starts[seg + 1] ?? end;
      const [x, y, h, z = 0, angle = 0, pitch = 0, fov = 34] = views[seg](clamp((f - a) / (b - a)), f);
      const d = h / (2 * Math.tan((fov * PI) / 360));
      return {
        seg,
        set: 's' + seg,
        pos: [x + d * sin(angle) * cos(pitch), y + d * sin(pitch), z + d * cos(angle) * cos(pitch)],
        yaw: angle,
        pitch: -pitch,
        fov,
        roll: 0,
      };
    },
    meta: () => ({
      sets: starts.map((from, i) => ({ from, to: (starts[i + 1] ?? end) - 1, set: 's' + i })),
      dissolves: starts.slice(1).map((from, i) => ({ from, frames: 0, a: 's' + i, b: 's' + (i + 1) })),
    }),
  };
}
export function sets(starts) {
  return Object.fromEntries(starts.map((_, i) => ['s' + i, new THREE.Group()]));
}

function lens({ W, H }) {
  const a = new THREE.WebGLRenderTarget(W / 2, H / 2, {
      samples: 4,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    }),
    b = a.clone();
  const uniforms = { pic: { value: null }, stepUV: { value: new THREE.Vector2() } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v; uniform sampler2D pic; uniform vec2 stepUV;
      void main(){
        float lod=max(0.,log2(1.1*length(stepUV*vec2(textureSize(pic,0))))); vec3 c=textureLod(pic,v,lod).rgb*.227027;
        for(int i=1;i<=4;i++){
          vec2 d=float(i)*stepUV;
          c+=(textureLod(pic,v+d,lod).rgb+textureLod(pic,v-d,lod).rgb)*(.227027*exp(-float(i*i)/6.));
        }
        gl_FragColor=vec4(c*1.024,1.);
        #include <colorspace_fragment>
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat),
    cam = new THREE.Camera();
  quad.frustumCulled = false;
  return (renderer, scene, camera, r) => {
    if (!r) return renderer.render(scene, camera);
    renderer.setRenderTarget(a);
    renderer.render(scene, camera);
    for (const vertical of [false, true]) {
      uniforms.pic.value = vertical ? b.texture : a.texture;
      uniforms.stepUV.value.set(vertical ? 0 : (r * H) / W / 900, vertical ? r / 900 : 0);
      renderer.setRenderTarget(vertical ? null : b);
      renderer.render(quad, cam);
    }
  };
}
const moods = {
  sea: ['#8cd5ff', '#fff9ef', '#ffe7d1', 2.25, 1.8],
  noon: ['#bfe8ff', '#fffaff', '#ffe0ce', 2.1, 1.7],
  kitchen: ['#183366', '#98bcff', '#a26b9e', 1.5, 1.45],
  night: ['#19325f', '#81aaff', '#986496', 1.4, 1.32, '#161f5943'],
  indoor: ['#82c9e7', '#fff7df', '#ffdac5', 1.9, 1.45, '#74376416'],
  peach: ['#ffd79f', '#ffe5d1', '#efac91', 1.95, 2, '#ff742722'],
};
export function studio(ctx, plan) {
  const { scene, overlay, W, H } = ctx,
    g = overlay.getContext('2d'),
    render = lens(ctx);
  const fill = new THREE.HemisphereLight(),
    sun = new THREE.DirectionalLight();
  sun.position.set(-6, 9, 5);
  scene.add(fill, sun);
  scene.background = new THREE.Color();
  scene.fog = new THREE.FogExp2('#fff4db', 0.019);
  let blur;
  plan.render = (renderer, scene, camera) => render(renderer, scene, camera, blur);
  return (camera, f, mood, soft, draw) => {
    const [sky, top, ground, a, b, wash] = moods[mood];
    blur = soft;
    scene.background.set(sky);
    fill.color.set(top);
    fill.groundColor.set(ground);
    fill.intensity = a;
    scene.fog.color.set(mood === 'night' ? '#313969' : mood === 'peach' ? '#ffcc93' : '#fff4db');
    scene.fog.density = mood === 'peach' ? 0.009 : 0.019;
    sun.color.set(mood === 'night' ? '#94bdff' : mood === 'peach' ? '#ffd193' : '#fff5e1');
    sun.intensity = b;
    const stack = [],
      project = (at) => {
        const p = new THREE.Vector3(...at).project(camera);
        return [((1 + p.x) * W) / 2, ((1 - p.y) * H) / 2, p.z];
      };
    const front = [];
    const stage = {
      mood,
      rail(a, b, h, color) {
        const corners = [a, b].map(([x, y, z]) => [project([x, y - h / 2, z]), project([x, y + h / 2, z])]);
        front.push(() => {
          const p = new Path2D();
          for (const [x, y] of [...corners[0], ...corners[1].reverse()]) p.lineTo(x, y);
          path(g, p, color);
        });
      },
      cel(at, size, paint, shadow = false) {
        const [x, y, z] = project(at),
          [u, v] = project([at[0], at[1] + size, at[2]]);
        const k = Math.hypot(x - u, y - v) / 100;
        if (z > 1 || z < -1 || k <= 0) return;
        if (shadow) {
          const p = new Path2D();
          for (let i = 0; i < 40; i++) {
            const t = (i * PI) / 20,
              [a, b] = project([at[0] + size * (0.4 + 0.86 * cos(t)), at[1], at[2] + size * (0.28 * cos(t) + 0.35 * sin(t))]);
            p.lineTo(a, b);
          }
          path(g, p, '#43214e44');
          const [, v] = project([at[0], at[1], at[2] + size * 0.25]);
          oval(g, x, y, k * 41, Math.max(k * 1.7, Math.abs(v - y)), '#37173545');
        }
        stack.push({
          z,
          run() {
            g.save();
            g.translate(x, y);
            g.scale(k, k);
            g.lineJoin = g.lineCap = 'round';
            paint(g, Math.max(H * 0.00165, Math.min(H * 0.0085, k * 1.91)) / k, f, (dx, dz) => {
              const [a, b] = project([at[0] + (dx * size) / 100, at[1], at[2] + (dz * size) / 100]);
              return [(a - x) / k, (b - y) / k];
            });
            g.restore();
          },
        });
      },
    };
    draw(stage);
    stack.sort((a, b) => b.z - a.z).forEach((v) => v.run());
    front.forEach((paint) => paint());
    if (mood === 'kitchen') {
      g.save();
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = grad(g, 0, 0, 0, H, '#ffe89e30', '#ffce7413', '#ffb65f08', '#47317932');
      g.fillRect(0, 0, W, H);
      for (const center of [0.23, 0.77]) {
        const glow = g.createRadialGradient(W * center, 0, H * 0.05, W * center, 0, H * 0.85);
        glow.addColorStop(0, '#ffdf8420');
        glow.addColorStop(1, '#ffdf8400');
        g.fillStyle = glow;
        g.fillRect(0, 0, W, H);
      }
      g.restore();
    }
    if (wash) {
      g.save();
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = wash;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
  };
}
