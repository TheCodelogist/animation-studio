import * as THREE from 'three';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { S } from 'kit/scale.js';

export const ink = '#171128',
  cream = '#fff4ce',
  white = '#fffefa',
  pi = Math.PI;
export const clamp = (x) => Math.max(0, Math.min(1, x));
export function ease(f, a = 0, b = 1) {
  const u = clamp((f - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export function snap(f, a, n = 10) {
  const x = clamp((f - a) / n) - 1;
  return 1 + x * x * (2.6 * x + 1.6);
}
export function seed(n) {
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
export function place(g, x, y, scale = 1, angle = 0, flip = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(scale * flip, scale);
}
export function path(g, d, fill, width = 0, color = ink) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(p);
  }
  return p;
}
export function line(g, d, w = 1, c = ink) {
  path(g, d, null, w, c);
}
export function oval(g, x, y, a, b, c, w, col, angle = 0) {
  const p = new Path2D();
  p.ellipse(x, y, a, b, angle, 0, 2 * pi);
  return path(g, p, c, w, col);
}
export function rect(g, x, y, w, h, c, r = 0, stroke, col) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return path(g, p, c, stroke, col);
}
export function wash(g, y, h, ...colors) {
  const v = g.createLinearGradient(0, y, 0, y + h);
  colors.forEach((c, i) => v.addColorStop(i / (colors.length - 1), c));
  return v;
}
export function glow(g, x, y, r, color = '#ffe388', alpha = 0.65) {
  const v = g.createRadialGradient(x, y, 0, x, y, r);
  v.addColorStop(0, color);
  v.addColorStop(1, color + '00');
  g.save();
  g.globalAlpha *= alpha;
  g.globalCompositeOperation = 'screen';
  rect(g, x - r, y - r, r * 2, r * 2, v);
  g.restore();
}
export function cel(g, d, base, shade, cut, rim, w = 3) {
  const p = path(g, d, base);
  g.save();
  g.clip(p);
  path(g, cut, shade);
  if (rim) path(g, rim, cream);
  g.restore();
  line(g, p, w);
}
export function glint(g, x, y, r, angle = 0) {
  if (r <= 0) return;
  glow(g, x, y, r * 1.3);
  place(g, x, y, r, angle);
  path(g, 'M-1 0 L-.12 -.06 0 -.72 .06 -.08 1 0 .09 .05 0 .7 -.06 .07Z', white);
  oval(g, 0, 0, 0.12, 0.12, white);
  g.restore();
}
export function burst(g, x, y, u, size = 100, hit = false) {
  if (u < 0 || u >= 1) return;
  const rand = seed(314);
  place(g, x, y, size);
  g.globalAlpha *= 1 - u * u;
  for (let i = 0; i < 58; i++) {
    place(g, 0, 0, 1, rand() * pi * 2);
    const a = (rand() + 0.2) * u,
      b = a + (0.05 + rand() ** 3) * (1 - u) * (hit ? 3 : 1),
      c = hit ? cream : i % 4 ? white : '#ffb648';
    path(g, `M${a} 0 l.04 -.012 L${b} 0 l${a - b} .008Z`, c);
    rect(g, a * 1.4, -0.05, 0.018, 0.023, c);
    g.restore();
  }
  g.restore();
  if (!hit) glint(g, x, y, size * 0.55 * (1 - u), u);
}
export function streaks(g, f, power = 1) {
  if (power <= 0) return;
  const rand = seed(66);
  g.save();
  g.globalAlpha *= clamp(power);
  for (let i = 0; i < 95; i++) {
    const x = ((rand() * 1800 + f * (13 + rand() * 32)) % 1800) - 1100,
      y = (i % 2 ? 1 : -1) * (280 - 240 * rand() ** 3);
    path(g, `M${x} ${y} l${rand() * 570} -3 -40 1.5Z`, i % 4 ? '#ffffff99' : '#372c6959');
  }
  g.restore();
}
export function chalk(g, d, u = 1, w = 2) {
  if (u <= 0) return;
  g.save();
  g.setLineDash([1800 * clamp(u), 2000]);
  line(g, d, w, '#fffefd');
  g.translate(0.65, -0.45);
  g.setLineDash([1.5, 2.8]);
  g.globalAlpha *= 0.67;
  line(g, d, w * 1.4, white);
  g.restore();
}

// The stance foot travels back exactly as far as the pelvis advances.

function stride(distance, fast) {
  const cycle = fast ? 344 : 178,
    stance = fast ? 0.315 : 0.54,
    phase = distance / cycle;
  const feet = [0, 0.5].map((offset) => {
    const u = (((phase + offset) % 1) + 1) % 1,
      swing = clamp((u - stance) / (1 - stance));
    const lift = Math.sin(pi * swing);
    return [(stance * 0.5 - u + ease(swing)) * cycle, -lift * (fast ? 73 : 20) * (1.35 - 0.7 * swing), lift * (fast ? 1.1 : 0.38) * (1.6 - 1.5 * swing)];
  });
  return {
    feet,
    swing: Math.cos((phase - stance / 2 + 0.25) * 2 * pi),
    crouch: (fast ? 14 : 5) * (1 + Math.cos((phase - stance / 2) * 4 * pi)),
    lean: fast ? 0.71 : 0.1,
    tilt: fast ? -0.31 : -0.12,
    wind: fast ? 1 : 0.36,
    side: true,
    grip: fast,
  };
}
export const run = (d) => stride(d, true),
  walk = (d) => stride(d, false);

const skin = ['#ffffff', '#b4cbd7'];
export function hand(g, x, y, { grip = true, angle = 0, scale = 1, skin: tones = skin, flip = 1 } = {}) {
  place(g, x, y, scale, angle, flip);
  const [base, shade] = tones;
  if (grip === 'rest') {
    cel(g, 'M-11 -7 Q-4 -12 5 -10 L13 -8 Q19 -6 16 -2 Q18 2 14 4 Q15 7 10 8 Q9 11 5 10 L-12 7', base, shade, 'M-14 4 Q5 9 18 0 L22 12 H-14Z', null, 1.6);
    line(g, 'M16 -2 Q13 -5 9 -4 M14 4 Q11 1 7 1 M10 8 L5 6', 1.18);
    path(g, 'M-7 -9 Q-5 -13 4 -10 L8 -6 Q10 -3 6 -3 L-1 -5', base, 1.32);
  } else if (grip) {
    cel(
      g,
      'M-12 -7 Q-9 -13 -4 -12 L7 -11 Q13 -11 11 -6 Q15 -3 12 0 Q14 3 10 5 Q11 10 5 11 L-3 11 Q-10 10 -13 6',
      base,
      shade,
      'M-15 3 Q-8 8 8 8 L9 4 6 4 11 0 8 -1 13 -8 15 -5 V14 H-16Z',
      'M-15 -15 H16 V-8 L-12 -10Z',
      1.7
    );
    line(g, 'M11 -6 Q7 -5 1 -6 M12 0 Q9 -1 0 -1 M10 5 Q7 4 0 4', 1.1);
    path(g, 'M-12 1 Q-15 -6 -10 -10 L-3 -13 Q3 -15 3 -10 Q3 -7 -4 -5 L-5 -2', base, 1.3);
    line(g, 'M-2 -11 Q0 -9 1 -10 M-10 6 L-7 8 M-3 6 L-6 4 M-2 2 L-7 1', 0.8, '#9d5151');
  } else {
    cel(
      g,
      'M-10 -6 L-1 -13 Q4 -17 5 -13 L2 -8 L14 -10 Q19 -10 17 -6 L21 -6 Q25 -4 21 -1 Q25 1 21 3 L17 4 Q20 7 15 8 L1 10 Q-5 10 -10 6',
      base,
      shade,
      'M-14 2 Q-3 8 23 4 V15 H-15Z',
      null,
      1.65
    );
    line(g, 'M17 -6 L7 -4 M21 -1 L8 0 M17 4 L7 4 M-4 -4 Q1 -4 0 2', 1);
  }
  g.restore();
}

export function grasp(g, x, y, tones = skin, size = 1, far = false) {
  place(g, x, y, size, far ? -0.055 : 0, far ? -1 : 1);
  const [base, shade] = tones;

  // The fingers curl away below the cylinder. The opposing thumb folds over the first two.
  cel(
    g,
    'M-14 -1 Q-14 -10 -6 -12 Q-1 -14 3 -12 Q8 -13 10 -10 Q15 -10 15 -4 L14 4 Q13 9 9 8 Q8 12 3 10 Q1 13 -4 11 Q-8 13 -11 9Z',
    base,
    shade,
    'M-16 -1 Q-4 7 16 1 V15 H-16Z',
    'M-15 -13 H15 V-7 Q7 -11 -14 -6Z',
    1.6
  );
  line(g, 'M9 8 Q11 3 10 -4 M3 10 Q5 5 4 -5 M-4 11 Q-2 5 -3 -4', 1.25);
  path(g, 'M-13 -5 Q-17 -3 -15 5 Q-14 12 -7 11 L1 8 C6 4 2 0 -2 1 L-8 3 -9 -1', base, 1.45);
  line(g, 'M-3 3 L-2 6 1 5 M-12 7 L-9 8 M-5 -9 L-2 -10 M3 -9 L5 -8', 0.86, shade);
  g.restore();
}

function joint(a, b, length, bend) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    d = Math.max(0.01, Math.hypot(x, y));
  const q = (bend * Math.sqrt(Math.max(0, length * length - d * d * 0.25))) / d;
  return [(b[0] + a[0]) * 0.5 + y * q, (b[1] + a[1]) * 0.5 - x * q];
}
export function limb(g, a, b, c, r, tones, fold) {
  const side = (p, q, h) => {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      k = (h * r) / Math.max(0.01, Math.hypot(dx, dy));
    return [dy * k, -dx * k];
  };
  const u = side(a, b, 1),
    v = side(b, c, 1),
    pt = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
  const edge = (k) =>
    `M${pt(a, u, k)} L${pt(b, u, k * 0.83)} Q${pt(b, [(u[0] + v[0]) * 0.47, (u[1] + v[1]) * 0.47], k)} ${pt(b, v, k * 0.83)} L${pt(c, v, k * 0.61)}`;
  const shape = new Path2D(
    edge(1) + ` L${pt(c, v, -0.61)} L${pt(b, v, -0.83)} Q${pt(b, [(u[0] + v[0]) * 0.47, (u[1] + v[1]) * 0.47], -1)} ${pt(b, u, -0.83)} L${pt(a, u, -1)}Z`
  );
  shape.moveTo(a[0] + r, a[1]);
  shape.arc(...a, r, 0, 2 * pi, false);
  shape.moveTo(b[0] + r * 0.85, b[1]);
  shape.arc(...b, r * 0.85, 0, 2 * pi, false);
  // A single silhouette across the elbow, with the seams confined to the fold.
  line(g, shape, 5);
  path(g, shape, tones[0]);
  g.save();
  g.clip(shape);
  g.lineCap = 'butt';
  const band = (k) => `M${pt(a, u, k)} L${pt(b, [(u[0] + v[0]) * 0.56, (u[1] + v[1]) * 0.56], k)} L${pt(c, v, k * 0.61)}`;
  line(g, band(-0.8), r * 0.8, tones[1]);
  line(g, band(0.94), r * 0.19, cream);
  if (fold) path(g, `M${pt(b, u, -1)} L${pt(b, v, 0.48)} l-7 4Z`, tones[1]);
  g.restore();
}

function crest(g, c, { wind, face, spring, flex }) {
  const peak = face === 'mad' || face === 'ready' ? 1 : 0;
  const droop = face === 'dry' ? 0.42 : face === 'tired' ? 0.79 : 0,
    bounce = face === 'shock' ? 1 + spring : spring;
  place(g, 0, 0, 1, -wind * 0.045);
  g.translate(0, -48.3);
  // The two outline poses share their root so the wind can bend the tip independently.
  function curve(rest, stream) {
    const fast = stream.match(/-?[\d.]+/g).map(Number);
    let j = 0;
    return rest.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => {
      const x = +a * (1 - wind) + fast[j++] * wind;
      const y = +b * (1 - wind) + fast[j++] * wind;
      const t = Math.max(0, -y / 18);
      return [
        x * (1 - 0.13 * peak) + t * (flex * 16 - droop * 8 + bounce * 3 + peak * 2),
        y * (1 + 0.12 * bounce + 0.1 * peak - 0.38 * droop) + t * droop * (t - 0.5) * 10,
      ].join(',');
    });
  }
  function draw(rest, stream, shine, fastShine) {
    path(g, curve(rest, stream), c.hair[0], 2.65);
    path(g, curve(shine, fastShine), c.hair[1]);
  }
  draw(
    'M-6 1 Q-4 -11 -17 -16 C-4 -18 6 -12 7 0 Q3 3 -6 1Z',
    'M-6 1 Q-9 -6 -24 -8 C-16 -14 1 -12 7 0 Q3 3 -6 1Z',
    'M-10 -14 Q0 -13 3 -6 Q-3 -11 -10 -14Z',
    'M-16 -9 Q-4 -11 0 -5 Q-7 -8 -16 -9Z'
  );

  g.restore();
}

function portrait(g, c, p, f) {
  const { face, wind, look = [0.15, 0], light = 'day', spring = 0 } = p;
  const focus = face === 'mad' || face === 'ready',
    shock = face === 'shock',
    dry = face === 'dry' || face === 'tired';
  const room = light === 'slats',
    night = room || light === 'night';
  const disc = oval(g, 0, 0, 48.4, 48.4, c.skin[0]);
  g.save();
  g.clip(disc);
  // The reflected light rolls across the sphere independently of the hard cel boundary.
  g.rotate(p.key ?? 0);
  const wash = g.createRadialGradient(18, -26, 9, 12, -22, 73);
  wash.addColorStop(0, night ? '#bfe8ff23' : '#fff8da0a');
  wash.addColorStop(1, night ? '#34548b84' : '#688eae39');
  path(g, disc, wash);
  path(g, 'M-46 -22 C-47 30 12 56 46 17 L51 52 H-55 V-24Z', c.skin[1]);
  if (room) {
    g.save();
    g.globalAlpha *= 0.36 + 0.64 * (p.dusk ?? 1);
    rect(g, -52, -52, 104, 104, '#28407c33');
    path(g, 'M-50 -54 H-12 Q-1 -4 -10 48 H-52Z', '#25498548');
    g.rotate(-0.14);
    for (let y = -47; y < 50; y += 14) path(g, 'M-9 ' + y + ' q32 4 65 -1 v11 q-32 4 -65 0Z', '#eefaff53');
    g.restore();
  }
  path(g, 'M-48 -8 C-35 -58 31 -58 48 -9 L55 -29 22 -57 H-51Z', night ? '#dcfaff' : cream);

  g.restore();
  line(g, disc, 3.2);
  // At the horizon of the sphere, raised brows and low chins need room inside the ink.
  const limit = shock || dry ? 24 : 32;
  const dx = Math.max(-limit, Math.min(limit, look[0] * 33)),
    turn = Math.abs(dx) / 33;
  const shut = p.blink ?? ((f + 47) % 99 < 3 || face === 'closed');
  const dy = -2.6 + (shock ? 9 : dry ? 19 : 10) * look[1];
  const spacing = 16 - 5.25 * ease(turn, 0.45, 1);
  place(g, dx, dy);
  for (const s of [-1, 1]) {
    const far = dx * s > 0,
      squash = far ? 1 - 0.64 * ease(turn, 0.28, 1.08) : 1;
    place(g, s * spacing, 0);
    g.scale(squash, 1);
    const w = far ? 4.7 : 5.25;
    if (shut) line(g, 'M-7 0 Q-1 4 7 0', 2.1);
    else if (dry) {
      path(g, 'M-5 -1 Q-4 10 1 6 Q5 5 5 -1Z', ink);
      line(g, 'M-7 -1 H7', 2);
    } else if (focus) {
      g.save();
      g.rotate(-s * 0.2);
      oval(g, 0, 0, w, 6, ink);
      line(g, 'M-7 -5 H7', 2.2);
      oval(g, 1, -2.8, 1.3, 1.3, white);
      g.restore();
    } else {
      oval(g, 0, 0, w, 7.6, ink);
      oval(g, dx < 0 ? -1.7 : 1.7, -2.7, w * 0.33, w * 0.33, white);
    }
    const angle = face === 'mad' ? -0.52 : face === 'worry' ? 0.36 : shock ? 0.19 : dry ? -0.09 : 0.02;
    const browY = shock || dry ? -19.1 : focus ? -11.35 : -13;
    const browX = dx + s * spacing;
    const inset = Math.max(0, Math.abs(browX) + 8.5 * squash - Math.sqrt(45 * 45 - (browY + dy) ** 2));
    place(g, (-Math.sign(browX) * inset) / squash, browY, 1, s * angle);
    g.scale(far ? 0.92 : 1.04, 1);
    line(g, face === 'mad' ? 'M-9 0 H9' : dry ? 'M-8 0 H8' : 'M-7.6 1 Q-.7 -2 7.6 1', 2.92);
    g.restore();
    g.restore();
  }
  g.scale(1 - (dry ? 0.57 : 0.23) * turn * turn, 1);
  if (p.strain) {
    path(g, 'M-9 19 Q-6 12 5 13 L9 19 Q0 17 -8 21Z', white, 1.85);
    line(g, 'M-4 16 L-3 19 M3 14 V17', 0.72);
    path(g, 'M-29 -4 q-6 10 0 10 q5 0 0 -10Z', '#9ae1ff', 0.96);
  } else if (shock) oval(g, 0, 22, 3.44, 4, '#46162d', 1.95);
  else if (face === 'joy') {
    path(g, 'M-9 16 Q-1 20 9 16 Q3 32 -9 16Z', '#581937', 1.8);
    line(g, 'M-4 19 H5', 1.6, white);
  } else line(g, focus || dry ? 'M-5.5 17.6 H5.5' : face === 'worry' ? 'M-6 19 Q0 15 6 19' : 'M-6.4 18 Q0 22.5 6.4 18', 2.45);
  g.restore();
  c.crest(g, c, { wind, face, spring, flex: (0.043 + 0.054 * wind) * Math.sin((f - 3) * 0.24) - spring * 0.1 });
}
function boot(g, c, x, y, angle, dir) {
  place(g, x, y, 0.91, angle, dir);
  cel(g, 'M-11 -19 L7 -20 15 -13 Q35 -10 33 -1 Q22 3 -12 0Z', ...c.shoe, 'M-15 -17 L4 -7 18 -3 36 -5 V4 H-15Z', 'M9 -16 L33 -6 31 -11Z', 2.4);
  path(g, 'M-12 -7 Q18 -1 33 -7 L34 -1 Q26 3 -13 0Z', cream, 1.5);
  line(g, 'M-6 -14 L2 -10 13 -10 M11 -16 L8 -13 M17 -14 L14 -11', 1.9, white);

  g.restore();
}
function jacket(g, c, f, p) {
  cel(
    g,
    'M-25 64 Q-47 67 -51 74 Q-40 89 -34 118 L-35 127 -32 136 -37 157 Q-23 166 36 160 L33 137 35 130 Q30 112 46 73 Q38 67 23 64 Q0 73 -25 64Z',
    ...c.jacket,
    'M-54 74 Q-23 89 -25 104 L-18 116 -26 111 -19 140 5 149 -20 145 30 165 H-43Z',
    'M18 64 L45 79 42 92 57 73Z',
    2.45
  );
  path(g, 'M-33 66 L-25 55 Q-14 69 5 77 L25 57 34 67 13 91Z', c.collar, 1.6);
  line(g, 'M-26 60 L9 83 25 62 M9 84 L11 152 M-26 124 L-16 134 M29 126 L23 134', 2, cream);
  place(g, 8.5, 84, 1, (p.wind ?? 0) * (0.23 + 0.24 * Math.sin(0.34 * f)));
  rect(g, -3.5, 0, 7, 12, c.trim, 1, 1.5);
  g.restore();
  path(g, 'M-34 150 Q3 155 36 149 L38 160 Q6 166 -36 160Z', c.collar, 1.7);
}
function bend(g, a, b, c, r, tones) {
  // Follow each muscle with a curve and ink both halves in a single pass.
  const shape = new Path2D(),
    cut = new Path2D(),
    rim = new Path2D();
  for (const top of [true, false]) {
    const [x, y] = top ? a : b,
      [end, base] = top ? b : c;
    const t = new DOMMatrix()
      .translate(x, y)
      .rotate((Math.atan2(x - end, base - y) * 180) / pi)
      .scale(r / 13, Math.hypot(end - x, base - y) / 50);
    shape.addPath(
      new Path2D(
        top
          ? 'M-12 1 C-11 -16 10 -18 12 0 Q15 13 11 26 L9 45 Q10 59 0 59 Q-11 58 -9 45 C-10 31 -15 17 -12 1Z'
          : 'M-9 -1 Q-5 -13 6 -7 Q11 -3 10 11 L11 15 Q10 22 7 51 H-7 Q-8 33 -10 24 Q-12 12 -9 -1Z'
      ),
      t
    );
    cut.addPath(new Path2D(top ? 'M-16 -8 Q-8 -5 -7 12 L-5 23 -7 21 -4 43 1 50 -3 54 -17 53Z' : 'M-15 -4 L-3 -1 -6 6 3 2 -6 12 Q-5 36 -3 54 H-13Z'), t);
    rim.addPath(new Path2D(top ? 'M7 -10 Q14 14 9 39 L12 23 16 -6Z' : 'M11 6 L7 18 8 15 5 48 13 29 15 4Z'), t);
  }
  line(g, shape, 5.2);
  path(g, shape, tones[0]);
  g.save();
  g.clip(shape);
  path(g, cut, tones[1]);
  path(g, rim, cream);
  g.restore();
}

export function createHero(style = {}) {
  const c = {
    skin,
    crest,
    hair: ['#19314a', '#72d9e2'],
    collar: '#14516a',
    coat: jacket,
    boot,
    jacket: ['#1bd4bb', '#187395'],
    pants: ['#30355d', '#151837'],
    shoe: ['#ff614a', '#962755'],
    trim: '#ffdb67',

    ...style,
  };
  return function draw(g, f, p = {}) {
    if (p.light === 'night' || p.light === 'slats') moonlight(g, (layer) => figure(layer, f, p), p.dusk);
    else figure(g, f, p);
  };
  function figure(g, f, p) {
    const {
      x = 0,
      y = 0,
      scale = 1,
      dir = 1,
      lean = 0,
      tilt = 0,
      sit = false,
      side = sit,
      crouch = 0,
      face = 'calm',
      wind = 0,
      swing,
      hands,
      feet = sit
        ? [
            [25, 0],
            [70, 0],
          ]
        : [
            [-29, 0],
            [29, 0],
          ],
    } = p;
    place(g, x, y, scale, 0, dir);
    const projection = p.projection ?? 1;
    g.save();
    g.scale(1, projection);
    const hip = (sit ? -85 : -140) + crouch,
      hx = 157 * Math.sin(lean),
      hy = hip - 157 * Math.cos(lean);
    const local = (x, y) => [hx + x * Math.cos(lean) - y * Math.sin(lean), hy + x * Math.sin(lean) + y * Math.cos(lean)];
    const behind = side && !p.bothFront && !p.wrap;
    if (behind && !sit) arm(1);
    for (const s of [1, -1]) {
      const [tx, ty, angle = 0] = feet[(s + 1) / 2],
        root = [s * (side ? 10 : 17), hip - 3];
      const ankle = [tx + 15 * Math.sin(angle), ty - 15 * Math.cos(angle)];
      const knee = sit ? [tx + 5, hip + 2] : p.feet && !p.rest ? joint(root, ankle, 65, 1) : [s * 24 + (p.rest && s > 0 ? 9 : 0), -77 + crouch * 0.5];
      bend(g, root, knee, ankle, 15, c.pants);
      c.boot(g, c, tx, ty, angle, side ? 1 : s);
    }
    function arm(s) {
      const i = (s + 1) / 2,
        shoulder = local(s * (side ? 33 : 47.5), 81);
      let elbow = local(s * 53, 128),
        wrist = local(s * 55, 181),
        open = false;
      if (hands) {
        const h = hands[i];
        elbow = p.elbows?.[i] ?? joint(shoulder, h, 55, side ? -1 : s);
        const a = Math.atan2(h[1] - elbow[1], h[0] - elbow[0]);
        wrist = [h[0] - 10 * Math.cos(a), h[1] - 10 * Math.sin(a)];
      } else if (swing !== undefined) {
        const a = -lean + s * swing * (p.grip ? 1.07 : 0.63),
          b = a + (p.grip ? 1.38 : 0.29);
        elbow = [shoulder[0] + 50 * Math.sin(a), shoulder[1] + 50 * Math.cos(a)];
        wrist = [elbow[0] + 49 * Math.sin(b), elbow[1] + 49 * Math.cos(b)];
        open = !p.grip;
      } else if (sit) {
        elbow = [s * 39, hip - 30];
        wrist = [s * 22 + 37, hip - 17];
        open = true;
      } else if (s === 1) {
        elbow = [hx + 78, hy + 125];
        wrist = [hx + 47, hy + 147];
      }
      const angle = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
      const tones = c.jacket;
      bend(g, shoulder, elbow, wrist, 12.35, tones);
      place(g, ...shoulder, 1, Math.atan2(elbow[1] - shoulder[1], elbow[0] - shoulder[0]) - pi * 0.5);
      path(g, 'M-10 9 Q0 6 9 13 L9 -4 Q6 -12 1 -11 L-9 -5Z', tones[0]);
      line(g, 'M-11 18 H11 M-11 23 H11', 2.4, c.trim);
      g.restore();
      place(g, ...wrist, 1, angle);
      rect(g, -10, -10, 12, 20, c.pants[1], 2, 1.6);
      rect(g, -8, -10, 3, 20, c.trim);

      g.restore();
      if (p.covered) return;
      if (p.wrap) grasp(g, ...hands[i], c.skin, i ? 0.96 : 1, !!i);
      else if (hands) hand(g, ...hands[i], { skin: c.skin, grip: p.grip ?? 'rest', angle: p.angles?.[i] ?? angle });
      else {
        place(g, ...wrist, 1, angle);
        g.scale(p.grip ? 0.82 : 1, 0.84);
        if (open) {
          cel(
            g,
            'M2 -8 Q8 -9 12 -8 L21 -13 Q25 -14 24 -10 L19 -5 Q33 -6 37 -1 Q41 1 37 4 C39 8 34 9 32 9 Q30 13 26 12 Q23 15 18 12 L11 11 2 8Z',
            ...c.skin,
            'M5 6 L18 6 28 10 36 5 33 -2 40 0 V16 H4Z',
            null,
            1.9
          );
          line(g, 'M37 4 Q33 0 22 1 M32 9 Q29 6 21 6 M26 12 L19 10 M19 -5 L14 -3 M11 2 L8 0', 1.15);
        } else hand(g, 11, 0, { skin: c.skin, scale: 1.1, grip: p.grip ?? 'rest' });
        g.restore();
      }
    }
    if (behind && sit) arm(1);
    place(g, hx, hy, 1, lean, side ? 0.81 : 1);
    cel(g, 'M-17 41 Q-15 61 -20 62 L-38 68 -28 83 H28 L37 68 Q18 64 17 60 V40Z', ...c.skin, 'M-22 33 H22 V54 L-17 60Z', 'M12 49 L16 63 29 65 15 47Z', 2.9);

    c.coat(g, c, f, p);
    g.restore();
    if (!behind) arm(1);
    arm(-1);
    g.restore();
    place(g, hx, hy * projection, 1, lean + tilt);
    portrait(g, c, { ...p, wind, face }, f);
    g.restore();
    g.restore();
  }
}
function surface(w, h, backdrop = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // Keep the blurred plates on one raster path even when seeking between shots.
  const g = canvas.getContext('2d', backdrop ? { willReadFrequently: true } : undefined);
  g.lineCap = g.lineJoin = 'round';
  return g;
}
// Use screen space for the key so the moon stays put when a character turns.
const lighting = new WeakMap();
export function moonlight(g, paint, dusk = 1) {
  const { width, height } = g.canvas;
  if (!lighting.has(g)) lighting.set(g, [surface(width, height), surface(width, height)]);
  const [body, rim] = lighting.get(g);
  body.clearRect(0, 0, width, height);
  body.save();
  body.setTransform(g.getTransform());
  paint(body);
  body.restore();
  body.save();
  body.globalAlpha = dusk;
  body.globalCompositeOperation = 'source-atop';
  rect(body, 0, 0, width, height, '#14286350');
  body.restore();
  rim.clearRect(0, 0, width, height);
  rim.save();
  rim.drawImage(body.canvas, 0, 0);
  rim.globalCompositeOperation = 'source-in';
  rect(rim, 0, 0, width, height, '#b9eaffde');
  rim.globalCompositeOperation = 'destination-out';
  rim.drawImage(body.canvas, height * 0.0028, height * 0.002);
  rim.restore();
  g.save();
  g.resetTransform();
  g.drawImage(body.canvas, 0, 0);
  g.globalAlpha *= dusk;
  g.drawImage(rim.canvas, 0, 0);
  g.restore();
}
function layer(scene, g, z) {
  const map = new THREE.CanvasTexture(g.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.position.z = z;
  m.renderOrder = z;
  scene.add(m);
  return m;
}

export function movie(words, cuts, lens, paint, { names = [], tail = 0.9, background = coast } = {}) {
  const captions = captionsFromWords(words, { tail, maxChars: 14, maxWords: 3 }),
    frames = captions.frames;
  // Keep the speaker change on a cut even when punctuation sits inside the quotes.
  let index = 0;
  for (let i = 0; i < captions.length; i++) {
    const cap = captions[i],
      parts = cap.text.split(/(?<=[.!?]") /);
    index += parts[0].split(' ').length;
    if (parts.length > 1) {
      const from = Math.round(words[index].start * 30);
      if (from - cap.from >= 3 && cap.to - from >= 2) {
        captions.splice(i + 1, 0, { text: parts.slice(1).join(' '), from, to: cap.to });
        cap.text = parts[0];
        cap.to = from - 1;
      } else index += parts.slice(1).join(' ').split(' ').length;
    }
  }
  captions.rate = captions.length / (frames / 30);
  const word = (w, n) => wordFrame(captions, w, n);
  const starts = [0, ...cuts.map((k) => (Array.isArray(k) ? word(...k) : word(k))), frames];
  function shot(f) {
    const i = Math.max(
        0,
        Math.min(
          cuts.length,
          starts.findLastIndex((a) => a <= f)
        )
      ),
      n = f - starts[i];
    return { i, n, f, u: clamp(n / (starts[i + 1] - starts[i])), word };
  }
  // The editor uses dissolve boundaries even for instantaneous cuts.
  const shots = starts.slice(0, -1).map((from, i) => ({ from, to: starts[i + 1] - 1, name: names[i] ?? 'Shot ' + (i + 1) }));
  const camera = {
    meta() {
      return { shots, dissolves: shots.slice(1).map(({ from, name }, i) => ({ from, frames: 0, a: shots[i].name, b: name })) };
    },
    at(f) {
      const s = shot(f),
        { x = 0, y = -140, h = 420, roll = 0, fov = 43 } = lens(s);
      return { pos: [x / 100, -y / 100, h / 200 / Math.tan((fov * pi) / 360)], yaw: 0, pitch: 0, roll, fov, seg: s.i };
    },
  };
  return {
    world: 'painted',
    frames,
    captions,
    camera,
    payoff: starts.at(-2),
    build({ scene, W, H }) {
      const bg = surface(3200, 1600, true),
        back = layer(scene, bg, -6),
        action = surface(W * S, H * S),
        front = layer(scene, action, 0);
      let last = '';
      return [
        {
          update(t, f, cam) {
            const s = shot(f),
              v = lens(s),
              { night = false, h = 420, x = 0, y = -140, blur = 1, sea = 0.57 } = v;
            const key = [night, blur].join();
            if (key !== last) {
              const brush = surface(3200, 1600, true);
              background(brush, night);
              bg.clearRect(0, 0, 3200, 1600);
              bg.filter = 'blur(' + blur + 'px)';
              bg.drawImage(brush.canvas, 0, 0);
              bg.filter = 'none';
              back.material.map.needsUpdate = true;
              last = key;
            }
            const z = cam.position.z,
              unit = 2 * Math.tan((cam.fov * pi) / 360),
              depth = (z + 6) * unit;
            const cover = Math.max(1.75, 1.12 + 2 * Math.abs(0.5 - sea) + (W / H) * Math.abs(Math.sin(v.roll ?? 0)));
            back.scale.set(depth * 2 * cover, depth * cover, 1);
            back.position.set(x / 100 - THREE.MathUtils.clamp(x / 300, -depth * 0.61, depth * 0.61), -y / 100 + (0.5 - sea) * depth, -6);
            const g = action,
              k = (H * S) / h;
            g.clearRect(0, 0, g.canvas.width, g.canvas.height);
            g.save();
            g.translate((W * S) / 2, (H * S) / 2);
            g.rotate(v.roll ?? 0);
            g.scale(k, k);
            g.translate(-x, -y);
            paint(g, s, v);
            g.restore();
            g.save();
            g.translate((W * S) / 2, (H * S) / 2);
            g.scale((H * S) / 540, (H * S) / 540);
            if (night && !v.hit) rect(g, -530, -300, 1060, 600, '#31237024');
            if (!v.hit) atmosphere(g, f, night);
            if (v.speed && !v.hit) streaks(g, f, v.speed);
            g.restore();
            front.scale.set(((h / 100) * W) / H, h / 100, 1);
            front.position.set(x / 100, -y / 100, 0);
            front.rotation.z = v.roll ?? 0;
            front.material.map.needsUpdate = true;
          },
        },
      ];
    },
  };
}

export function coast(g, night) {
  const rand = seed(845);
  rect(g, 0, 0, 3200, 850, night ? wash(g, 240, 580, '#121538', '#304381', '#a0769b') : wash(g, 220, 600, '#1252ab', '#269be5', '#c2efff'));
  if (night) {
    for (let i = 0; i < 950; i++) oval(g, rand() * 3200, rand() * 850, rand() * 2, 1, '#fffff6bf');
    glow(g, 1900, 465, 200, '#9ae5ff');
    oval(g, 1900, 465, 58, 58, '#fffde9');
  }
  for (let i = 0; i < 29; i++) {
    const x = rand() * 3300,
      y = rand() * 480 + 265,
      r = rand() * 85 + 24;
    for (let j = 0; j < 19; j++) {
      const k = rand() * 4 - 2,
        b = r * (0.36 + rand() * 0.54) * (1 - 0.32 * Math.abs(k));
      const a = x + r * k,
        h = y - b - r * rand() * 0.32;
      oval(g, a, h, b, b, night ? '#7376a7' : '#fffef6');
      oval(g, a + b * 0.18, h + b * 0.23, b * 0.95, b, night ? '#424778' : '#dce6fc');
      oval(g, a + b * 0.2, h + b * 0.6, b * 1.1, b * 0.62, night ? '#323767' : '#b3cbed');
    }
    oval(g, x, y, r * 3, r * 0.12, night ? '#494777' : '#daeaff');
  }
  const ridge = seed(572);
  for (let j = 0; j < 2; j++) {
    const color = night ? ['#394472', '#2c3a68'][j] : ['#91c9eb', '#6aa7c7'][j];
    let d = 'M-30 820';
    for (let x = -30; x < 3300; x += 21) {
      const y = 633 + 28 * j + 53 * Math.sin(x * 0.005 + 2 * j) + 21 * Math.cos(x * 0.014) + ridge() * 16;
      d += ' L' + x + ' ' + y;
    }
    path(g, d + ' V820Z', color);
  }
  for (let j = 0; j < 3; j++)
    for (let x = -100; x < 3350; x += 110) {
      const h = rand() * 130 + 80 - j * 24;
      place(g, x, 816);
      path(
        g,
        `M-215 0 L-82 ${-h * 0.77} -54 ${-h * 0.72} 4 ${-h} 75 ${-h * 0.59} 97 ${-h * 0.66} 237 0Z`,
        (night ? ['#424674', '#343e68', '#28395f'] : ['#98bcde', '#709fc9', '#5085ac'])[j]
      );
      path(g, `M4 ${-h} L-54 ${-h * 0.72} -21 ${-h * 0.78} -44 ${-h * 0.52}Z`, '#ffffed59');
      g.restore();
    }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 86; i++) {
      const x = 46 * i - 100 + rand() * 36,
        y = 792 - (1 + Math.sin(x * 0.006)) * 42 * (2 - j),
        w = 31 + rand() * 41,
        h = rand() * 58 + 22;
      const wall = night ? '#3d456d' : ['#ffe4b5', '#ffd9c0', '#cee4eb', '#f5edcf'][i % 4];
      rect(g, x, y - h, w, h + 30, wall);
      rect(g, x, y - h, w * 0.31, h + 30, night ? '#293359' : '#968cab');
      path(g, `M${x - 4} ${y - h} l13 -15 h${w - 12} l8 15Z`, night ? '#242544' : '#c05f63');
      for (let k = 0; k < 6; k++)
        rect(g, x + 4 + (k % 3) * w * 0.3, y - h + 7 + Math.floor(k / 3) * 17, 7, 11, night && rand() < 0.46 ? '#ffd88c' : '#4f5a81');
      if (i % 2) tree(g, x, y + 22, rand() * 40 + 23, rand, night);
      if (i % 5 === 0) {
        place(g, x - 11, y, 0.64 + ridge() * 0.43);
        tree(g, 0, 0, 94, ridge, night, true);
        g.restore();
      }
    }
  rect(g, 0, 789, 3200, 30, night ? '#283351' : '#538780');
  rect(g, 0, 810, 3200, 800, night ? wash(g, 810, 500, '#437697', '#153158', '#110f32') : wash(g, 810, 440, '#5aceef', '#087fbe', '#114173'));
  for (let i = 0; i < 4700; i++) {
    const x = rand() * 3200,
      y = 815 + rand() * 650;
    path(g, `M${x} ${y} l${rand() * 122} -2 -18 ${rand() * 6}Z`, i % 3 ? '#ffffff45' : '#16295844');
  }
  for (let i = 0; i < 58; i++) tree(g, rand() * 3200, 813, rand() * 80 + 40, rand, night);
  rect(g, 0, 810, 3200, 11, night ? '#5d628e' : '#ccbeae');
  rect(g, 0, 821, 3200, 6, '#1c2756a1');
  for (let i = 0; i < 11500; i++) {
    const x = rand() * 3200,
      y = rand() * 1600;
    line(g, `M${x} ${y} l${4 + rand() * 50} -3`, rand() * 6, i % 2 ? '#ffffff10' : '#23215109');
  }
}
export function tree(g, x, y, r, rand, night, tall = false) {
  place(g, x, y);
  if (tall) g.scale(0.33, 1.45);
  rect(g, -4, -r, 9, r, '#383054');
  oval(g, 0, -r, r * 0.67, r * 0.78, night ? '#14274a' : '#22626a');
  for (let i = 0; i < 220; i++) {
    const a = rand() * pi * 2,
      k = rand() ** 0.5 * r * 0.7,
      dx = k * Math.cos(a),
      dy = k * Math.sin(a);
    const j = Math.floor(clamp(0.44 + ((dx - dy) * 0.68) / r + rand() * 0.22) * 3);
    oval(
      g,
      dx,
      -r + dy,
      r * 0.13,
      r * 0.07,
      (night ? ['#1a2044', '#183259', '#215073', '#357686'] : ['#19555e', '#268075', '#63a862', '#bfdd69'])[j],
      0,
      ink,
      -0.6
    );
  }
  g.restore();
}

// A wind-blown branch close to the lens moves faster than the subject.
export function frond(g, x, y, scale, angle, f, night = false) {
  const wave = Math.sin(f * 0.093 + x * 0.0003);
  place(g, x, y, scale, angle + wave * 0.046);
  const dark = night ? '#0f1330' : '#123752',
    mid = night ? '#222951' : '#206363',
    rim = night ? '#67669a' : '#ade06d';
  line(g, 'M0 3 Q28 -110 195 -164', 5, dark);
  for (let i = 0; i < 13; i++) {
    const k = i / 13,
      a = 1 - k;
    for (const side of [-1, 1]) {
      place(
        g,
        56 * a * k + 195 * k * k,
        3 * a * a - 220 * a * k - 164 * k * k,
        0.26 + 0.82 * a ** 0.6,
        -1.37 + 1.01 * k + side * (0.19 + 0.84 * a + 0.05 * wave),
        side
      );
      if (side < 0) g.scale(-1, -1);
      path(g, 'M0 0 Q55 -14 126 28 Q63 1 39 7 L44 5 Q17 11 0 0Z', mid, 1, dark);
      path(g, 'M0 0 Q38 -7 114 22 Q54 2 41 7 L48 4 Q12 9 0 0Z', dark);
      line(g, 'M8 -1 Q39 -9 77 4', 1.25, rim);
      g.restore();
    }
  }
  g.restore();
}
function atmosphere(g, f, night) {
  if (!night) {
    glow(g, 365, -286, 324, '#fff5cc', 0.36);
    for (let i = 0; i < 9; i++) {
      const x = i * 116 - 650;
      path(g, `M300 -340 L${x} 320 h${i % 2 ? 120 : 25} L365 -340Z`, wash(g, -310, 520, '#fff9d915', '#ffffed00'));
    }
  }
  const rand = seed(349);
  for (let i = 0; i < 90; i++) {
    const x = ((rand() * 1060 + f * (rand() + 0.3)) % 1060) - 530,
      y = 330 - ((rand() * 660 + f * 0.67) % 660);
    oval(g, x, y, rand() * 1.6, 1.2, '#fffeddac');
  }
  const v = g.createRadialGradient(0, 0, 230, 0, 0, 565);
  v.addColorStop(0, '#25134e00');
  v.addColorStop(1, '#190f493d');
  rect(g, -530, -300, 1060, 600, v);
}
export function quay(g, night = false) {
  const rand = seed(147);
  for (let x = -1950; x < 2100; x += 145) {
    rect(g, x, -96, 14, 105, night ? '#212043' : '#4a5277', 3, 1.5);
    rect(g, x + 10, -94, 3, 99, night ? '#5773a0' : '#ffecad');
    line(g, `M${x} -83 q72 32 146 0`, 3, night ? '#342946' : '#484366');
  }
  rect(g, -2000, -2, 4200, 600, night ? wash(g, 0, 230, '#627797', '#38345b', '#1d1837') : wash(g, 0, 200, '#fff2bc', '#e9ad7e', '#aa7585'));
  for (let x = -2000; x < 2050; x += 152) line(g, `M${x} 0 l-290 320`, 2, '#33275477');
  for (let y = 0; y < 500; y = y * 1.5 + 20) line(g, `M-2100 ${y} h4200`, 3, '#41244759');
  for (let j = 0; j < 2000; j++) {
    const x = rand() * 3700 - 1850,
      y = rand() * 220;
    line(g, `M${x} ${y} l${rand() * 42} -1`, rand() * 2 + 0.3, j % 2 ? '#20124339' : '#fffbe84a');
  }
}
