import { path, grad, line, rect, oval, ease, hold, solveArm, runningHand } from './toon.js';

const smooth = (a, b, t) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const surfaces = new Map();
const warm = [0.06, 1.22, 1.53];

// Keep the diffuse field independent of the moving eyes. One fixed sub-level
// dither rounds the long white ramps identically on every seek.
function surface(size) {
  if (surfaces.has(size)) return surfaces.get(size);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const h = c.getContext('2d'),
    image = h.createImageData(size, size);
  const hue = [0.47, 1.11, 1.45];
  for (let j = 0; j < size; j++) {
    const y = (100 * (j + 0.5)) / size - 50;
    for (let i = 0; i < size; i++) {
      const x = (100 * (i + 0.5)) / size - 50;
      const r = Math.sqrt(x * x + y * y);
      if (r > 49.9) continue;
      const dx = x - 8.57,
        dy = y - 6.5;
      const feather = 0.246 + 0.188 * smooth(0, -38, y);
      const crescent = smooth(50.64 - feather, 50.64 + feather, Math.sqrt(dx * dx + dy * dy));
      const side = 0.7 * x + 0.714 * y;
      const facing = Math.max(0, side) / Math.max(r, 1);
      const rim =
        smooth(45.5 - 6 * facing, 48.76, r) *
        (7.5 + 13.5 * facing) *
        smooth(-8, 29, side) *
        (1 - 0.32 * smooth(15, -11, x) * smooth(26, 46, y));
      const warmFill =
        10.9 * smooth(1, 37, y) +
        3.2 * smooth(5, 38, x) * smooth(-26, 0, y) * (1 - smooth(4, 26, y)) +
        1.6 * smooth(37, 48, y) +
        1.3 * smooth(0, 25, x) * smooth(-2, 20, y) * (1 - smooth(22, 35, y));
      const left = smooth(31, 47, -x) * smooth(-20, 6, y) * 5;
      const ambient = warmFill + left;
      const shadow =
        20.8 +
        12.2 * smooth(21, -39, x) +
        4 * smooth(40, 48, r) -
        11 * smooth(-4, 35, y) -
        3.5 * smooth(-30, -47, y) +
        3.9 * Math.exp(-(((y + 16) / 10) ** 2)) -
        3.15 * smooth(-21, -33, y) * (1 - smooth(-31, 0, x)) +
        1.5 * smooth(-31, -42, y);
      const k = j * size + i;
      let bits = Math.imul(k ^ 0x73ae53, 0x6e624eb7);
      bits = Math.imul(bits ^ (bits >>> 16), 0x7feb352d);
      const noise = (bits >>> 8) / 16777216 - 0.5;
      for (let q = 0; q < 3; q++) {
        const high = smooth(-15, -48, y),
          neutral = 0.32 + 0.13 * high;
        const reflected = hue[q] * (1 - neutral) + neutral + high * [-0.18, 0.04, 0.12][q];
        const tint = ambient * warm[q] + rim * hue[q];
        image.data[4 * k + q] = 255 - ((1 - crescent) * tint + crescent * shadow * reflected) + noise;
      }
      image.data[4 * k + 3] = 255;
    }
  }
  h.putImageData(image, 0, 0);
  surfaces.set(size, c);
  return c;
}
function sphere(g, x, y, a, b) {
  const size = a >= 48 ? 1024 : 128;

  g.save();
  const clip = new Path2D();
  clip.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
  g.clip(clip);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.translate(x, y);
  if (size === 128) {
    const m = g.getTransform();
    const scale = Math.hypot(m.a, m.b);
    g.setTransform(scale, 0, 0, scale, m.e, m.f);
    a -= 0.67;
    b -= 0.67;
  }
  g.drawImage(surface(size), -a / 0.98, -b / 0.98, (2 * a) / 0.98, (2 * b) / 0.98);
  g.restore();
}
function sleevePath(start, control, end, offset) {
  const p = new Path2D();
  p.moveTo(start[0] + offset, start[1]);
  p.arcTo(control[0] + offset, control[1], end[0] + offset, end[1], 8);
  p.lineTo(end[0] + offset, end[1]);
  return p;
}
function sleeve(g, p, start, control, end, base, low) {
  const width = 25;
  const tube = grad(g, 0, start[1] - 13, 0, end[1] + 9, base, base, base, low);
  path(g, p, null, width, tube);
  function band(offset, diameter, pigment) {
    const scale = Math.abs(g.getTransform().a);
    const b = sleevePath(start, control, end, offset);
    g.save();
    g.filter = 'blur(' + Math.max(0.52, scale * 0.405) + 'px)';
    path(g, b, null, diameter, pigment);
    g.restore();
  }
  band(4.7, 10.9, '#26083d42');
  band(-4.8, 4.7, '#fff7ca21');
}

const ink = '#221253',
  skin = '#ffffff',
  shade = '#e0d1c8',
  blush = '#fff2e9';

export function createPip(look = {}) {
  const {
    size = 1,
    coat = '#ff5526',
    low = '#e13419',
    pants = '#263f58',
    trim = '#67ddca',
    white = '#fff9e8',
    sign = '#f05926',
  } = look;
  return (stage, at, pose = {}) =>
    stage.cel(
      at,
      size,
      (g, width, f, ground) => {
        const {
          face = 'dry',
          lift = 0,
          bob = 0,
          lean = 0,
          tilt = 0,
          nod = 0,
          look: gaze = 0,
          sit = false,
          run = false,
          feet,
          swing = 0,
          weight = 1,
        } = pose;
        const w = Math.min(2.4, Math.max(1.9, width * 1.016)),
          walk = !!feet,
          stunned = face === 'alarm',
          dry = ['dry', 'pleased', 'cross', 'doubtful'].includes(face);
        const blink = pose.blink ?? (f + 43) % 97 < 3;
        const turn = Math.min(1, Math.max(-1, pose.turn ?? (stunned ? -0.27 : dry ? -0.15 : 0)));
        const hip = 144,
          foot = (sit ? 193 : 237) + lift - bob;
        g.save();
        g.translate(0, -foot);
        const shape = (p, c, t = w, s = ink) => path(g, p, c, t, s);
        const stroke = (p, c, t = 1) => shape(p, null, t, c);
        const el = (x, y, a, b, c, t = 0) => oval(g, x, y, a, b, c, t);
        const segment = (p, t, c) => line(g, p, t, c);
        const capsule = (p, t, c) => {
          segment(p, t + w * 2, ink);
          segment(p, t, c);
        };
        const fill = (x, r, c, b) => grad(g, x - r, 0, x + r, 0, b, c, c, c, b);

        function digit(x, y, dx, dy) {
          return grad(g, x - dx, y - dy, x + dx, y + dy, shade, skin, skin, blush, shade);
        }

        function leg(s, i) {
          const [dx, dy, dz = 0] = feet?.[i] ?? [s * 15, 0, 0];
          const [px, py] = ground(dx * (pose.side || 1), dz);
          const x = sit ? s * 16 - 32 : px,
            y = foot - lift + py + dy - 1;
          const base = s * (walk ? 15 - 10 * weight : 15),
            h = y - hip;
          g.save();
          g.translate(base, hip);
          if (sit) {
            const bend = x - base;
            const points = [
              [0, -14],
              [bend, 0],
              [bend, h - 9],
            ];
            capsule(points, 28, fill(bend, 30, pants, '#201940'));
            segment(
              [
                [0, -22],
                [bend - 6, -8],
                [bend - 6, h - 16],
              ],
              2,
              '#acbbf450',
            );
          } else if (walk) {
            const reach = x - base;
            const dir = pose.direction ?? pose.side ?? 1;
            const knee = [reach * 0.46 + dir * (Math.abs(dy) * 0.82 + weight * 7), h * 0.48 - 6];
            const ankle = [reach, h - 13],
              hip = [0, -6];
            const leg = [hip, knee, ankle];
            const pantsLight = grad(g, -4, -5, reach + 10, h - 5, pants, pants, '#1a203e');
            capsule(leg, 26, pantsLight);
            segment(
              leg.map(([x, y]) => [x - 7, y]),
              2,
              '#acbbf450',
            );
            segment(
              leg.map(([x, y]) => [x + 8, y]),
              2.4,
              '#14083670',
            );
            if (s < 0) {
              g.save();
              g.rotate(-Math.atan2(knee[0], knee[1] + 6));
              rect(g, -12, 7, 13, 19, 2, '#365670', 1.25);
              rect(g, -12, 6, 13, 6, 1, '#436782', 1.2);
              g.restore();
            }
          } else {
            g.save();
            g.transform(1, 0, (x - base) / h, 1, 0, 0);
            const bottom = h - 11;
            shape(`M-14 -4 H14 Q14 37 14 ${bottom} L-14 ${bottom} Q-15 42 -14 -4Z`, fill(0, 14, pants, '#201940'));
            stroke(`M-9 11 L-10 ${bottom - 14} M-12 ${bottom - 4} Q-6 ${bottom - 6} 13 ${bottom - 5}`, '#acbbf450', 0.8);
            stroke(`M9 12 L8 ${bottom - 7}`, '#14083670', 1.5);
            stroke(`M-13 ${bottom - 9} q4 -1 6 0 m-1 -5 l5 1 M11 11 q-4 5 -3 14`, '#10053d70', 1);
            if (s < 0) {
              rect(g, -15, 20, 13, 19, 2, '#365670', 1.25);
              rect(g, -15, 19, 13, 6, 1, '#436782', 1.2);
            }

            g.restore();
          }
          g.translate(x - base, h);
          g.scale((pose.direction ?? pose.side ?? s) * 0.79, 1.19);
          const leather = coat;
          shape('M-11 -4 Q-11 -14 -7 -19 Q0 -22 7 -18 L10 -12 Q15 -10 15 -4Z', fill(1, 12, leather, low));
          shape('M-11 -5 Q-8 -13 3 -12 Q14 -12 15 -5Z', grad(g, 0, -12, 0, -5, white, '#dfd5e9'), 1.6);
          shape('M-11 -6 Q1 -4 15 -6 Q18 -2 14 0 Q3 2 -10 0 Q-13 -1 -11 -6Z', white, 1.65);
          for (let i = 0; i < 2; i++) rect(g, -7, -18 + i * 3.4, 15, 2.5, 1, trim, 0.72);
          g.restore();
        }

        leg(1, 0);
        leg(-1, 1);
        const slope = Math.atan2(lean, hip);
        g.translate(0, hip);
        g.rotate(slope);
        g.translate(0, -hip);
        const body = 'M-28 39 Q-38 49 -39 102 Q-43 132 -33 135 H32 Q43 133 39 101 Q38 47 27 39Z';
        g.save();
        g.translate(0, 41);
        g.scale(1, (hip - 41) / 93);
        g.translate(0, -41);
        shape(body, grad(g, -40, 0, 40, 0, low, coat, coat, coat, coat, low));
        g.save();
        g.clip(new Path2D(body));
        rect(g, -46, 38, 92, 103, 0, grad(g, -19, 43, -6, 137, '#22104050', '#ffedc90a', '#ffdcb305', '#29114a2c'));
        rect(g, -46, 38, 92, 103, 0, grad(g, -40, 0, 40, 0, '#28134016', '#33145500', '#33145500', '#25144212', '#25144249'));
        stroke('M-32 78 L-34 100 M-34 106 Q-34 114 -30 116', '#fffff45c', 2.5);
        stroke('M-39 116 q5 4 14 4 M40 117 q-7 3 -12 2 M41 108 l-5 1', '#1a034037', 1.8);
        g.restore();

        if (look.jacket) look.jacket(g, w, { coat, low, trim });
        else {
          rect(g, -35, 128, 70, 10, 4, fill(-6, 40, low, '#b72029'), w);
          shape('M-29 45 Q-27 30 -16 34 H23 Q32 38 30 48 L11 65 L-28 53Z', grad(g, -5, 45, 1, 62, '#a62a39', low, coat));
          stroke('M-26 49 Q-12 57 12 58 V135', ink, 2);
          stroke('M-25 47 Q-12 54 15 55 V128', trim, 1.6);
          rect(g, 8, 59, 7, 13, 2, trim, 1.5);
          shape('M-27 79 H0 V97 L-13 103 L-27 97Z', grad(g, 0, 79, 0, 102, '#ad2424', low, low), 1.45);
          rect(g, -28, 76, 29, 7, 2, white, 1.5);
          el(-14, 80, 1.6, 1.6, coat);
          for (const s of [-1, 1]) stroke(`M${s * 30} 105 l${-s * 10} 12`, ink, 2);
        }
        const contact = g.createRadialGradient(0, 0, 44, 0, 0, 59);
        contact.addColorStop(0, '#160e4560');
        contact.addColorStop(1, '#160e4500');
        g.clip(new Path2D(body));
        rect(g, -37, 34, 74, 29, 0, contact);
        g.restore();

        function arm(s, hand) {
          const swingX = walk ? s * swing * weight * 16 : 0;
          const start = [s * 37, 59],
            restY = s > 0 ? 125 : 130;
          const direction = pose.direction ?? 1;
          const [rx, ry] = run
            ? runningHand(start, direction, s, s * swing)
            : [s * 51 + swingX, sit ? 111 : restY - Math.abs(swingX) * 0.62];
          const { x: tx = rx, y: ty = ry, angle, lifted, kind = run ? 'fist' : 'open', prop } = hand || {};
          if (prop) {
            return hold(g, w, { skin, top: coat, lamp: stage.mood === 'kitchen', trim: look.cuff ?? low }, s, start, {
              ...hand,
              x: tx,
              y: ty,
              angle: (hand.angle ?? 0) - slope,
            });
          }
          const { elbow: control, wrist: end } = solveArm(start, tx, ty, run ? direction : lifted ? s : -s);
          const [x, y] = end;
          const p = sleevePath(start, control, end, 0);
          path(g, p, null, 25 + w * 2, ink);
          sleeve(g, p, start, control, end, coat, low);
          if (stage.mood === 'kitchen') stroke('M-46 55 Q-42 45 -31 52', '#ffdf91aa', 3);
          g.save();
          g.translate(x, y);
          const rotation = Math.atan2(control[0] - x, y - control[1]);
          g.rotate(rotation);
          if (y > 110) stroke('M-12 -17 Q-8 -13 -2 -14 M12 -24 L8 -23 M11 -16 l-6 2', '#32034f4d', 1.5);
          if (kind === 'fist') g.translate(0, -6);
          rect(g, -12.5, -3, 25, 12, 4, fill(-2, 14, low, look.cuff ?? '#ae2927'), w);
          for (let i = -9; i <= 10; i += 4)
            segment(
              [
                [i, 0],
                [i, 5],
              ],
              0.85,
              '#44166566',
            );

          g.translate(0, kind === 'fist' ? 14 : 7);
          g.rotate((angle ?? (run ? rotation : -s * 0.13)) - rotation);
          if (kind === 'fist') {
            g.translate(0, 5);
            sphere(g, 0, 0, 14, 14);
            el(0, 0, 14, 14, null, w);

            g.scale(-s, 1);
            for (let j = -1; j <= 1; j++)
              capsule(
                [
                  [-6, 8 * j],
                  [10 - j * j * 2, j * 8 + 1],
                ],
                6.5,
                digit(2, 8 * j + 1, 0, 3.4),
              );
            capsule(
              [
                [-9, -7],
                [-9, 4],
              ],
              9,
              digit(-9, 0, 4.5, -0.1),
            );
          } else {
            g.scale(s, 1);
            for (let i = -1; i <= 1; i++) {
              const a = i * 9.1;
              if (kind === 'point') {
                if (i === -1)
                  capsule(
                    [
                      [-6, 13],
                      [-8, 37],
                    ],
                    7.5,
                    digit(-7, 25, 4, 0),
                  );
                else
                  capsule(
                    [
                      [a, 13],
                      [a, 20],
                    ],
                    7.2,
                    digit(a, 16, 4, 0),
                  );
                continue;
              }
              const finger = new Path2D();
              finger.moveTo(a * 0.85, 15);
              finger.quadraticCurveTo(a + 0.2, 22, a - 2, 24);
              finger.quadraticCurveTo(a - 4, 28, a - 3, 30 - i * i * 1.7);
              path(g, finger, null, 10.7, ink);
              path(g, finger, null, 7.3, digit(a - 1.7, 23, 4.4, 0.65));
            }
            sphere(g, 0.1, 10, 13.5, 11.4);
            el(0.1, 10, 13.5, 11.4, null, w);
            capsule(
              [
                [-4, 3],
                [-14, 11],
              ],
              8.8,
              digit(-9, 7, 3.15, 3.15),
            );
          }
          g.restore();
        }

        arm(-1, pose.left);
        arm(1, pose.right);
        g.translate(tilt * 14, 0);
        g.rotate(-slope);
        sphere(g, 0, 0, 49, 49);
        el(0, 0, 49, 49, null, w);
        if (stage.mood === 'kitchen') {
          shape('M31 -36 Q55 -9 31 36 Q45 14 44 -1 Q44 -21 31 -36', '#afdcff', 0);
          stroke('M-34 -32 Q-16 -48 4 -46', '#ffe4a9', 1.6);
        }
        g.rotate(tilt);
        const k = Math.abs(turn),
          profile = ease(k, 0.65, 1),
          tx = turn * (24 + 13 * profile),
          eyeY = (stunned ? 1.8 : dry ? 10.6 : walk ? 4.3 : 6.4) + nod * (nod > 0 ? 5 : 9);
        g.translate(tx, eyeY);
        const eyeFill = grad(g, 0, -10, 0, 15, ink, '#29155c', '#433187');
        for (const s of [-1, 1]) {
          const far = s * turn > 0;
          if (far && profile > 0.88) continue;
          g.save();
          g.translate((dry ? 18.8 : stunned ? 19.55 : walk ? 20.45 : 21.1) * s * (1 - 0.28 * k * k - 0.5 * profile) + gaze * 2, 0);
          g.scale((1 - (far ? 0.52 : 0.11) * k * k) * (far ? 1 - profile : 1 - 0.35 * profile), 1);
          g.save();
          g.scale(s, 1);
          const raised = dry && s > 0 && face !== 'cross';
          g.translate(0, stunned ? -18.7 : raised ? -20 : dry ? -14 : walk ? -16.4 : -17.4);
          g.rotate(
            stunned || face === 'glum'
              ? 0.31
              : face === 'cross'
                ? -0.36
                : raised
                  ? -0.28
                  : dry
                    ? -0.04
                    : walk
                      ? s < 0
                        ? -0.06
                        : 0.08
                      : 0.1,
          );
          shape('M-13 -1.5 Q-13 -3 -11 -3 L3 -3 Q5 -3 6 -2.4 L13 1 Q15 3 12 3 L4 2 L-11 2.6 Q-13 2.6 -13 1Z', ink, 0);

          g.restore();
          if (blink || face === 'laugh') stroke(face === 'laugh' ? 'M-9 3 Q0 -6 9 3' : 'M-9 1 Q0 9 9 1', ink, 3.8);
          else if (dry) {
            g.rotate(s > 0 ? -0.055 : 0.025);
            g.scale(1.065, s > 0 ? 1 : 0.93);
            shape(
              'M-10.9 -.6 Q-11 -2.3 -9 -2.1 Q0 -1.75 9 -2.1 Q11 -2.3 10.9 -.6 C10.6 6.3 6 10.2 0 10.2 C-6 10.2 -10.6 6.3 -10.9 -.6Z',
              eyeFill,
              0,
            );
            el(-3.7, 2.6, 1.31, 1.4, skin);
          } else {
            if (stunned) g.translate(-1.88, 0);
            el(0, 0, 9.65, walk ? 11.6 : stunned ? 13.1 : 13.4, eyeFill);
            el(-3.1, -4.9, 2.24, 2.24, skin);
          }
          g.restore();
        }
        g.save();
        g.translate(-turn * profile * 6, -nod * 1.6);
        g.scale(1 - 0.48 * profile, 1);
        const mouth =
          pose.mouth ??
          (stunned
            ? 'o'
            : face === 'pleased'
              ? 'crook'
              : face === 'laugh'
                ? 'grin'
                : face === 'bright'
                  ? 'smile'
                  : face === 'glum' || face === 'cross'
                    ? 'frown'
                    : 'flat');
        if (mouth === 'o') {
          el(-0.2, 22.1, 4.55, 4.1, ink);
          el(-0.1, 23.8, 2.2, 0.84, '#f58b88');
        } else if (mouth === 'grin') {
          shape('M-9 18 L9 16 Q4 34 -9 18Z', ink, 1);
          el(1, 23, 3, 1, '#f58b88');
        } else
          stroke(
            {
              crook: 'M-8 16 C-.5 16 3 18 7.8 12.5',
              smile: 'M-6 19.6 Q1 22.5 6.5 17.7',
              frown: 'M-5 21 Q0 18 5 21',
              flat: 'M-4.9 21.3 L3 21.3 L5.4 22.5',
            }[mouth],
            ink,
            3.75,
          );
        g.restore();
        g.translate(-tx, -eyeY);
        const angle = Math.asin(0.73) + turn * (0.76 + 0.29 * profile);
        if (turn < 0.52) {
          const markY = 22.4 + Math.max(0, nod) * 5 + 3 * ease(k, 0.25, 0.65);
          const rimX = Math.sqrt(45 ** 2 - markY ** 2);
          g.translate(Math.min(rimX - 3, 43 * Math.sin(angle)), markY);
          g.scale(Math.min(1, Math.cos(angle) * 1.25) * (1 - 0.55 * ease(turn, 0.13, 0.51)), 1);
          if (typeof sign === 'function') sign(g, w);
          else if (sign)
            for (const [x, y, r] of [
              [-2, 0, 2.45],
              [4.2, -3.6, 2.05],
              [2.2, 3.95, 1.75],
            ])
              el(x, y, r, r, sign);
        }
        g.restore();
      },
      pose.shadow !== false,
    );
}
