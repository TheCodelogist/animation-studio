// 2D "ball-head" character: drawn procedurally on a canvas every frame (no image assets), shown as an upright billboard in
// the 3D world, with a cast shadow in the scene's shade colour.
// All drawing units are HEAD DIAMETERS (D): origin = ground point between the feet, x right, y DOWN (canvas convention).
// The rig's native side view faces screen-LEFT; facing 'right' mirrors the whole drawing.
import * as THREE from 'three';
import { S } from './scale.js';

export const INK = '#140b10', WHITE = '#fbf6f5', LAV = '#e6dbe3';        // dark-plum ink (never #000), head fill, lavender head shade
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mixA = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rgbOf = (h) => { if (h[0] !== '#') return h.match(/[\d.]+/g).slice(0, 3).map(Number); const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mixHex = (a, b, k) => { const x = rgbOf(a), y = rgbOf(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], k))).join(',')})`; };
const mulHex = (a, m) => `rgb(${rgbOf(a).map((v, i) => Math.round(v * m[i])).join(',')})`;
const turnTo = (v, a) => [v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a)];   // a light vector { x, y } (drawing units, y down) rotated by a

// ---------- canvas helpers ----------
function curve(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const e = i === pts.length - 2 ? pts[i + 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    g.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]);
  }
  if (pts.length === 2) g.lineTo(pts[1][0], pts[1][1]);
}
function stroke(g, pts, w, col = INK) { curve(g, pts); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
function inked(g, path, fill, w) { path(); g.lineJoin = 'round'; g.lineWidth = w * 2; g.strokeStyle = INK; g.stroke(); path(); g.fillStyle = fill; g.fill(); }   // fill + outside ink contour of width w
function ell(g, x, y, a, b, rot = 0, a0 = 0, a1 = 2 * Math.PI) { g.beginPath(); g.ellipse(x, y, a, b, rot, a0, a1); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function rpoly(g, pts, r) {
  const n = pts.length, a = pts[n - 1], b = pts[0]; g.beginPath(); g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  pts.forEach((p, i) => { const q = pts[(i + 1) % n]; g.arcTo(p[0], p[1], q[0], q[1], r[i] ?? r); }); g.closePath();
}
// the drawing helpers the built-in hats and props use - for your own prop / hat functions:
//   DRAW.stroke(g, [[x,y],..], width, colour = INK)   round-ended curve through the points
//   DRAW.inked(g, () => pathCall, fill, inkWidth)      fill + outside ink contour, e.g. DRAW.inked(g, () => DRAW.rrect(g, x, y, w, h, r), '#c33', 0.03)
//   DRAW.ell(g, x, y, a, b) / DRAW.rrect(g, x, y, w, h, r) / DRAW.poly(g, pts) / DRAW.rpoly(g, pts, r)   begin a path (then g.fill() / inked)
export const DRAW = { stroke, inked, ell, rrect, poly, rpoly, curve };
function ik(a, c, l1, l2, side) {                         // two-bone joint between a and c; side = +1 / -1 picks the bend
  const dx = c[0] - a[0], dy = c[1] - a[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-3) || 1e-3;
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)) * side, ux = dx / d, uy = dy / d;
  return [a[0] + ux * x - uy * h, a[1] + uy * x + ux * h];
}

// ---------- expressions: [eyes, mouth, brow] ----------
// eyes: dot oval arc half low closed squash wince wide red none | mouth: flat smile open openS smirkA smirkB smirkS grin grinW teeth o wavy frown none
//   + the talking mouths say() swaps between: 'talk-<small|open|wide|round>-<plain|grin|angry>' (TALK below)
// brow: '' (= the calm resting brow) none frown raised short arch angry worry up cock | optional 4th entry: head overlay ('hatch' = dark hatched crown)
//   EVERY brow style draws BOTH brows (frown / raised / short / arch drew one and read as a missing eyebrow). The one deliberate
//   exception is 'cock' (a smirk): the far brow arched high, the near one low and flat - still two brows. With glasses the brows sit above the rims.
export const EXPRESSIONS = {
  neutral: ['dot', 'flat', ''],
  focus: ['oval', 'openS', 'frown'],      // half-lidded, working
  smug: ['half', 'smirkA', 'raised'],
  joy: ['arc', 'smile', ''],
  laugh: ['arc', 'open', ''],
  grin: ['half', 'grin', ''],
  smirk: ['half', 'smirkS', 'cock'],      // one brow cocked (drawn as high + low, never as a single brow)
  flinch: ['wince', 'teeth', ''],
  shock: ['wide', 'o', 'up'],
  worry: ['dot', 'wavy', 'worry'],
  angry: ['dot', 'frown', 'angry'],
  sleepy: ['low', 'flat', ''],
  blink: ['closed', 'flat', ''],
  rage: ['red', 'grinW', 'angry', 'hatch'],   // hatched dark crown, red eyes, toothy grin
};
// fc = [eyeL x,y, eyeR x,y, mouth x,y] relative to the head centre, in D
function drawFace(g, [eyes, mouth, brow], fc, turn, eyeType, ms = 1, drop = 0) {      // eyeType = the character's own eye (look.eyes); ms = mouth scale (blink in-betweens); drop = D a talking mouth hangs lower (under a moustache)
  if (eyes === 'dot' && eyeType === 'ring') eyes = 'wide';
  const ang = Math.atan2(fc[3] - fc[1], fc[2] - fc[0]);
  const at = (x, y, fn) => { g.save(); g.translate(x, y); g.rotate(ang); fn(); g.restore(); };
  const lw = 0.034, lidw = 0.027;
  g.fillStyle = INK;
  const eyesIn = eyes;
  [[fc[0], fc[1], -1], [fc[2], fc[3], 1]].forEach(([x, y, sd]) => at(x, y, () => {
    const eyes = eyesIn === 'wink' ? (sd < 0 ? 'wide' : 'arc') : eyesIn;   // 'wink': near eye open wide, far eye shut in a happy arc
    const lid = lerp(0.088, sd < 0 ? 0.08 : 0.105, turn);
    g.fillStyle = INK;
    if (eyes === 'dot') { ell(g, 0, 0, 0.045, 0.068); g.fill(); }
    if (eyes === 'oval') { g.save(); g.beginPath(); g.rect(-0.2, -0.047, 0.4, 0.3); g.clip(); ell(g, 0.008, -0.005, 0.05, 0.078); g.fill(); g.restore(); }   // disc cut flat by the lid
    if (eyes === 'arc') stroke(g, [[-0.065, 0.025], [0, -0.075], [0.065, 0.025]], lw);
    if (eyes === 'half' || eyes === 'low' || eyes === 'squash') {
      if (eyes === 'half') ell(g, 0.012, 0.018, 0.049, 0.066);                             // oval hanging under the lid line
      else ell(g, 0.012, -0.03 + (eyes === 'squash' ? 0.012 : 0), eyes === 'squash' ? 0.034 : 0.048, eyes === 'low' ? 0.045 : 0.03, 0, 0, Math.PI);
      g.fill();
    }
    if (['half', 'low', 'squash', 'closed'].includes(eyes)) stroke(g, [[-lid, -0.03], [lid, -0.03]], lidw);
    if (eyes === 'wince') { stroke(g, [[-0.085, 0.01], [0, -0.016], [0.085, 0.01]], lw); stroke(g, [[-sd * 0.075, -0.04], [sd * 0.065, -0.105]], 0.034); }   // reads "> <"
    if (eyes === 'red') { g.beginPath(); g.moveTo(-0.085, -0.03 * sd); g.quadraticCurveTo(0, -0.07, 0.085, 0.03 * sd); g.quadraticCurveTo(0, 0.07, -0.085, -0.03 * sd); g.fill(); ell(g, 0, 0, 0.03, 0.03); g.fillStyle = '#d0143c'; g.fill(); g.fillStyle = INK; }
    if (eyeType === 'lash' && ['dot', 'oval', 'half', 'wide'].includes(eyes)) { stroke(g, [[sd * 0.035, -0.055], [sd * 0.085, -0.1]], 0.02); stroke(g, [[sd * 0.05, -0.02], [sd * 0.105, -0.045]], 0.02); }
    if (eyes === 'wide') { ell(g, 0, 0, 0.068, 0.092); g.fillStyle = WHITE; g.fill(); g.lineWidth = 0.024; g.strokeStyle = INK; g.stroke(); ell(g, 0, 0.005, 0.022, 0.026); g.fillStyle = INK; g.fill(); }
    if (brow === 'frown') stroke(g, sd < 0 ? [[-0.1, -0.046], [0.075, -0.044]] : [[-0.082, -0.048], [0.088, -0.05]], 0.027);   // the heavy lid line of a frown
    // brows: one per eye, the same stroke mirrored (m = toward the nose is +x for the far eye, -x for the near one). bw = the far brow shortens as the head turns,
    // by = with glasses every brow is lifted clear of the rim (rim top 0.118 above the eye centre)
    const m = -sd, bw = sd < 0 ? lerp(1, 0.82, turn) : 1, by = eyeType === 'glasses' ? -0.036 : 0, B = (pts, w) => stroke(g, pts.map(([x, y]) => [x * m * bw, y + by]), w);
    if (brow === '' && eyes !== 'wince' && eyes !== 'none') { const up = eyes === 'wide' ? -0.022 : eyes === 'arc' ? -0.012 : 0; B([[-0.078, -0.124 + up], [0, -0.138 + up], [0.08, -0.124 + up]], 0.03); }   // the RESTING brow - '' is a calm brow, never a bare forehead ('none' = no brow: only under a hat / hair that covers them; wince draws its own)
    if (brow === 'frown') B([[-0.071, -0.159], [0.015, -0.152], [0.08, -0.118]], 0.03);        // outer end high, inner end low
    if (brow === 'raised') B([[-0.095, -0.145], [0, -0.185], [0.105, -0.115]], lw);
    if (brow === 'short') B([[-0.065, -0.137], [0.075, -0.123]], 0.044);
    if (brow === 'arch') B([[-0.085, -0.14], [0.02, -0.18], [0.105, -0.125]], lw);
    if (brow === 'cock') B(sd < 0 ? [[-0.095, -0.165], [0, -0.215], [0.105, -0.14]] : [[-0.085, -0.118], [0.085, -0.108]], sd < 0 ? lw : 0.036);   // far brow high, near brow low and flat
    if (brow === 'angry') B([[-0.1, -0.17], [0.07, -0.085 + (by ? 0.02 : 0)]], 0.04);          // inner end low
    if (brow === 'worry') B([[-0.1, -0.105], [0.06, -0.175]], 0.034);                         // inner end high
    if (brow === 'up') B([[-0.085, -0.155], [0, -0.21], [0.085, -0.155]], lw);
  }));
  at(fc[4], fc[5], () => {
    g.scale(ms, ms);
    if (mouth.startsWith('talk-')) { g.translate(0, drop); drawTalk(g, mouth, turn); }
    if (mouth === 'flat') stroke(g, [[-0.05, 0], [0.05, 0]], lw);
    if (mouth === 'frown') stroke(g, [[-0.06, 0.03], [0, -0.02], [0.06, 0.03]], lw);
    if (mouth === 'wavy') stroke(g, [[-0.085, 0.005], [-0.045, -0.022], [0, 0.012], [0.045, -0.022], [0.085, 0.005]], 0.03);
    if (mouth === 'o') { ell(g, 0, 0.005, 0.042, 0.058); g.fillStyle = '#1a1018'; g.fill(); }
    if (mouth === 'open' || mouth === 'openS') {                                           // teardrop; the big one shows a pink tongue
      const big = mouth === 'open', ms = big ? 0.93 : 0.78;
      g.save(); if (!big) g.rotate(-1.0); g.scale(ms * 1.1, ms);
      g.beginPath(); g.moveTo(-0.005, -0.085); g.bezierCurveTo(0.07, -0.03, 0.075, 0.07, 0.005, 0.07); g.bezierCurveTo(-0.07, 0.07, -0.06, -0.03, -0.005, -0.085);
      g.fillStyle = '#1a1018'; g.fill();
      if (big) { g.save(); g.clip(); ell(g, 0.01, 0.045, 0.026, 0.014); g.fillStyle = '#e06a8a'; g.fill(); g.restore(); }
      g.restore();
    }
    if (mouth === 'smile') stroke(g, [[-0.055, -0.012], [0, 0.04], [0.055, -0.018]], lw);
    if (mouth === 'smirkA') { g.rotate(-ang); g.beginPath(); g.moveTo(-0.052, -0.05); g.quadraticCurveTo(-0.005, 0.0, 0.05, 0.036); g.quadraticCurveTo(0.052, 0.05, 0.035, 0.05); g.bezierCurveTo(-0.02, 0.05, -0.05, 0.01, -0.06, -0.04); g.quadraticCurveTo(-0.06, -0.052, -0.052, -0.05); g.fillStyle = INK; g.fill(); }
    if (mouth === 'smirkB') { g.beginPath(); g.moveTo(-0.068, -0.04); g.quadraticCurveTo(-0.005, 0.012, 0.064, 0.012); g.quadraticCurveTo(0.075, 0.02, 0.064, 0.03); g.bezierCurveTo(0.01, 0.05, -0.05, 0.03, -0.078, -0.03); g.quadraticCurveTo(-0.08, -0.045, -0.068, -0.04); g.fillStyle = INK; g.fill(); }
    if (mouth === 'smirkS') stroke(g, [[-0.06, 0.028], [0.01, 0.035], [0.065, -0.03]], 0.034);
    if (mouth === 'grin' || mouth === 'grinW') {                                           // crescent, straight top edge, lower-teeth ticks
      const wide = mouth === 'grinW', w = wide ? 0.15 : 0.155, top = wide ? -0.04 : -0.03, n = wide ? 4 : 3; if (!wide) g.rotate(0.14);
      g.beginPath(); g.moveTo(-w, top); g.quadraticCurveTo(0, top + 0.014, w, top + 0.004); g.bezierCurveTo(w * 0.55, top + (wide ? 0.094 : 0.082), -w * 0.45, top + (wide ? 0.106 : 0.072), -w, top); g.closePath();
      g.fillStyle = INK; g.lineJoin = 'round'; g.lineWidth = 0.02; g.strokeStyle = INK; g.stroke(); g.fill();
      g.fillStyle = WHITE; for (let i = 0; i < n; i++) { rrect(g, -0.045 * n / 3 + i * 0.042, top + 0.034 + i * 0.002, 0.031, 0.012, 0.004); g.fill(); }
    }
    if (mouth === 'teeth') {                                                               // gritted tooth grid
      rrect(g, -0.085, -0.055, 0.17, 0.11, 0.032); g.fillStyle = WHITE; g.fill(); g.lineWidth = 0.03; g.strokeStyle = INK; g.stroke();
      g.lineWidth = 0.016; g.lineCap = 'butt'; g.beginPath();
      for (const x of [-0.04, 0, 0.04]) { g.moveTo(x, -0.05); g.lineTo(x, 0.05); }
      g.moveTo(-0.08, 0); g.lineTo(0.08, 0); g.stroke();
    }
  });
}

// ---------- talking mouths (lip sync) ----------
// say() swaps between these on the frames where the voice level changes. [width, height] in D; `mood` bends them: grin = flat top edge, corners up, upper teeth;
// angry = arched top, flat bottom, corners down, both rows of teeth; plain = an oval. 'round' (o / oo / w) is an oval in every mood.
// A shouting mouth is 0.23 x 0.17 D: 2.5-3 x the area of the old 'open' teardrop, so it reads on a 150 px head.
export const TALK = { small: [0.15, 0.065], open: [0.2, 0.17], wide: [0.27, 0.15], round: [0.125, 0.155] }, MOODS = { plain: 'flat', grin: 'smile', angry: 'frown' };   // mood -> the closed mouth
export function drawTalk(g, mouth, turn = 0) {
  const [, shape, mood] = mouth.split('-'), [w0, h] = TALK[shape], w = w0 * lerp(1, 0.86, turn) / 2, c = shape === 'round' ? 0 : mood === 'grin' ? 1 : mood === 'angry' ? -1 : 0;
  // two arcs between the corners: top bulges ht, bottom hb (a quadratic's apex is half its control offset); the corners ride up (grin) or down (angry)
  const yc = -0.3 * h * c, ht = h * (1 - 0.8 * c), hb = h * (1 + 0.8 * c), path = () => { g.beginPath(); g.moveTo(-w, yc); g.quadraticCurveTo(0, yc - ht, w, yc); g.quadraticCurveTo(0, yc + hb, -w, yc); g.closePath(); };
  g.save(); g.translate(0, 0.3 * h);                                                       // it opens DOWNWARD from the lip line
  if (shape === 'round') { ell(g, 0, 0, w, h / 2); g.lineWidth = 0.03; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#1a1018'; g.fill(); g.restore(); return; }
  path(); g.lineJoin = 'round'; g.lineWidth = 0.03; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#1a1018'; g.fill();
  g.save(); path(); g.clip(); const top = yc - ht / 2, bot = yc + hb / 2, th = Math.min(0.045, 0.3 * (bot - top));
  if (shape !== 'small') { ell(g, 0.01, bot - 0.01, w * 0.55, (bot - top) * 0.3); g.fillStyle = '#e06a8a'; g.fill(); }                    // tongue
  if (shape !== 'small' || c) { g.fillStyle = WHITE; if (c >= 0 || shape === 'wide') g.fillRect(-w, top - 0.01, 2 * w, th + 0.01); if (c < 0) g.fillRect(-w, bot - th * 0.8, 2 * w, th); }   // teeth: upper row (grin, wide), lower row (angry)
  g.restore(); g.restore();
}

// ---------- hats (head units, centre of the head = 0,0). base = y under which the head is visible ----------
const CAP_FRONT = [0.004, -0.355, 0.44, 0.116, 0, 0, 0, 0.089, 0.9, 0, 0.085, 0.33, 0.13, 0, 0];
const CAP_34 = [0.105, -0.455, 0.465, 0.175, 12, -0.02, 0.04, 0.085, 0.93, 0.12, 0.215, 0.34, 0.1, 0, 1];   // 3/4, tilted
const CAP_SIDE = [0.02, -0.415, 0.455, 0.17, 6, 0.01, 0, 0.05, 0.9, -0.25, 0.2, 0.25, 0.06, -4, 0];
function engineerCap(g, P, c, q, fv) {                     // striped railroad cap: [cx,cy, a,b, tilt, poleX, bandDx,bandDy,bandScale, vx,vy,va,vb,vtilt, shade]
  const [cx, cy, a, b, tilt, px, bdx, bdy, bs, vx, vy, va, vb, vt, shade] = P, o = 0.03, vr = vt * Math.PI / 180;
  g.save(); g.translate(cx, cy); g.rotate(tilt * Math.PI / 180);
  ell(g, vx, vy, va + o, vb + o, vr); g.fillStyle = INK; g.fill();
  ell(g, vx, vy, va, vb, vr); g.fillStyle = mixHex(c.main, '#1a1830', 0.35 * clamp(-vx / 0.2)); g.fill();
  ell(g, bdx, bdy, a * bs + o, b + o); g.fillStyle = INK; g.fill();
  ell(g, bdx, bdy, a * bs, b); g.fillStyle = c.band; g.fill();
  g.save(); g.clip(); g.strokeStyle = mixHex(c.stripe, c.main, 0.4); g.lineWidth = 0.008;
  [0.02, 0.04, 0.06, 0.08, 0.1].forEach((d, i) => { ell(g, bdx, bdy - lerp(d, 0.05 + 0.014 * Math.min(i, 2), fv), a * bs, b); g.stroke(); });
  g.restore();
  const crown = () => { g.beginPath(); for (let i = 0; i < 48; i++) { const t = i / 48 * 2 * Math.PI, cs = Math.cos(t), s = Math.sin(t); g.lineTo(a * Math.sign(cs) * Math.abs(cs) ** 0.8, b * Math.sign(s) * Math.abs(s) ** 0.8); } g.closePath(); };
  inked(g, crown, c.main, o);
  const py = -b * Math.sqrt(Math.max(1 - (px / a) ** 2, 0)), yc = 0.6 * b, Bv = yc - py, A = a * 1.12, n = 17;   // stripes = meridians from the top button
  const pt = (l, th) => [px * Math.max(Math.cos(th), 0) + A * Math.sin(l) * Math.sin(th), yc - Bv * Math.cos(th)];
  g.save(); g.clip(); g.fillStyle = c.stripe;
  for (let i = -4; i < n + 4; i++) {
    const l0 = ((i + 0.31) / n - 0.5) * Math.PI / q, l1 = ((i + 0.69) / n - 0.5) * Math.PI / q, pts = [];
    if (Math.abs(l0) > Math.PI / 2 || Math.abs(l1) > Math.PI / 2) continue;
    for (let j = 0; j <= 12; j++) pts.push(pt(l0, j / 12 * 2.1));
    for (let j = 12; j >= 0; j--) pts.push(pt(l1, j / 12 * 2.1));
    poly(g, pts); g.fill();
  }
  if (shade > 0.01) { const gr = g.createLinearGradient(-a, 0, -0.1 * a, 0); gr.addColorStop(0, `rgba(24,34,84,${0.42 * shade})`); gr.addColorStop(1, 'rgba(24,34,84,0)'); g.fillStyle = gr; g.fillRect(-a, -b, a, 2 * b); }
  g.restore();
  ell(g, px, py + 0.012, 0.03, 0.026); g.fillStyle = INK; g.fill(); ell(g, px, py + 0.012, 0.018, 0.015); g.fillStyle = '#eae5e7'; g.fill();
  g.restore();
}
const dome = (g, y, a, b) => () => { g.beginPath(); g.ellipse(0, y, a, b, 0, Math.PI, 2 * Math.PI); g.closePath(); };
export const HATS = {
  // c = { main, stripe, band }; turn 0 front .. 1 side (facing screen-left); k34 = 3/4 crouch look
  engineer: { base: (t, k) => lerp(lerp(-0.355, -0.415, t), -0.455, k), draw(g, t, c, k) { engineerCap(g, mixA(mixA(CAP_FRONT, CAP_SIDE, t), CAP_34, k), c, lerp(1, 0.72, t), (1 - t) * (1 - k)); } },
  cap: { base: () => -0.27, draw(g, t, c) {                 // ball cap: dome + visor toward the face
    inked(g, dome(g, -0.27, 0.515, 0.33), c.main, 0.03);
    g.save(); dome(g, -0.27, 0.515, 0.33)(); g.clip(); g.strokeStyle = mixHex(c.main, '#1a1830', 0.3); g.lineWidth = 0.012; for (const x of [-0.25, 0.25]) { ell(g, x * (1 - t) - 0.2 * t, -0.27, 0.16, 0.34); g.stroke(); } g.restore();
    const vx = lerp(0, -0.43, t); inked(g, () => ell(g, vx, -0.25, lerp(0.36, 0.3, t), 0.07), mixHex(c.main, '#1a1830', 0.3), 0.03);
    ell(g, 0, -0.6, 0.035, 0.025); g.fillStyle = c.stripe; g.fill();
  } },
  beanie: { base: () => -0.2, draw(g, t, c) {
    inked(g, () => ell(g, 0.02, -0.68, 0.1, 0.1), c.stripe, 0.03);
    inked(g, dome(g, -0.2, 0.53, 0.46), c.main, 0.03);
    inked(g, () => rrect(g, -0.56, -0.33, 1.12, 0.18, 0.08), c.band, 0.03);
    g.strokeStyle = mixHex(c.band, '#1a1830', 0.3); g.lineWidth = 0.012; g.beginPath(); for (let x = -0.48; x < 0.5; x += 0.12) { g.moveTo(x, -0.3); g.lineTo(x, -0.18); } g.stroke();
  } },
  tophat: { base: () => -0.33, draw(g, t, c) {
    inked(g, () => rrect(g, -0.36, -1.02, 0.72, 0.72, [0.05, 0.05, 0, 0]), c.main, 0.03);
    g.fillStyle = c.band; g.fillRect(-0.36, -0.52, 0.72, 0.14);
    g.fillStyle = mixHex(c.main, '#ffffff', 0.18); g.fillRect(-0.33, -0.99, 0.07, 0.46);     // painted highlight on the lit edge
    inked(g, () => ell(g, 0, -0.34, 0.64, 0.085), c.main, 0.03);
  } },
  guard: { base: () => -0.28, draw(g, t, c) {               // peaked uniform cap
    inked(g, () => rpoly(g, [[-0.44, -0.3], [-0.56, -0.6], [0.56, -0.6], [0.44, -0.3]], [0.03, 0.12, 0.12, 0.03]), c.main, 0.03);
    g.fillStyle = c.band; g.fillRect(-0.45, -0.4, 0.9, 0.11);
    const bx = lerp(0, -0.36, t); ell(g, bx, -0.47, 0.055 * (1 - 0.5 * t), 0.06); g.fillStyle = c.stripe; g.fill();
    inked(g, () => ell(g, lerp(0, -0.4, t), -0.27, lerp(0.38, 0.3, t), 0.065), '#2a2536', 0.03);
  } },
  bowler: { c: { main: '#33303d', band: '#1f1c28' }, base: () => -0.3, draw(g, t, c) {
    inked(g, dome(g, -0.3, 0.47, 0.42), c.main, 0.03);
    g.save(); dome(g, -0.3, 0.47, 0.42)(); g.clip(); g.fillStyle = c.band; g.fillRect(-0.5, -0.4, 1, 0.1);
    g.strokeStyle = mixHex(c.main, '#ffffff', 0.4); g.lineWidth = 0.03; g.lineCap = 'round'; ell(g, 0, -0.3, 0.36, 0.33, 0, Math.PI * 1.15, Math.PI * 1.4); g.stroke(); g.restore();
    inked(g, () => ell(g, 0, -0.3, 0.66, 0.07), c.main, 0.03);
  } },
  toque: { c: { main: '#fbf6f5', band: '#fbf6f5', stripe: '#d3cbdb' }, base: () => -0.3, draw(g, t, c) {   // chef's hat
    inked(g, () => { g.beginPath(); for (const [x, y, r] of [[-0.27, -0.84, 0.2], [0, -0.91, 0.23], [0.27, -0.84, 0.2]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 2 * Math.PI); } }, c.main, 0.03);
    inked(g, () => rrect(g, -0.41, -0.8, 0.82, 0.52, 0.03), c.band, 0.03);
    g.strokeStyle = c.stripe; g.lineWidth = 0.014; g.beginPath(); for (let x = -0.3; x < 0.31; x += 0.1) { g.moveTo(x, -0.76); g.lineTo(x, -0.33); } g.stroke();
  } },
  bicorne: { c: { main: '#27348a', band: '#e9c53f', stripe: '#d8392f' }, base: () => -0.28, draw(g, t, c) {   // captain; narrower from the side
    g.save(); g.scale(lerp(1, 0.62, t), 1);
    const sh = () => { g.beginPath(); g.moveTo(-0.78, -0.28); g.bezierCurveTo(-0.6, -0.62, -0.25, -0.92, 0, -0.92); g.bezierCurveTo(0.25, -0.92, 0.6, -0.62, 0.78, -0.28); g.quadraticCurveTo(0, -0.4, -0.78, -0.28); g.closePath(); };
    inked(g, sh, c.main, 0.03); g.save(); sh(); g.clip(); g.strokeStyle = c.band; g.lineWidth = 0.07; g.stroke(); g.restore();
    ell(g, 0, -0.6, 0.1, 0.1); g.fillStyle = INK; g.fill(); ell(g, 0, -0.6, 0.08, 0.08); g.fillStyle = c.stripe; g.fill(); ell(g, 0, -0.6, 0.037, 0.037); g.fillStyle = WHITE; g.fill();
    g.restore();
  } },
  hardhat: { c: { main: '#f2b632', band: '#d99a1c' }, base: () => -0.27, draw(g, t, c) {
    inked(g, () => ell(g, lerp(0, -0.14, t), -0.27, 0.62, 0.06), c.band, 0.03);
    inked(g, dome(g, -0.27, 0.5, 0.4), c.main, 0.03);
    inked(g, () => rrect(g, -0.06, -0.72, 0.12, 0.44, 0.05), mixHex(c.main, '#ffffff', 0.3), 0.022);
  } },
};
const HAT_C = { main: '#3f5d94', stripe: '#e5f3ff', band: '#2e2a3d' };
const drawHat = (g, look, turn, k34) => { const h = HATS[look.hat.type]; h.draw(g, turn, { ...HAT_C, ...h.c, ...look.hat }, k34); };

// ---------- marks: one drawn mark for a strong emotion, in head units round the head centre; n = frames since the key ----------
// sweat = worry (light blue drop, ink outline, 12 % of the head), blush = pleasure,
// steam = anger (inked white puffs rising at the temples), breath = effort / cold (arcs leaving the mouth)
export const MARKS = ['sweat', 'blush', 'steam', 'breath'];
function drawMark(g, mark, n, fc) {
  if (mark === 'sweat') { g.save(); g.translate(0.4, -0.27 + 0.07 * (n % 14) / 14); g.rotate(0.3);
    inked(g, () => { g.beginPath(); g.moveTo(0, -0.11); g.bezierCurveTo(0.03, -0.05, 0.06, -0.01, 0.06, 0.035); g.arc(0, 0.035, 0.06, 0, Math.PI); g.bezierCurveTo(-0.06, -0.01, -0.03, -0.05, 0, -0.11); }, '#a6d4f5', 0.02);
    ell(g, -0.022, 0.04, 0.014, 0.022); g.fillStyle = WHITE; g.fill(); g.restore(); }
  if (mark === 'steam') for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const u = (n / 18 + i / 3 + (sd > 0 ? 0.17 : 0)) % 1, x = sd * (0.5 + 0.14 * u + 0.05 * (i % 2)), y = -0.3 - 0.5 * u, r = (0.07 + 0.09 * u) * Math.min(1, (1 - u) * 5);         // grows while it rises, shrinks away at the top
    inked(g, () => { g.beginPath(); for (const [dx, dy, k] of [[-0.8, 0.15, 0.8], [0, -0.3, 1], [0.8, 0.2, 0.75]]) { g.moveTo(x + (dx + k) * r, y + dy * r); g.arc(x + dx * r, y + dy * r, k * r, 0, 2 * Math.PI); } }, '#fdfbf7', 0.02); }
  if (mark === 'breath') for (let i = 0; i < 3; i++) { const u = (n / 12 + i / 3) % 1;
    g.globalAlpha = 1 - u; g.beginPath(); g.arc(fc[4] - 0.1 - 0.32 * u, fc[5] + 0.03, 0.05 + 0.09 * u, Math.PI * 0.68, Math.PI * 1.32);
    g.lineWidth = 0.026 * (1 - 0.5 * u); g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.globalAlpha = 1; }
}
// Hair is ONE flat colour with a thin dark edge and lives on the BACK half of the disc: it never reaches an eye, a lid or a brow at any turn
// (a patch from the cap down the back of the head, 12-20 % of the disc; the old side patch was 45 % and read as an eye patch).
function drawHair(g, hair, turn, back) {                   // inside the head clip. styles: patch (back of the head) | tufts (bald, side tufts) | top (mop) | long (+ a mane behind the head)
  const col = hair.color, edge = mixHex(col, INK, 0.6), st = hair.style;
  const out = () => { g.fillStyle = col; g.fill(); g.lineWidth = 0.014; g.strokeStyle = edge; g.lineJoin = 'round'; g.stroke(); };
  if (back) { g.beginPath(); if (st === 'tufts') g.rect(-0.6, -0.1, 1.2, 0.34); else { g.rect(-0.6, -0.6, 1.2, 0.8); for (let x = -0.4; x < 0.5; x += 0.2) { g.moveTo(x + 0.1, 0.2); g.arc(x, 0.2, 0.1, 0, Math.PI); } } out(); return; }
  if (st === 'tufts') { for (const [x, a] of [[-0.5 - 0.3 * turn, 0.13], [0.5 - 0.1 * turn, 0.13 + 0.07 * turn]]) { ell(g, x, 0.02, a, 0.2); out(); } return; }   // the far tuft leaves round the face side, the near one grows a little: it stays 0.1 D behind the eye
  if (st === 'top' || st === 'long') { g.beginPath(); g.ellipse(0.1 * turn, -0.44, 0.52, 0.22, 0, 0, 2 * Math.PI); for (const x of [-0.3, -0.05, 0.2]) { g.moveTo(x + 0.14 + 0.1 * turn, -0.28); g.arc(x + 0.1 * turn, -0.28, 0.14, 0, 2 * Math.PI); } g.fillStyle = col; g.fill(); return; }
  poly(g, HAIR_FRONT.map((p, i) => mixA(p, HAIR_SIDE[i], turn))); out();                    // 'patch': scalloped lower edge, the same outline morphed from the front to the side shape
  const lx = -0.4 - turn * 0.3; rpoly(g, [[-0.7, -0.6], [lx + 0.09, -0.6], [lx + 0.06, -0.3], [lx - 0.03, -0.05], [lx - 0.1, 0.1], [-0.7, 0.1]], 0.04); out();   // the far sideburn: gone by turn 0.4
}

// ---------- head ----------
// HAND-DRAWN HEAD OUTLINE (measured as a circle fitted to the skin|ink edge of the lower 2/3 of the outline):
// the radial deviation is 1.8-2.2 % of the radius RMS (6-7.5 % peak to peak), about 4 broad bumps per turn, and FIXED per character (the same head on consecutive frames
// correlates 0.88-1.00, two different heads ~0). So each figure gets its own fixed outline: harmonics 2..6 with seeded phases, scaled to 2.4 % RMS over the turn (on the lower arc of 4 rendered heads: 1.3-2.2 %; a plain disc: 0.3 % = noise).
const WOB_K = [2, 3, 4, 5, 6], WOB_W = [0.45, 1, 1, 0.6, 0.35], WOB_RMS = 0.024;   // 2.4 % over the full turn measures 1.3-2.2 % on the lower arc of the rendered heads
function wobbleOf(seed) {                                   // seed: a string or number -> { k, a, p } (a = relative amplitudes, RMS = WOB_RMS)
  let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const a = WOB_W.map((w) => w * (0.75 + 0.5 * rnd())), n = Math.sqrt(a.reduce((t, x) => t + x * x / 2, 0)) / WOB_RMS; return { k: WOB_K, a: a.map((x) => x / n), p: WOB_K.map(() => rnd() * 2 * Math.PI) };
}
// a closed head outline round (cx, cy) of radius r with the figure's wobble (none = a circle); opens a path like ell()
function headPath(g, cx, cy, r, w) { if (!w) { ell(g, cx, cy, r, r); return; } g.beginPath();
  for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI; let f = 1; for (let j = 0; j < w.k.length; j++) f += w.a[j] * Math.cos(w.k[j] * t + w.p[j]); const x = cx + r * f * Math.cos(t), y = cy + r * f * Math.sin(t); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.closePath(); }
const HAIR_FRONT = [[0.08, -0.6], [0.08, -0.21], [0.15, -0.185], [0.19, -0.225], [0.27, -0.165], [0.33, -0.2], [0.44, -0.175], [0.475, -0.03], [0.53, 0.1], [0.59, 0.165], [0.65, 0.19], [0.71, 0.18], [0.78, 0.195], [0.86, 0.178], [0.94, 0.185], [1.04, 0.14], [1.04, -0.6]];
const HAIR_SIDE = [[0.24, -0.6], [0.24, -0.3], [0.22, -0.2], [0.21, -0.1], [0.2, 0.0], [0.215, 0.08], [0.25, 0.13], [0.29, 0.115], [0.33, 0.15], [0.37, 0.125], [0.41, 0.155], [0.45, 0.13], [0.49, 0.15], [0.53, 0.125], [0.57, 0.14], [0.6, 0.12], [0.6, -0.6]];   // side: behind the ear line (x 0.2), the near eye's lid ends at 0.09
function drawHead(g, S, look, X = {}) {                    // X = { back, mark, n, fill: { color, level }, flush: { color, level }, noHat, ms, frame }
  const { turn, tilt, k34 = 0 } = S, hat = !X.noHat && look.hat && HATS[look.hat.type], fh = look.facialHair, back = X.back;
  const fl = X.flush?.level > 0 ? X.flush : null, skin = fl ? mixHex(look.skin ?? WHITE, fl.color, fl.level) : look.skin ?? WHITE, LB = X.light ? mulHex(look.skin ?? WHITE, X.light.band) : LAV, rim = fl ? mixHex(LB, mixHex(fl.color, INK, 0.35), fl.level) : LB;   // flush: the whole head goes that colour (anger), rim band a darker shade of it; X.light: the band is the skin x the set's shade ratio
  // face marks: front (0) -> side (1); `look` slides them on the disc
  const fc = mixA([-0.125, -0.02, 0.125, -0.02, 0, 0.21], [-0.224, 0.031, -0.012, 0.05, -0.138, 0.236], turn);
  for (const i of [0, 2, 4]) { fc[i] += S.look[0]; fc[i + 1] += S.look[1]; }
  g.save(); g.rotate(tilt);
  if (look.hair?.style === 'long') inked(g, () => rrect(g, -0.57 + 0.22 * turn, -0.5, 1.14 - 0.1 * turn, 1.12, 0.42), look.hair.color, 0.03);   // mane behind the head
  g.save();
  if (hat) { g.beginPath(); g.rect(-2, hat.base(turn, k34), 4, 3); g.clip(); }           // the head is hidden above the hat's base line
  // thick-thin contour: outer disc ~10 % larger, shifted to screen-right/bottom (concentric in the 3/4 crouch)
  // facing 'right' mirrors the drawing: the offset is mirrored back, so the thick side stays on SCREEN-right whichever way he faces
  const k = 1 - k34, T = g.getTransform(), mir = T.a * T.d - T.b * T.c < 0 ? -1 : 1; g.rotate(-tilt);
  { // v5b CONTOUR (thin side 2.3-3 % D, median 4-5.5 %, heavy 6-9 % D, the heavy part on the side
    // AWAY from the key light - mostly the lower half, the jaw - and swelling smoothly): thin 2.4 % everywhere, a cos^2 swell up to 7.5 % centred away
    // from the key, pulled toward the back of the head as it turns. Was a fixed disc offset (2.3 % / 8.7 %, heavy always lower right).
    let hx = X.light ? -X.light.x : 0.35 * mir, hy = X.light ? -X.light.y : 0.94; hx += 0.8 * turn - 8 * S.look[0]; hy -= 4 * S.look[1];   // away from the key, toward the back of the head as it turns, opposite the face's look
    const hn = Math.hypot(hx, hy) || 1, th = Math.atan2(hy / hn, hx / hn) + 1.5 * tilt, w = look.wobble;   // + the head's roll (speak pops, bobs): the heavy part travels with every head move
    g.beginPath(); for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI; let f = 1; if (w) for (let j = 0; j < w.k.length; j++) f += w.a[j] * Math.cos(w.k[j] * t + w.p[j]);
      const c = Math.max(0, Math.cos(t - th)), rr = 0.5 * f + 0.019 + 0.056 * c * c * c * k + 0.018 * (1 - k), x = rr * Math.cos(t), y = rr * Math.sin(t); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fillStyle = INK; g.fill(); }
  g.rotate(tilt);
  headPath(g, 0, 0, 0.5, look.wobble); g.fillStyle = rim; g.fill();
  g.save(); g.clip();
  const LX = X.light && turnTo(X.light, -tilt), lm = lerp(0.054, 0.07, turn) * (1 - k34);   // the band lies on the side AWAY from the key light (LX = toward the light, head frame)
  // v4 HEAD LIGHT (luma relative to the lit skin): the inner ~60 % of the disc is flat (97-100 %);
  // the shade is a CRESCENT on the side away from the key: 97 % at 0.4 r, 92-95 % at 0.6 r, 85-91 % at the edge (terminator about 0.5 r past the centre, ramp ~0.3 r wide);
  // its hue takes the ambient (pink-warm at night / indoors, lavender under a blue sky); chin / neck 90-94 %; no rim or bounce light; eyes and mouth stay flat ink on top.
  const ux = LX ? LX[0] : lerp(-0.37, -0.6, turn), uy = LX ? LX[1] : -0.93, un = Math.hypot(ux, uy) || 1, kx = ux / un * (1 - k34), ky = uy / un * (1 - k34);   // unit vector toward the key (head frame); no light: the old fixed key (upper left)
  // v6 (Rick-faithful): the volume is mostly a HUE shift. Lit side = skin x the key light's colour (warm cream under lamps, near-white by day, cool
  // under the moon); shade = skin x the scene's ambient (hemi.sky, recovered from lit.js's band) at 84 % of the lit luma; no rim, bounce or highlight.
  const luma = (c) => { const [r, gg, b] = rgbOf(c); return 0.2126 * r + 0.7152 * gg + 0.0722 * b; };
  const sky = X.light ? (() => { const base = [0.917, 0.89, 0.927].map((v) => v * 0.97), r = X.light.band.map((v, i) => clamp(1 + (v / base[i] - 1) / 0.05, 0.2, 2)), m = Math.max(...r); return r.map((v) => v / m); })() : [0.917, 0.89, 0.927];
  const key = X.light?.key ?? [1, 1, 1], lit0 = mulHex(skin, key.map((v) => lerp(1, v, 0.45)));
  const litC = mulHex(lit0, [1, 1, 1].map(() => Math.min(1.08, luma(skin) / Math.max(luma(lit0), 1))));   // keep the lit side as bright as the skin, only its hue moves
  const lamp = clamp(X.light?.lamp ?? 0), sh0 = mulHex(skin, sky.map((v) => lerp(1, v, lerp(0.2, 0.1, lamp)))), sh = mulHex(sh0, [1, 1, 1].map(() => lerp(0.88, 0.91, lamp) * luma(litC) / Math.max(luma(sh0), 1)));   // v6b: 88 % by day, 91 % and half the hue under lamps
  const shade = fl ? mixHex(sh, mixHex(fl.color, INK, 0.35), fl.level) : sh;
  headPath(g, 0, 0, 0.5, look.wobble); g.fillStyle = litC; g.fill();
  { const cx = kx * 0.24, cy = ky * 0.24, gr = g.createRadialGradient(cx, cy, 0, cx, cy, 0.74), sa = (a) => mixHex(litC, shade, a);   // distance from a centre pushed toward the light
    gr.addColorStop(0, litC); gr.addColorStop(0.45, litC); gr.addColorStop(0.6, sa(0.22)); gr.addColorStop(0.78, sa(0.6)); gr.addColorStop(0.93, sa(0.95)); gr.addColorStop(1, shade); g.fillStyle = gr; g.fillRect(-0.6, -0.6, 1.2, 1.2); }
  { const oc = (y0, y1, a) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, shade.replace('rgb', 'rgba').replace(')', `,${a})`)); gr.addColorStop(1, shade.replace('rgb', 'rgba').replace(')', ',0)')); g.fillStyle = gr; g.fillRect(-0.6, Math.min(y0, y1), 1.2, Math.abs(y1 - y0)); };
    if (hat) oc(hat.base(turn, k34), hat.base(turn, k34) + 0.12, 0.25); }               // v6: very faint, under the hat brim only                 // under the hat brim
  if (X.fill?.level > 0) {                                                                 // anger fill rising from the chin, wavy top edge
    const y0 = lerp(0.52, hat ? hat.base(turn, k34) - 0.03 : -0.52, X.fill.level),   // level 1 = the top of the VISIBLE head: under a hat the 7 frames end at the brim
       wv = X.fill.level < 1 ? 0.022 : 0; g.beginPath(); g.moveTo(-0.6, 0.6);
    for (let x = -0.6; x <= 0.61; x += 0.05) g.lineTo(x, y0 + wv * Math.sin(x * 15 + (X.frame ?? 0) * 0.9)); g.lineTo(0.6, 0.6); g.closePath(); g.fillStyle = X.fill.color; g.fill(); if (wv) { g.lineWidth = 0.022; g.strokeStyle = mixHex(X.fill.color, '#ffffff', 0.35); g.stroke(); }
  }
  if (S.expr[3] === 'hatch' && !back) {                                                    // rage: dark hatched crown
    const gr = g.createLinearGradient(0, -0.5, 0, 0.02); gr.addColorStop(0, 'rgba(20,11,16,0.6)'); gr.addColorStop(1, 'rgba(20,11,16,0)'); g.fillStyle = gr; g.fillRect(-0.6, -0.6, 1.2, 0.62);
    g.save(); g.beginPath(); g.rect(-0.6, -0.6, 1.2, 0.5); g.clip(); g.strokeStyle = 'rgba(20,11,16,0.45)'; g.lineWidth = 0.012; g.beginPath(); for (let x = -1; x < 0.7; x += 0.05) { g.moveTo(x, -0.6); g.lineTo(x + 0.5, -0.1); } g.stroke(); g.restore();
  }
  if (!back && fh?.type === 'beard') { const mx = fc[4], my = fc[5], bx = lerp(0.62, 0.3, turn);                // side view: the beard ends behind the ear line (it meets the hair patch there) and follows the jaw down to the chin: nape and back of the head stay skin
    rpoly(g, [[-0.62, -0.02], [mx - 0.22, 0.07], [mx - 0.14, my - 0.1], [mx + 0.14, my - 0.1], [mx + 0.22, 0.07], [bx, -0.02], [lerp(0.62, -0.05, turn), 0.7], [-0.62, 0.7]], 0.05); g.fillStyle = fh.color; g.fill();
    ell(g, mx, my + 0.012, 0.1, 0.066); g.fillStyle = skin; g.fill(); }
  if (!back && fh?.type === 'stubble') { g.save(); g.beginPath(); g.rect(-0.6, 0.06, 1.2, 0.6); g.clip(); ell(g, fc[4] * 0.5, 0.2, 0.42, 0.36); g.fillStyle = 'rgba(20,11,16,0.13)'; g.fill();
    g.fillStyle = 'rgba(20,11,16,0.6)'; for (let i = 0; i < 46; i++) { const a = hash(i * 3.7) * 2 * Math.PI, r = Math.sqrt(hash(i * 9.1 + 2)); ell(g, fc[4] * 0.5 + 0.4 * r * Math.cos(a), 0.2 + 0.34 * r * Math.sin(a), 0.008, 0.008); g.fill(); } g.restore(); }
  if (!back && X.mark === 'blush') { g.fillStyle = '#f6c9d0'; for (const i of [0, 2]) { ell(g, fc[i] + (i ? 0.07 : -0.07) * (1 - turn), fc[5] - 0.04, 0.085, 0.052); g.fill(); } }
  if (look.hair && !back) { const T0 = g.getTransform(), sc = Math.hypot(T0.a, T0.b); g.save(); g.translate(0, 0.03); g.filter = `blur(${Math.max(1, 0.03 * sc).toFixed(1)}px)`; g.globalAlpha = 0.25;   // v4: soft occlusion under the hair
    drawHair(g, { ...look.hair, color: shade }, turn, back); g.restore(); }
  if (look.hair) drawHair(g, look.hair, turn, back);
  g.restore(); g.restore();
  if (!back) {
    if (look.eyes === 'glasses') { g.fillStyle = 'rgba(190,225,255,0.45)'; for (const i of [0, 2]) { ell(g, fc[i], fc[i + 1], 0.105, 0.105); g.fill(); } }
    drawFace(g, S.expr, fc, turn, look.eyes, X.ms, fh?.type === 'moustache' ? 0.05 : 0);
    if (look.eyes === 'glasses') { g.lineWidth = 0.026; g.strokeStyle = INK; for (const i of [0, 2]) { ell(g, fc[i], fc[i + 1], 0.105, 0.105); g.stroke(); } }
    if (fh?.type === 'moustache') { g.save(); g.translate(fc[4], fc[5] - 0.07);                // brush with two lobes, over the upper lip
      inked(g, () => { g.beginPath(); g.moveTo(0, -0.035); for (const d of [1, -1]) { g.bezierCurveTo(d * 0.07, -0.075, d * 0.17, -0.03, d * 0.19, 0.04); g.bezierCurveTo(d * 0.12, 0.055, d * 0.05, 0.045, 0, 0.02); if (d > 0) g.lineTo(0, -0.035); } }, fh.color, 0.016); g.restore(); }
  }
  if (hat) drawHat(g, look, back ? 0 : turn, k34);
  if (X.mark && X.mark !== 'blush' && !(back && X.mark === 'breath')) drawMark(g, X.mark, X.n ?? 0, fc);
  g.restore();
}

// ---------- props (drawn at the near hand; g is in D units at the hand, +x = away from the body when facing left is -x) ----------
function bowSaw(g) {                                       // drawn in pixels, grip at (427,1170)
  stroke(g, [[447, 1196], [440, 1250]], 6, '#572622'); rrect(g, 426, 1244, 19, 30, 4); g.fillStyle = '#60231c'; g.fill();
  const by = (x) => 1262 + (x - 440) * (64 / 350), top = [[440, by(440) - 5]];
  for (let x = 440; x < 800; x += 9) top.push([Math.min(x + 2, 800), by(x) - 8], [Math.min(x + 9, 800), by(x + 9) - 5]);
  poly(g, [...top, [800, by(800) + 5.5], [440, by(440) + 6.5]]); g.fillStyle = '#d8642a'; g.fill();
  rrect(g, 800, 1319, 20, 15, 3); g.fillStyle = '#d8452a'; g.fill(); rrect(g, 784, 1314, 17, 22, 4); g.fillStyle = '#572622'; g.fill();
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK;
  g.beginPath(); g.moveTo(799, 1246); g.quadraticCurveTo(799, 1290, 792, 1322); g.lineWidth = 9; g.stroke();
  g.beginPath(); g.moveTo(456, 1196); g.lineTo(457, 1172); g.quadraticCurveTo(458, 1152, 478, 1152); g.quadraticCurveTo(530, 1156, 578, 1169); g.lineTo(764, 1206); g.quadraticCurveTo(800, 1213, 799, 1250); g.lineWidth = 15; g.stroke();
  rpoly(g, [[381, 1161], [452, 1147], [456, 1191], [398, 1201]], 5); g.fillStyle = '#c4521c'; g.fill();
}
export const PROPS = {
  saw(g) { g.save(); g.scale(-1 / 316, 1 / 316); g.translate(-427, -1170); bowSaw(g); g.restore(); },
  stick(g, c = '#8a5a34') { stroke(g, [[0.12, 0.25], [-0.5, -1.05]], 0.085, INK); stroke(g, [[0.12, 0.25], [-0.5, -1.05]], 0.04, c); },
  lantern(g, c = '#ffd76a') {                              // glow is allowed as an effect on a light source
    const gr = g.createRadialGradient(0, 0.3, 0, 0, 0.3, 0.55); gr.addColorStop(0, 'rgba(255,225,130,0.55)'); gr.addColorStop(1, 'rgba(255,225,130,0)'); g.fillStyle = gr; g.fillRect(-0.6, -0.3, 1.2, 1.2);
    stroke(g, [[0, 0], [0, 0.16]], 0.03); inked(g, () => rrect(g, -0.1, 0.16, 0.2, 0.28, 0.04), c, 0.025); g.fillStyle = INK; g.fillRect(-0.12, 0.14, 0.24, 0.05); g.fillRect(-0.12, 0.42, 0.24, 0.05);
  },
};

// ---------- poses ----------
// hip = bottom-centre of the torso; lean = torso tilt (rad, + = top toward screen-right); turn 0 front .. 1 side (facing left);
// head = extra head offset; tilt = head roll (rad); look = face slide on the disc; handL/handR relative to their shoulder;
// footL/footR relative to the ground origin; elbow*/knee* = +1 / -1 bend side; k34 = 3/4 crouch styling of head and cap.
const BASE = { hip: [0, -1.3], lean: 0, turn: 0, head: [0, 0], tilt: 0, look: [0, 0], handL: [-0.02, 0.56], handR: [0.02, 0.56], elbowL: 1, elbowR: -1,
  footL: [-0.28, 0], footR: [0.28, 0], kneeL: 1, kneeR: -1, propAngle: 0, k34: 0, headScale: 1 };
const TAU = 2 * Math.PI;
const CROUCH = { turn: 0.55, k34: 1, hip: [0.48, -0.6], lean: -0.82, tilt: -0.2, look: [-0.02, 0.01], footL: [0.62, 0], footR: [0.2, 0], kneeL: 1, kneeR: 1, handL: [-0.62, 0.42], handR: [-0.5, 0.62], elbowL: -1, elbowR: -1 };
export const POSES = {
  stand: {},                                                                               // front, relaxed
  akimbo: { footL: [-0.57, 0], footR: [0.57, 0], handL: [0.07, 0.5], handR: [-0.07, 0.5] },   // hands on hips, wide stance
  idle: { turn: 1, lean: 0.1, footL: [0.07, -0.035], footR: [-0.07, 0], kneeL: 1, kneeR: 1, handL: [0, 0.5], handR: [0, 0.5], elbowL: -1 },   // side view
  crouch: CROUCH,
  saw: (ph) => { const s = Math.sin(ph * TAU); return { ...CROUCH, prop: 'saw', propAngle: 0.05 * s, handR: [-0.5 - 0.13 * s, 0.62 - 0.03 * s], handL: [-0.75 - 0.13 * s, 0.5], hip: [0.48 - 0.03 * s, -0.6], lean: -0.82 - 0.04 * s }; },
  startle: { hip: [0, -1.36], handL: [-0.42, -0.62], handR: [0.42, -0.62], elbowL: -1, elbowR: 1, footL: [-0.4, -0.06], footR: [0.4, -0.06], head: [0, -0.03] },
  cower: { hip: [0, -0.72], footL: [-0.34, 0], footR: [0.34, 0], handL: [-0.1, -0.66], handR: [0.1, -0.66], elbowL: -1, elbowR: 1, head: [0, 0.07] },
  walk: (ph) => { const a = ph * TAU; return { turn: 1, lean: -0.05, hip: [0, -1.27 - 0.03 * Math.abs(Math.cos(a))], footR: [0.34 * Math.cos(a), -0.15 * Math.max(0, Math.sin(a))], footL: [-0.34 * Math.cos(a), -0.15 * Math.max(0, -Math.sin(a))],
    kneeL: 1, kneeR: 1, handL: [0.24 * Math.cos(a), 0.52], handR: [-0.24 * Math.cos(a), 0.52], elbowL: -1, elbowR: -1 }; },
  run: (ph) => { const a = ph * TAU; return { turn: 1, lean: -0.3, hip: [0, -1.2 - 0.07 * Math.abs(Math.cos(a))], footR: [0.52 * Math.cos(a), -0.38 * Math.max(0, Math.sin(a)) - 0.04], footL: [-0.52 * Math.cos(a), -0.38 * Math.max(0, -Math.sin(a)) - 0.04],
    kneeL: 1, kneeR: 1, handL: [0.32 * Math.cos(a) - 0.05, 0.3], handR: [-0.32 * Math.cos(a) - 0.05, 0.3], elbowL: -1, elbowR: -1, look: [-0.02, 0] }; },
  point: { turn: 0.5, handR: [-0.78, -0.1], elbowR: -1, handL: [0.02, 0.6], look: [-0.03, -0.01] },   // near arm straight out toward the facing side
  shrug: { handL: [-0.44, 0.08], handR: [0.44, 0.08], elbowL: -1, elbowR: 1, head: [0, 0.05], tilt: 0.1 },
  lookUp: { turn: 0.4, look: [-0.02, -0.07], head: [0.03, -0.02], tilt: 0.3 },
  sit: { turn: 1, hip: [0.2, -0.66], lean: 0.06, footL: [-0.5, 0], footR: [-0.38, 0], kneeL: 1, kneeR: 1, handL: [-0.3, 0.42], handR: [-0.28, 0.44], elbowL: -1, elbowR: -1 },   // on a seat 0.66 D high (put a box under him)
  handsOnHead: { handL: [-0.1, -0.7], handR: [0.1, -0.7], elbowL: -1, elbowR: 1 },
  wave: (ph) => ({ handR: [0.44 + 0.12 * Math.sin(ph * TAU), -0.62], elbowR: 1, tilt: 0.05 * Math.sin(ph * TAU) }),
  // acting range (side views face the drawing's -x; feet stay on y = 0, every hand within one arm of its shoulder)
  bend: { turn: 1, lean: -0.95, hip: [0.22, -1.12], footL: [0.06, 0], footR: [0.36, 0], kneeL: 1, kneeR: 1, handL: [-0.12, 0.62], handR: [-0.3, 0.6], elbowL: -1, elbowR: -1, look: [-0.03, 0.05] },   // bent over work on a bench at hip height
  leanIn: { turn: 1, lean: -0.32, hip: [0.1, -1.28], footL: [0.12, 0], footR: [0.4, -0.02], kneeL: 1, kneeR: 1, handL: [-0.42, 0.3], handR: [-0.5, 0.32], elbowL: -1, elbowR: -1, look: [-0.02, 0.02] },   // leaning on a counter in front of him, forearms on it
  lean: { turn: 0.35, lean: 0.16, hip: [-0.1, -1.27], footL: [-0.45, 0], footR: [0.1, 0], kneeL: 1, kneeR: -1, handL: [0.24, 0.4], handR: [-0.22, 0.42], elbowL: -1, elbowR: 1, overL: 1, tilt: 0.12 },   // leaning back on a wall, arms folded, weight on one leg
  kneel: { turn: 1, lean: -0.06, hip: [0.14, -0.62], footL: [-0.4, 0], footR: [1.1, 0], kneeL: 1, kneeR: 1, handL: [-0.25, 0.5], handR: [-0.32, 0.45], elbowL: -1, elbowR: -1, look: [-0.02, 0.03] },   // down on the back knee (its shin flat on the ground), front foot planted
  slump: { hip: [0, -1.24], head: [0, 0.12], tilt: 0.22, look: [0, 0.06], footL: [-0.22, 0], footR: [0.24, 0], handL: [-0.14, 0.66], handR: [0.12, 0.67], elbowL: 1, elbowR: -1 },   // defeated: head sunk, arms hanging (key expr 'worry' or 'sleepy' with it)
  reachDown: { ...CROUCH, turn: 1, k34: 0, lean: -0.95, hip: [0.42, -0.72], tilt: -0.15, look: [-0.03, 0.06], handR: [-0.38, 0.58], handL: [0.08, 0.45] },   // crouched, one hand reaching to something on the ground in front
};
export const PERIOD = { walk: 16, run: 10, wave: 8, saw: 12 };     // frames per cycle (default 12; a timeline key's `period` overrides)
// name = a POSES key, a pose object, or a function (phase) => pose object; phase = cycles since the key (+ the key's `phase` offset)
function evalPose(name, fr, period, phase = 0) {
  const p = typeof name === 'string' ? POSES[name] : name;
  if (!p) throw new Error(`unknown pose "${name}" (have: ${Object.keys(POSES).join(', ')})`);
  return { ...BASE, ...(typeof p === 'function' ? p(fr / (period ?? PERIOD[name] ?? 12) + phase) : p) };
}
function blendPose(a, b, k) {
  const o = {};
  for (const key of Object.keys(BASE).concat('prop')) { const x = a[key], y = b[key]; o[key] = Array.isArray(x) ? mixA(x, y, k) : typeof x === 'number' && typeof y === 'number' && !/^(elbow|knee)/.test(key) ? lerp(x, y, k) : (k < 0.5 ? x : y); }
  return o;
}

// ---------- body ----------
const LIMB = 0.066, ARM = 0.7, LEG = 1.24;
// shoulder of hand 'L' | 'R' in figure units (origin = feet, x toward the drawing's right, y down) - the construction drawFigure uses
const shoulderOf = (P, look, which) => { const t = P.turn, c = Math.cos(P.lean), sn = Math.sin(P.lean), x = (which === 'L' ? -1 : 1) * lerp(0.3, 0.0, t) * look.torso + 0.05 * t, y = -0.68; return [P.hip[0] + x * c - y * sn, P.hip[1] + x * sn + y * c]; };
function drawFigure(g, P, look, expr, M = {}) {            // M = { back, mark, n, fill, hatT (frames since the hat left), ms, frame }
  const o = look.outfit, t = P.turn, h = 0.75, w = lerp(0.6, 0.66, t) * look.torso, s = h / 172, back = M.back;          // torso box 0.60 x 0.75 D; s = "pixels" of the drawing
  const c = Math.cos(P.lean), sn = Math.sin(P.lean), T = (x, y) => [P.hip[0] + x * c - y * sn, P.hip[1] + x * sn + y * c];   // torso frame -> figure
  const hipX = 0.12 * (1 - 0.7 * t) * look.torso, shX = lerp(0.3, 0.0, t) * look.torso, shL = T(-shX + 0.05 * t, -0.68), shR = T(shX + 0.05 * t, -0.68);
  const limb = (a, hand, len, side, wd, col) => { const d = Math.hypot(hand[0] - a[0], hand[1] - a[1]), L = Math.max(len, d * 1.01), j = ik(a, hand, L / 2, L / 2, side); stroke(g, [a, j, hand], wd, col); };
  const leg = (hx, foot, side, wd) => { const a = T(hx, 0.1); limb(a, foot, LEG, side, wd); const sg = Math.sign(hx) || 1, dir = lerp(sg, -1, sstep(0.3, 0.7, t)); stroke(g, [foot, [foot[0] + dir * lerp(0.1, 0.2, t), foot[1] + 0.012]], wd); };
  const arm = (sh, hand, side, wd, prop) => {
    const hd = [sh[0] + hand[0], sh[1] + hand[1]]; limb(sh, hd, ARM, side, wd);
    if (prop) { g.save(); g.translate(hd[0], hd[1]); g.rotate(P.propAngle); (typeof prop === 'function' ? prop : PROPS[prop])(g, look.propColor); g.restore(); }
    ell(g, hd[0], hd[1], 0.062, 0.058); g.fillStyle = INK; g.fill(); ell(g, hd[0] - 0.014, hd[1] - 0.014, 0.011, 0.008); g.fillStyle = WHITE; g.fill();
  };
  const headC = T(P.head[0], -1.28 + P.head[1]), up = (hand) => hand[1] < -0.25;            // raised arms are drawn over the head
  const prop = P.prop ?? look.prop;
  // far limbs first (thinner in the side view)
  leg(-hipX, P.footL, P.kneeL, LIMB * lerp(1, 0.8, t)); leg(hipX, P.footR, P.kneeR, LIMB);
  if ((!up(P.handL) || P.behindL) && !P.overL) arm(shL, P.handL, P.elbowL, LIMB * lerp(1, 0.85, t));   // behindL (pose flag): a RAISED far arm stays behind the body and the head (the default draws a raised arm over the head)
  g.save(); g.translate(P.hip[0], P.hip[1]); g.rotate(P.lean);
  const x0 = -w / 2, x1 = w / 2, y0 = -h, y1 = 0, X = (u) => x0 + u * w, Y = (v) => y0 + v * h, tp = 0.3 * t;
  const BT = M.light ? turnTo(M.light, -P.lean) : [-0.35, -0.94], bn = Math.hypot(BT[0], BT[1]) || 1, bdx = -BT[0] / bn * 0.018, bdy = -BT[1] / bn * 0.018;   // v5b: body ink 0.026 D, 0.044 D away from the key
  const inkB = (path, fill) => { for (const [dx, dy] of [[0, 0], [bdx, bdy]]) { g.save(); g.translate(dx, dy); path(); g.lineJoin = 'round'; g.lineWidth = 0.052; g.strokeStyle = INK; g.stroke(); g.restore(); } path(); g.fillStyle = fill; g.fill(); };
  inkB(() => rrect(g, x0 + 0.03 * w, y1 - 0.25 * h, w * 0.94, 0.45 * h, [0, 0, 0.4 * w, 0.4 * w]), o.bottom);   // trousers
  const vest = () => rpoly(g, [[x0 + tp * w, y0 - 0.16 * h], [x1, y0 - 0.16 * h], [x1, y1], [x0, y1]], [0.3 * w * (1 - tp), 0.3 * w * (1 - tp), 0.2 * w, 0.2 * w]);
  inkB(vest, o.top);
  g.save(); vest(); g.clip();
  { const sh = tp * w / (1.16 * h); g.transform(1, 0, -sh, 1, sh * y1, 0); }
  // painted shading inside the fill: flat darker panel on the side away from the face (3/4 views), highlight ramp on the lit edge
  const q = Math.sin(Math.PI * t); if (q > 0.05) { g.fillStyle = o.topShade; g.fillRect(X(1 - 0.34 * q), y0 - 0.2 * h, w, 1.3 * h); }
  const LT = M.light && turnTo(M.light, -P.lean), hs = LT && LT[0] > 0.15 && t < 0.5 ? -1 : 1, hx = hs > 0 ? x0 : x1;   // the highlight ramp goes to the lit edge (front views)
  { const gr = g.createLinearGradient(hx, 0, hx + hs * 0.17 * w, 0); gr.addColorStop(0, o.topLight); gr.addColorStop(1, mixHex(o.topLight, o.top, 1).replace('rgb', 'rgba').replace(')', ',0)')); g.globalAlpha = 0.35 + 0.65 * t; g.fillStyle = gr; g.fillRect(Math.min(hx, hx + hs * 0.17 * w), y0 - 0.2 * h, 0.17 * w, 1.3 * h); g.globalAlpha = 1; }
  if (o.stripes) { g.fillStyle = o.stripes; for (let v = 0.02; v < 1; v += 0.2) g.fillRect(x0, Y(v), w, 0.09 * h); }
  const U = (phi) => { const p = (phi - t * 80) * Math.PI / 180; return [0.5 + 0.5 * Math.sin(p), Math.cos(p), Math.abs(p) < Math.PI / 2]; };   // features on a cylinder turned by t*80 deg
  // a wide piece is an ARC of that cylinder (degrees from the chest centre): [x, width] of the part that faces the viewer. Turning, the far edge goes round
  // the front contour and the piece narrows to a side panel - nothing appears or vanishes in one step at any turn (the apron was gone at turn 1).
  const arc = (p0, p1) => { const f = (p) => X(0.5 + 0.5 * Math.sin(clamp(p - t * 80, -90, 90) * Math.PI / 180)), a = f(p0); return [a, f(p1) - a]; }, band = (p0, p1, y, hh) => { const [x, wd] = arc(p0, p1); g.fillRect(x, y, wd, hh); };
  // costume: a cloth PATTERN (quilt, dots, stripes, checks, plaid) - it slides across as he turns - and a JACKET over the shirt
  if (o.pattern) { const pt = typeof o.pattern === 'string' ? { kind: o.pattern } : o.pattern, k = pt.kind, sc = 0.085 * (pt.scale ?? 1), ox = (-t * 0.3 * w) % (4 * sc), yA = y0 - 0.3 * h, yB = y1 + 0.05;
    if (!PATTERNS.includes(k)) throw new Error(`unknown pattern "${k}" (have: ${PATTERNS.join(', ')})`);
    g.save(); g.fillStyle = g.strokeStyle = pt.color ?? mixHex(o.top, INK, 0.4); const xs = (step, f) => { for (let x = x0 - 4 * sc + ox; x < x1 + sc; x += step) f(x); }, ys = (step, f) => { for (let y = yA; y < yB; y += step) f(y); };
    if (k === 'stripes') xs(1.6 * sc, (x) => g.fillRect(x, yA, 0.6 * sc, yB - yA));                                       // vertical stripes
    if (k === 'checks') { g.globalAlpha = 0.42; xs(2 * sc, (x) => g.fillRect(x, yA, sc, yB - yA)); ys(2 * sc, (y) => g.fillRect(x0 - 0.1, y, w + 0.2, sc)); }   // gingham: the crossings come out darker by themselves
    if (k === 'plaid') { g.globalAlpha = 0.3; xs(4 * sc, (x) => g.fillRect(x, yA, 2 * sc, yB - yA)); ys(4 * sc, (y) => g.fillRect(x0 - 0.1, y, w + 0.2, 2 * sc));
      g.globalAlpha = 0.85; g.fillStyle = pt.line ?? '#e9c53f'; xs(4 * sc, (x) => g.fillRect(x + 2.9 * sc, yA, 0.14 * sc, yB - yA)); ys(4 * sc, (y) => g.fillRect(x0 - 0.1, y + 2.9 * sc, w + 0.2, 0.14 * sc)); }
    if (k === 'dots') { let r = 0; ys(1.1 * sc, (y) => { r++; xs(1.1 * sc, (x) => { ell(g, x + (r % 2) * 0.55 * sc, y, 0.22 * sc, 0.22 * sc); g.fill(); }); }); }
    if (k === 'quilt') { g.globalAlpha = 0.75; g.lineWidth = 0.011; g.beginPath(); for (let d = -2; d < 2; d += 1.2 * sc) { g.moveTo(x0 + d + ox, yA); g.lineTo(x0 + d + ox + (yB - yA), yB); g.moveTo(x1 - d + ox, yA); g.lineTo(x1 - d + ox - (yB - yA), yB); } g.stroke(); }
    g.restore(); }
  if (o.jacket) { const jc = o.jacket, top = y0 - 0.2 * h; g.fillStyle = jc; g.fillRect(x0 - 0.1, top, w + 0.2, 1.3 * h);
    if (q > 0.05) { g.fillStyle = mixHex(mixHex(jc, '#1b2a6a', 0.3), '#000000', 0.22); g.fillRect(X(1 - 0.34 * q), top, w, 1.3 * h); }
    const [a, wd] = arc(-19, 19), xm = a + wd / 2, yv = Y(0.58);
    if (!back && wd > 0.01) { g.fillStyle = o.top; poly(g, [[a, top], [a + wd, top], [xm, yv]]); g.fill();                                    // the shirt in the V of the open jacket
      g.fillStyle = mixHex(jc, '#ffffff', 0.16); const [la, lw] = arc(-34, 34);                                                          // lapels, a little paler than the cloth
      poly(g, [[a, top], [Math.min(la + 0.35 * (a - la), a), Y(0.2)], [xm, yv]]); g.fill(); poly(g, [[a + wd, top], [Math.max(la + lw - 0.35 * (la + lw - a - wd), a + wd), Y(0.2)], [xm, yv]]); g.fill();
      stroke(g, [[a, top], [xm, yv]], 3 * s); stroke(g, [[a + wd, top], [xm, yv]], 3 * s); stroke(g, [[xm, yv], [xm, y1]], 2.5 * s, mixHex(jc, INK, 0.5)); } }
  if (o.bib) { g.fillStyle = o.bib; g.fillRect(x0, Y(0.55), w, h); if (!back) band(-36.9, 36.9, Y(0.2), 0.4 * h);   // overalls
    for (const sd of [-1, 1]) { const [x, wd] = arc(sd * 28.9 - 5.3, sd * 28.9 + 5.3); g.fillStyle = o.bib; g.fillRect(x, y0 - 0.2 * h, wd, 0.5 * h); if (!back) { ell(g, x + wd / 2, Y(0.26), 5 * s * Math.min(1, wd / (0.07 * w)), 5 * s); g.fillStyle = '#e0c24f'; g.fill(); } } }
  if (o.apron) { g.fillStyle = o.apron; g.fillRect(x0, Y(0.5), w, 0.045 * h);                                     // the waist tie goes all the way round: side and back views keep it
    if (!back) { band(-47.7, 47.7, Y(0.14), h); for (const sd of [-1, 1]) band(sd * 20.5 - 3, sd * 20.5 + 3, y0 - 0.2 * h, 0.4 * h); } }
  if (o.pockets && !back) for (const [phi, v0, v1] of [[-45, 0.52, 0.75], [50, 0.2, 0.42]]) { const [u, cc, vis] = U(phi); if (!vis) continue;
    g.lineWidth = 2.5 * s * Math.min(1, cc * 4); g.strokeStyle = o.topShade; g.fillStyle = mixHex(o.top, '#ffffff', 0.12); rrect(g, X(u) - 0.085 * w * cc, Y(v0), 0.17 * w * cc, (v1 - v0) * h, 2 * s); g.fill(); g.stroke(); }
  if (o.suspenders) for (const phi of [-27, 27]) { const [u, cc, vis] = U(phi); if (!vis) continue;
    // the strap on the facing side (-27) thins away round the front contour; the other one becomes THE side strap
    const e = phi > 0 ? sstep(0.5, 1, t) : 0, sw = lerp(Math.max(0.1 * w * cc, 9 * s), 21 * s, e) * (phi > 0 ? 1 : sstep(0, 0.3, cc)), x = lerp(X(u), x0 + 13 * s, e);
    g.fillStyle = o.suspenders; g.fillRect(x - sw / 2, y0 - 0.2 * h, sw, 1.2 * h);
    g.setLineDash([7 * s, 6 * s]); g.lineWidth = 2.2 * s; g.strokeStyle = '#b9ad9c'; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, y0 + 0.2 * h); g.lineTo(x, y1); g.stroke(); g.setLineDash([]);
    for (const v of [0.14, 0.94]) { rrect(g, x - 8 * s * cc - 2 * s, Y(v) - 6 * s, 16 * s * cc + 4 * s, 12 * s, 2 * s); g.fillStyle = INK; g.fill(); rrect(g, x - 5 * s * cc - s, Y(v) - 3.5 * s, 10 * s * cc + 2 * s, 7 * s, 1.5 * s); g.fillStyle = '#e0c24f'; g.fill(); } }
  if (o.tie && !back) { const [u, cc, vis] = U(0); if (vis) { const x = X(u), a = 0.07 * w * cc; poly(g, [[x - a * 0.7, y0 - 0.15 * h], [x + a * 0.7, y0 - 0.15 * h], [x + a * 0.45, Y(0.04)], [x + a, Y(0.5)], [x, Y(0.62)], [x - a, Y(0.5)], [x - a * 0.45, Y(0.04)]]); g.fillStyle = o.tie; g.fill(); g.lineWidth = 2 * s; g.strokeStyle = INK; g.stroke(); } }
  if (o.buttons && !back) { const [u, cc, vis] = U(0); if (vis) for (const v of [0.46, 0.93]) { ell(g, X(u), Y(v), 7.5 * s * cc, 7.5 * s); g.fillStyle = INK; g.fill(); ell(g, X(u), Y(v), 5 * s * cc, 5 * s); g.fillStyle = WHITE; g.fill(); ell(g, X(u), Y(v), 1.5 * s * cc, 1.5 * s); g.fillStyle = INK; g.fill(); } }
  if (o.belt) { g.fillStyle = o.belt; g.fillRect(x0, Y(0.9), w, 0.1 * h); const [u, cc, vis] = U(0); if (vis && !back) { g.fillStyle = '#e0c24f'; g.fillRect(X(u) - 0.05 * w * cc, Y(0.905), 0.1 * w * cc, 0.09 * h); } }
  if (LT) { const c = [0, -0.5 * h], e = 0.5 * Math.hypot(w * LT[0], h * LT[1]) / Math.hypot(...LT), gr = g.createLinearGradient(c[0] + LT[0] * e, c[1] + LT[1] * e, c[0] - LT[0] * e, c[1] - LT[1] * e);   // painted form shade: x 0.8 at the edge away from the light (-15..-25 % V)
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#fff'); gr.addColorStop(1, `rgb(${M.light.body.map((v) => Math.round(255 * v)).join(',')})`); g.globalCompositeOperation = 'multiply'; g.fillStyle = gr; g.fillRect(x0 - 0.1, y0 - 0.3 * h, w + 0.2, 1.4 * h); g.globalCompositeOperation = 'source-over'; }
  g.restore();
  if (o.collar && !back) { const [u, cc] = U(0), bx = X(clamp(u, 0.06, 1)) + tp * w * 0.65, by = y0 - 0.04 * h, cw = 0.12 * Math.max(cc, 0.35);   // a pointed shirt collar at the neck
    for (const sd of [-1, 1]) { if (sd < 0 && cc < 0.3) continue; inked(g, () => poly(g, [[bx + sd * 0.01, by - 0.05], [bx + sd * cw, by - 0.065], [bx + sd * cw * 0.55, by + 0.075]]), o.collar === true ? WHITE : o.collar, 4 * s); } }
  if (o.bowtie && !back) { const [u] = U(0), bx = X(clamp(u, 0.1, 1)) + tp * w * 0.65, by = y0 - 0.02 * h, a = 0.13 * 0.6, b = 0.075 * h;
    inked(g, () => poly(g, [[bx, by], [bx - a, by - b], [bx - a, by + b], [bx, by], [bx + a, by - b], [bx + a, by + b]]), o.bowtie, 4 * s); }
  if (o.scarf && !back) { const [u, cc] = U(0), bw = Math.max(0.17 * w * cc, 0.1 * w), bx = X(clamp(u, 0.06, 1)) + tp * w * 0.65, bh = 0.25 * h * (0.6 + 0.4 * cc);   // knotted, dotted bandana
    const tri = () => poly(g, [[bx - bw, y0 - 0.04 * h], [bx + bw, y0 - 0.04 * h], [bx + bw * 0.15, y0 - 0.04 * h + bh]]);
    inked(g, tri, o.scarf, 4 * s); g.save(); tri(); g.clip(); g.fillStyle = '#fbded7';
    for (let i = 0; i < 26; i++) { ell(g, bx + (hash(i * 3.1) - 0.5) * 1.7 * bw, y0 - 0.04 * h + (0.25 + 0.75 * hash(i * 7.7 + 5)) * bh, 2.3 * s, 2.3 * s); g.fill(); }
    g.restore(); }
  g.restore();
  if (!up(P.handL) && P.overL) arm(shL, P.handL, P.elbowL, LIMB * lerp(1, 0.85, t));   // the far hand holds something in FRONT of the body (carry, two-handed): its arm crosses the torso
  if (!up(P.handR)) arm(shR, P.handR, P.elbowR, LIMB, prop);
  g.save(); g.translate(headC[0], headC[1]); g.scale(P.headScale, P.headScale); drawHead(g, { turn: back ? 0 : t, tilt: P.tilt + P.lean * 0.35, look: P.look, expr, k34: P.k34 }, look, { ...M, noHat: M.hatT != null }); g.restore();
  if (M.hatT != null && look.hat) {                                                       // hat off: ballistic, a full turn in the air, comes to rest on the ground ~22 f later
    const yG = -headC[1] + 0.3, nL = (0.2 + Math.sqrt(0.04 + 0.06 * yG)) / 0.03, n = Math.min(M.hatT, nL);
    g.save(); g.translate(headC[0] + 0.05 * n, headC[1] - 0.2 * n + 0.015 * n * n - 0.5); g.rotate(2 * Math.PI * n / nL); g.translate(0, 0.5); drawHat(g, look, t, 0); g.restore();
  }
  if (up(P.handL) && !P.behindL) arm(shL, P.handL, P.elbowL, LIMB);
  if (up(P.handR)) arm(shR, P.handR, P.elbowR, LIMB, prop);
}

// ---------- public: draw one figure on any 2D context (origin = feet, `px` pixels per head diameter) ----------
const PATTERNS = ['stripes', 'checks', 'plaid', 'dots', 'quilt'];
const DEFAULT_OUTFIT = { pattern: false, jacket: false, collar: false, top: '#27b0a5', bottom: '#614f49', suspenders: false, buttons: false, pockets: false, scarf: false, belt: false, stripes: false, tie: false, bowtie: false, apron: false, bib: false };
function lookOf(opts = {}) {
  const o = { ...DEFAULT_OUTFIT, ...opts.outfit };
  o.topShade ??= mixHex(mixHex(o.top, '#1b2a6a', 0.3), '#000000', 0.22);                   // shade = darker AND pushed toward indigo, never grey
  o.topLight ??= mixHex(o.top, '#ffffff', 0.42);
  const hat = typeof opts.hat === 'string' ? { type: opts.hat } : opts.hat;
  if (hat && !HATS[hat.type]) throw new Error(`unknown hat "${hat.type}" (have: ${Object.keys(HATS).join(', ')})`);
  const hair = typeof opts.hair === 'string' ? { color: opts.hair, style: 'patch' } : opts.hair && { style: 'patch', ...opts.hair };
  const fh = typeof opts.facialHair === 'string' ? { type: opts.facialHair } : opts.facialHair;
  if (fh && !FACIAL_HAIR.includes(fh.type)) throw new Error(`unknown facialHair "${fh.type}" (have: ${FACIAL_HAIR.join(', ')})`);
  if (hair && !HAIR_STYLES.includes(hair.style)) throw new Error(`unknown hair style "${hair.style}" (have: ${HAIR_STYLES.join(', ')})`);
  if (opts.eyes && !EYES.includes(opts.eyes)) throw new Error(`unknown eyes "${opts.eyes}" (have: ${EYES.join(', ')})`);
  const wobble = opts.wobble === false ? null : wobbleOf(opts.wobble ?? [opts.name ?? '', o.top, hair?.color ?? '', opts.torso ?? 1, fh?.type ?? ''].join('|'));   // opts.wobble: a seed of your own, or false = a perfect disc
  return { outfit: o, hat, hair, skin: opts.skin, prop: opts.prop, propColor: opts.propColor, torso: opts.torso ?? 1, scale: opts.scale ?? 1, eyes: opts.eyes, wobble,
    facialHair: fh && { color: hair?.color ?? '#5f3e23', ...fh } };
}
export const FACIAL_HAIR = ['moustache', 'beard', 'stubble'], HAIR_STYLES = ['patch', 'tufts', 'top', 'long'], EYES = ['dot', 'ring', 'lash', 'glasses'];
const exprOf = (e) => { const x = Array.isArray(e) ? e : EXPRESSIONS[e]; if (!x) throw new Error(`unknown expression "${e}" (have: ${Object.keys(EXPRESSIONS).join(', ')})`); return x; };
// state: mark ('sweat' ...), headFill { color, level }, hatOff (frames since the hat left the head), facing 'left' | 'right' | 'back'
export function drawCharacter(g, opts, { pose = 'stand', expr = 'neutral', frame = 0, facing = 'left', x = 0, y = 0, px = 300, mark, headFill, flush, hatOff } = {}) {
  const look = lookOf(opts); if (mark && !MARKS.includes(mark)) throw new Error(`unknown mark "${mark}" (have: ${MARKS.join(', ')})`);
  g.save(); g.translate(x, y); g.scale(px * look.scale * (facing === 'right' ? -1 : 1), px * look.scale);
  drawFigure(g, typeof pose === 'object' && pose.hip ? pose : evalPose(pose, frame), look, exprOf(expr),
    { back: facing === 'back', mark, n: frame, frame, fill: headFill && { color: FILL, ...headFill }, flush: flush && { color: FLUSH, level: 1, ...flush }, hatT: hatOff === true ? 0 : hatOff || null }); g.restore();
}
const FILL = '#a053cb';                                    // the filled head
const FLUSH = '#d9534a';                                   // flush(): angry red
// what a mouth becomes while SOMEBODY ELSE speaks (hush): open mouths close, a grin becomes a smile; lines and gritted teeth stay
const HUSH = { open: 'flat', openS: 'flat', o: 'flat', grin: 'smile', grinW: 'smile' };
const SHAPES = [null, 'small', 'open', 'wide', 'round'];   // a lip-sync track's shape digits (tools/lipsync.py): 0 closed, 1 small, 2 open, 3 wide, 4 round
export function mouthAt({ track, mood = 'plain', max = 4 }, frame) {
  const shape = SHAPES[Math.min(+(track.shape[frame] ?? 0), max)];
  return shape ? `talk-${shape}-${mood}` : MOODS[mood];
}

// ---------- cast: colour families in rival pairs, and ready looks built on them ----------
// The two sides of a rivalry take two opposite families; paint each side's vehicle / sign in `vehicle`. FAMILIES[x].rival names the opposite.
export const FAMILIES = {
  teal: { top: '#27b0a5', bottom: '#614f49', hat: '#3f5d94', accent: '#b6393b', vehicle: '#8a4a2c', rival: 'gold' },     // a hero and their side
  gold: { top: '#d9a92a', bottom: '#33303d', hat: '#33303d', accent: '#f3e9dc', vehicle: '#27348a', rival: 'teal' },     // the rival side
  navy: { top: '#2b4fa3', bottom: '#27305c', hat: '#27348a', accent: '#e9c53f', vehicle: '#27348a', rival: 'rust' },
  rust: { top: '#d8642a', bottom: '#5a3b2a', hat: '#c8392f', accent: '#f2b632', vehicle: '#b6452c', rival: 'navy' },
  plum: { top: '#8e3f9c', bottom: '#3a2f55', hat: '#3a2f55', accent: '#f6c9d0', vehicle: '#6b2f7a', rival: 'lime' },
  lime: { top: '#8cc63f', bottom: '#3d5a2a', hat: '#4e8f2f', accent: '#fff2cf', vehicle: '#5f9e2f', rival: 'plum' },
};
const fam = (n, outfit, rest) => { const F = FAMILIES[n]; return { family: n, outfit: { top: F.top, bottom: F.bottom, ...outfit }, ...rest }; };
export const PRESETS = {                                    // 9 clearly different people: hat + colour family + hair + facial hair + eyes + build
  engineer: fam('teal', { suspenders: '#362f34', buttons: true, pockets: true, scarf: '#b6393b' }, { hat: 'engineer', hair: '#5f3e23' }),
  tycoon: fam('gold', { buttons: true, bowtie: '#33303d' }, { hat: 'bowler', hair: { color: '#4a4350', style: 'tufts' }, facialHair: 'moustache', torso: 1.3 }),
  captain: fam('navy', { buttons: true, belt: '#e9c53f' }, { hat: 'bicorne', eyes: 'ring', facialHair: { type: 'moustache', color: '#7a4a2a' } }),
  cook: fam('rust', { top: '#f3ece6', apron: '#fbf6f5', bottom: '#3b3a5c' }, { hat: 'toque', facialHair: 'stubble', torso: 1.45 }),
  guard: fam('navy', { top: '#55627e', tie: '#c8392f', belt: '#2e2a3d', bottom: '#2e2a3d' }, { hat: { type: 'guard', main: '#34507e' }, eyes: 'glasses' }),
  builder: fam('rust', { bib: '#3f5d94', bottom: '#3f5d94' }, { hat: 'hardhat', hair: '#3a2a22', facialHair: 'beard' }),
  lady: fam('plum', { scarf: '#f6c9d0', buttons: true }, { hair: { color: '#c8642a', style: 'long' }, eyes: 'lash' }),
  kid: fam('lime', { stripes: '#fff2cf' }, { hat: { type: 'cap', main: '#c8392f' }, hair: { color: '#e0b04a', style: 'top' }, scale: 0.6 }),
  inmate: fam('rust', { top: '#f1ead9', stripes: '#3b3a5c', bottom: '#3b3a5c' }, { hair: { color: '#2e2a3d', style: 'top' }, facialHair: 'stubble', torso: 1.23 }),
};

// ---------- speaking: a talking character snaps to a new stance on every caption, never blends (24-36 px = 0.13-0.19 D per snap) ----------
// speak(captions, { from, to, base, amp, seed }) -> timeline keys, one per caption that starts in [from, to]: hard-swapped variants of `base`
// (a static pose name or pose object) with the head and hips shifted `amp` head diameters left / right in turn, a seeded tilt, and a hand lifted on every other one.
export function speak(captions, { from = 0, to = Infinity, base = 'stand', amp = 0.13, seed = 1 } = {}) {
  const b = typeof base === 'string' ? POSES[base] : base; if (!b || typeof b === 'function') throw new Error('speak: base must be a static pose');
  const B = { ...BASE, ...b };
  return captions.filter((c) => c.from >= from && c.from <= to).map((c, i) => { const r = (j) => hash(seed * 17.3 + i * 5.1 + j), d = (i % 2 ? 1 : -1) * amp * (0.4 + 0.2 * r(1));
    return { f: c.from, pose: { ...b, hip: [B.hip[0] + d * 0.6, B.hip[1] + 0.03 * (i % 2)], head: [B.head[0] + d * 0.4, B.head[1] - 0.04 * r(2)], tilt: B.tilt + 0.7 * d + 0.08 * (r(3) - 0.5),
      ...(i % 2 && B.turn < 0.8 ? { handR: [0.4 + 0.1 * r(4), 0.05 - 0.2 * r(5)], elbowR: 1 } : {}) } }; });
}

// ---------- public: world character with a timeline ----------
// createCharacter({ outfit, hat, hair, prop, headSize (m, default 0.55), sun: [x,y,z] toward the light, shadow: '#2c264a' | false, billboard: 'upright' | 'screen' })
// .timeline([{ f, pose, expr, pos:[x,y,z], scale, facing, prop, ease, period, move, pop, visible }, ...])
//    pose/expr/facing/prop/visible: hard single-frame swaps from frame f on (pose blends over `ease` frames if given: gestures take 5-7)
//    pos/scale: interpolated between the keys that carry them (linear; move:'smooth' eases into that key, move:'snap' jumps)
// .object -> add to the scene;  .update(t, frame, camera) -> call every frame (stage does it for modules)
//    A13 keys - mark: 'sweat' | 'blush' | 'steam' | 'breath' | null (hard swap, on the word of the emotion);
//      headFill: { color = '#a053cb', level: 0..1, frames = 7 } | null (the fill rises from / drains to the previous level over `frames`, starting on f);
//      hatOff: true | false (the hat leaves ballistically and lies on the ground ~22 f later; false puts it back);
//      expr: 'rage';  facing: 'back';  { expr, via: 'blink', ease: 6 } = 6 drawn in-betweens through closed eyes instead of a hard swap;
//      roll: radians, interpolated like pos (the card turns about the feet; Math.PI = hanging head-down);  tint: '#abadc0', interpolated like pos (deep shade / night; '#ffffff' = none)
// opts also: torso (width x, 1), facialHair, eyes, scale (child 0.6), tint, lookAt: [x,y,z] (faces that point whatever the camera does: side, front or back view), px (canvas pixels per head, 400),
//      name ('boss': the stage matches plan.lines[].who against it)
// LIP SYNC: the narrator voices a character's line -> that character's mouth moves with the voice, everyone else's stays shut.
//   .say({ from, to, track, mood = 'plain' | 'grin' | 'angry', accents = true, max = 4 })   frames [from, to) = wordFrame(first word) .. wordFrame(word after the line);
//      track = the MOUTH export of <scene>/mouth.js (py kit/tools/lipsync.py <scene>: per-frame mouth shapes from audio/voice.wav + words.json).
//      The mouth hard-swaps between closed (the mood's: flat / smile / frown) and the TALK shapes; on a stressed syllable (track.stress) the head pops and tips for 2 frames.
//      max = the largest shape allowed (1 = a mutter: closed / small only). The eyes and brows stay the timeline's: key the expr for the mood (laugh / angry).
//   .hush(from, to)   open mouths close while somebody else speaks (the stage calls it for everyone but the speaker of each plan.lines entry)
//   .flush(color = '#d9534a', { from, to = Infinity, onset = 6, release = 8, level = 1 })   the HEAD (skin + rim, not the card) ramps to that colour over `onset` frames from `from`,
//      holds to `to`, drains over `release`: anger. Separate from `tint` (the whole card, night) and from headFill (the purple fill RISING from the chin).
//   .says -> [{ from, to }] (the stage lints plan.lines against it)
export function createCharacter(opts = {}) {
  const look = lookOf(opts), Dm = opts.headSize ?? 0.55, PX = (opts.px ?? 400) * S, CW = Math.round(3.84 * PX), CH = Math.round(5.12 * PX), OX = CW / 2, OY = 4.5 * PX;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = 4;
  const Wm = CW / PX * Dm, Hm = CH / PX * Dm, yOff = (OY - CH / 2) / PX * Dm;                // feet sit yOff below the quad centre
  const geo = new THREE.PlaneGeometry(Wm, Hm);
  const card = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  card.renderOrder = 20; card.frustumCulled = false;
  const object = new THREE.Group(); object.add(card);
  // the two ball hands once more, as small quads that can be drawn OVER a 3D prop (carry): children of the card, set on the sight line of the drawn hand, nearer than the prop
  const bc = document.createElement('canvas'); bc.width = bc.height = 96 * S; { const b = bc.getContext('2d'); b.translate(48 * S, 48 * S); b.scale(400 * S, 400 * S); ell(b, 0, 0, 0.062, 0.058); b.fillStyle = INK; b.fill(); ell(b, -0.014, -0.014, 0.011, 0.008); b.fillStyle = WHITE; b.fill(); }
  const btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace; btex.premultiplyAlpha = true;
  const bmat = new THREE.MeshBasicMaterial({ map: btex, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }), bgeo = new THREE.PlaneGeometry(0.24 * Dm, 0.24 * Dm), balls = {};
  for (const w of ['L', 'R']) { const m = balls[w] = new THREE.Mesh(bgeo, bmat); m.renderOrder = 21; m.frustumCulled = false; m.visible = false; m.onBeforeRender = () => bmat.color.copy(card.material.color); card.add(m); }   // same tint as the card (night)
  let shadow = null; const sun = new THREE.Vector3(...(opts.sun ?? [-0.53, 0.62, -0.58])).normalize();
  if (opts.shadow !== false) {                                                            // the same drawing, laid on the ground along the sun, one flat colour, hard edge
    shadow = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, col: { value: new THREE.Color(opts.shadow ?? '#2c264a') }, op: { value: opts.shadowOpacity ?? 0.8 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 col; uniform float op; varying vec2 vUv; void main(){ float a = smoothstep(.35,.65,texture2D(map,vUv).a)*op; if(a < .01) discard; gl_FragColor = vec4(col, a); }' }));
    shadow.material.uniforms.col.value.convertLinearToSRGB();                             // raw sRGB out of a ShaderMaterial: the hex comes out exact
    shadow.matrixAutoUpdate = false; shadow.renderOrder = 10; shadow.frustumCulled = false; object.add(shadow);
  }
  let keys = [{ f: 0, pose: 'stand', expr: 'neutral', pos: [0, 0, 0], scale: 1, facing: 'left' }], sig = '', rideFn = null, lightFn = null; const pins = {}, reach = { short: 0, loose: 0 }, says = [], hushes = [], flushes = [];
  const tint0 = opts.tint ? rgbOf(opts.tint) : null, q = new THREE.Quaternion(), qr = new THREE.Quaternion(), zAx = new THREE.Vector3(0, 0, 1);
  const last = (F, field) => { let r; for (const k of keys) { if (k.f > F) break; if (k[field] !== undefined) r = k; } return r; };
  const tween = (frame, field, dflt) => {
    const ks = keys.filter((k) => k[field] !== undefined); if (!ks.length) return dflt;
    let i = 0; while (i + 1 < ks.length && ks[i + 1].f <= frame) i++;
    const a = ks[i], b = ks[i + 1]; if (!b || frame <= a.f || b.move === 'snap') return a[field];
    let u = (frame - a.f) / (b.f - a.f); if (b.move === 'smooth') u = u * u * (3 - 2 * u);
    return Array.isArray(a[field]) ? mixA(a[field], b[field], u) : lerp(a[field], b[field], u);
  };
  const stateAt = (frame) => {
    const F = Math.floor(frame + 1e-6), pk = last(F, 'pose') ?? keys[0], ek = last(F, 'expr');
    let pose = evalPose(pk.pose ?? 'stand', frame - pk.f, pk.period, pk.phase);
    if (pk.ease && frame < pk.f + pk.ease) { const prev = last(pk.f - 1, 'pose'); if (prev) pose = blendPose(evalPose(prev.pose, frame - prev.f, prev.period, prev.phase), pose, sstep(0, 1, (frame - pk.f + 1) / (pk.ease + 1))); }
    const pop = keys.find((k) => k.pop && (F === k.f || F === k.f + 1)); if (pop) pose.headScale = F === pop.f ? 1.06 : 1.03;   // mild squash/stretch on a beat
    const pr = last(F, 'prop'); if (pr && pose.prop === undefined) pose.prop = pr.prop || undefined;
    let pos = tween(frame, 'pos', [0, 0, 0]); if (rideFn) { const d = rideFn(frame); pos = [pos[0] + d[0], pos[1] + d[1], pos[2] + d[2]]; }
    let expr = exprOf(ek?.expr ?? 'neutral'), ms = 1;
    if (ek?.via === 'blink') { const u = (F - ek.f + 0.5) / (ek.ease ?? 6);                  // old eyes, 3 closed, new eyes; the mouth shrinks, swaps at the middle, grows
      if (u < 1) { const a = exprOf(last(ek.f - 1, 'expr')?.expr ?? 'neutral'), s = u < 0.5 ? a : expr; expr = [u < 0.2 ? a[0] : u < 0.7 ? 'closed' : expr[0], s[1], s[2], s[3]]; ms = 0.45 + 1.1 * Math.abs(u - 0.5); } }
    const sy = says.find((q) => F >= q.from && F < q.to);
    if (sy) {
      expr = [expr[0], mouthAt(sy, F), expr[2], expr[3]]; ms = 1;
      const st = sy.accents ? sy.stress.find((q) => F === q || F === q + 1) : undefined;                                        // a stressed syllable: 2 frames of head pop + tip, alternating sides
      if (st !== undefined) { const sd = sy.stress.indexOf(st) % 2 ? 1 : -1, k = F === st ? 1 : 0.5; pose.headScale *= 1 + 0.05 * k; pose.head = [pose.head[0], pose.head[1] - 0.035 * k]; pose.tilt += 0.06 * sd * k; pose.hip = [pose.hip[0], pose.hip[1] - 0.012 * k]; } }
    else if (HUSH[expr[1]] && hushes.some((q) => F >= q[0] && F < q[1])) expr = [expr[0], HUSH[expr[1]], expr[2], expr[3]];
    let flush; for (const q of flushes) { const k = Math.min(clamp((F - q.from + 1) / q.onset), clamp(1 - (F - q.to) / q.release)) * q.level; if (k > (flush?.level ?? 0)) flush = { color: q.color, level: Math.round(k * 100) / 100 }; }
    const mk = last(F, 'mark'), mark = mk?.mark || undefined, fk = last(F, 'headFill'), hk = last(F, 'hatOff');
    let fill; if (fk) { const a = last(fk.f - 1, 'headFill')?.headFill, b = fk.headFill, level = lerp(a?.level ?? 0, b?.level ?? 0, clamp((F - fk.f + 1) / (b?.frames ?? 7)));
      if (level > 0) fill = { color: b?.color ?? a?.color ?? FILL, level }; }
    const x = { mark, n: mark && mark !== 'blush' ? (F - mk.f) & ~1 : 0, fill, flush, frame: fill && fill.level < 1 ? F & ~1 : 0, hatT: hk?.hatOff ? F - hk.f : null, ms };   // marks and the wave are redrawn on twos
    return { pose, propKey: pr?.f, expr, x, pos, scale: tween(frame, 'scale', 1) * look.scale, roll: tween(frame, 'roll', 0), tint: tween(frame, 'tint', tint0), facing: last(F, 'facing')?.facing ?? 'left', visible: last(F, 'visible')?.visible ?? true };
  };
  const v = new THREE.Vector3(), r = new THREE.Vector3(), yAx = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), qb = new THREE.Quaternion(), rt = new THREE.Vector3(), upv = new THREE.Vector3(), nz = new THREE.Vector3(), c0 = new THREE.Vector3();
  // the plane of the flat figure for this camera: rt / upv / nz = its right, up and normal (toward the camera), c0 = feet -> camera. Returns the metres the camera is in front of the plane.
  // The feet are S.pos + object.position (lit.addCharacter's `sink` lowers the group).
  const basis = (S, camera) => { if (opts.billboard === 'screen') qb.copy(camera.quaternion); else qb.setFromAxisAngle(up, Math.atan2(camera.position.x - S.pos[0], camera.position.z - S.pos[2]));
    rt.set(1, 0, 0).applyQuaternion(qb); upv.set(0, 1, 0).applyQuaternion(qb); nz.set(0, 0, 1).applyQuaternion(qb); const o = object.position;
    c0.set(camera.position.x - S.pos[0] - o.x, camera.position.y - S.pos[1] - o.y, camera.position.z - S.pos[2] - o.z); return c0.dot(nz); };
  // the state at a frame as DRAWN for this camera: the pinned hands (pin()) applied to the pose. A pinned hand is drawn where the camera SEES its world point:
  // the point slid along its sight line onto the plane of the figure (it used to be dropped square onto the plane, which left the hand up to 25 px beside the grip).
  const posed = (frame, camera, R = reach) => { const S = stateAt(frame), k = Dm * S.scale, flip = S.facing === 'right' ? -1 : 1, dc = basis(S, camera), o = object.position; R.short = 0; S.over = {};
    for (const w of ['L', 'R']) { let t = pins[w]?.(frame, camera); if (!t) continue; const info = Array.isArray(t) ? {} : t, wt = info.weight ?? 1; t = info.point ?? t; if (!(wt > 0)) continue;
      v.set(t[0] - S.pos[0] - o.x, t[1] - S.pos[1] - o.y, t[2] - S.pos[2] - o.z); const dg = v.dot(nz), sl = dc > 0.05 && dc - dg > 0.05 ? dc / (dc - dg) : 1; v.multiplyScalar(sl).addScaledVector(c0, 1 - sl);
      const sh = shoulderOf(S.pose, look, w), key = 'hand' + w, d = [v.dot(rt) / k * flip - sh[0], -v.dot(upv) / k - sh[1]], L = Math.hypot(d[0], d[1]), most = ARM * 1.3;
      if (L > most) { R.short = Math.max(R.short, (L - most) * k * wt); d[0] *= most / L; d[1] *= most / L; }         // a cartoon arm stretches by 30 %, no further: the probe flags the rest
      S.pose[key] = mixA(S.pose[key], d, wt);
      if (info.over != null && wt > 0.5) { S.over[w] = info.over; if (w === 'L') S.pose.overL = 1; } }                // over: this hand holds a prop that is in front of the body
    return S; };
  const handAt = (S, which, out) => { const k = Dm * S.scale, sh = shoulderOf(S.pose, look, which), h = S.pose['hand' + which], fx = (sh[0] + h[0]) * k * (S.facing === 'right' ? -1 : 1), fy = -(sh[1] + h[1]) * k, o = object.position;
    return out.set(S.pos[0] + o.x, S.pos[1] + o.y, S.pos[2] + o.z).addScaledVector(rt, fx).addScaledVector(upv, fy); };   // needs basis() of the same frame
  // v6: the key light's colour at the figure (sRGB, max channel 1): the strongest sun / moon, mixed toward the nearby lamps by api.lightLevel (set by lit.js)
  let lights = null; const kv = new THREE.Vector3(), kc = new THREE.Color(), seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const keyColour = (S) => { if (!lights) { let root = object; while (root.parent) root = root.parent; lights = []; root.traverse((o) => { if (o.isDirectionalLight || o.isPointLight || o.isSpotLight) lights.push(o); }); }
    let sun = null, lamp = [0, 0, 0], lw = 0;
    for (const L of lights) { if (!(L.intensity > 0) || !seen(L)) continue;
      if (L.isDirectionalLight) { if (!sun || L.intensity > sun.intensity) sun = L; continue; }
      L.getWorldPosition(kv); const d = Math.max(Math.hypot(kv.x - S.pos[0], kv.y - S.pos[1] - 0.6, kv.z - S.pos[2]), 0.25); let w = L.intensity / d ** (L.decay ?? 2); if (L.distance > 0) w *= clamp(1 - (d / L.distance) ** 4) ** 2;
      kc.copy(L.color).convertLinearToSRGB(); lamp = lamp.map((v, i) => v + [kc.r, kc.g, kc.b][i] * w); lw += w; }
    const sc = sun ? (kc.copy(sun.color).convertLinearToSRGB(), [kc.r, kc.g, kc.b]) : [1, 1, 1], lc = lw > 0 ? lamp.map((v) => v / lw) : sc;
    const c = mixA(sc, lc, clamp(api.lightLevel ?? 0)), m = Math.max(...c, 1e-3); return c.map((v) => v / m); };
  const api = {
    object, stateAt, reach, says, name: opts.name, look,
    say({ from, to, track, mood = 'plain', accents = true, max = 4 } = {}) {
      if (!track?.shape) throw new Error('say: track = the MOUTH export of <scene>/mouth.js (py kit/tools/lipsync.py <scene>)'); if (!(to > from)) throw new Error(`say: from ${from} must be before to ${to}`);
      if (!(mood in MOODS)) throw new Error(`say: unknown mood "${mood}" (have: ${Object.keys(MOODS).join(', ')})`);
      says.push({ from, to, track, mood, accents, max, stress: (track.stress ?? []).filter((f) => f >= from && f < to) }); return this; },
    hush(from, to) { hushes.push([from, to]); return this; },
    flush(color = FLUSH, { from = 0, to = Infinity, onset = 6, release = 8, level = 1 } = {}) { flushes.push({ color, from, to, onset: Math.max(onset, 1), release: Math.max(release, 1), level }); return this; },
    // pin('L' | 'R', (frame, camera) => null | [x, y, z] | { point: [x, y, z], weight: 0..1, over: metres }): that hand is ON the world point as the camera sees it, whatever the pose says -
    // a hand on a lever, on the prop it carries (carry() below does this for you). `over` = the hand ball is drawn once more that many metres in front of the figure's plane, over a 3D prop.
    // reach.short = metres the arm fell short at the last update (render.mjs --probe flags it as HAND-SHORT; handsOn() adds a prop that moves with no hand on it).
    pin(which, fn) { if (which !== 'L' && which !== 'R') throw new Error(`pin: hand "${which}" (have: L, R)`); pins[which] = fn; return this; },
    // world position of a hand as drawn at a frame for this camera (pins included)
    hand(frame, camera, which = 'R') { return handAt(posed(frame, camera, {}), which, new THREE.Vector3()).toArray(); },
    // plane(frame, camera) -> the flat figure as a plane in the world (carry uses it): o = feet, right / up / normal (unit vectors, normal toward the camera), quat, dc = metres from the plane
    // to the camera, k = metres per head diameter, flip = -1 facing right, S = the timeline state (no pins), shoulder(which) -> [x, y] and at(x, y, z = 0) -> world Vector3 of a point given in
    // head units (origin = feet, x toward the drawing's right, y DOWN, like a pose) z metres in front of the plane
    plane(frame, camera) { const S = stateAt(frame), dc = basis(S, camera), k = Dm * S.scale, flip = S.facing === 'right' ? -1 : 1, P = { S, k, flip, dc, o: new THREE.Vector3(S.pos[0], S.pos[1], S.pos[2]).add(object.position), right: rt.clone(), up: upv.clone(), normal: nz.clone(), quat: qb.clone() };
      P.shoulder = (which) => shoulderOf(S.pose, look, which); P.at = (x, y, z = 0) => P.o.clone().addScaledVector(P.right, x * k * flip).addScaledVector(P.up, -y * k).addScaledVector(P.normal, z); return P; },
    // ride((frame) => [dx, dy, dz]): a deterministic offset added to `pos` every frame - stand on a lift, a boat, a cart. The shadow rides along.
    ride(fn) { rideFn = fn; return this; },
    // lightBy((frame, camera, state) => null | { x, y (unit, SCREEN: toward the key light, y up), band: [r, g, b] (head shade band = skin x band), body: [r, g, b] (multiply at the
    //   body's dark edge) }) - lit.addCharacter wires it to the stage's lights; null = the old fixed drawing
    lightBy(fn) { lightFn = fn; return this; },
    // where the figure is at a frame, for staging tools (render.mjs --probe): feet (world), head centre as metres up / sideways (card +x) from the feet, head diameter
    probe(frame) { const S = stateAt(frame), P = S.pose, y = -1.28 + P.head[1], c = Math.cos(P.lean), sn = Math.sin(P.lean), k = Dm * S.scale;
      const o = object.position;                                                           // a scene module may move the whole group (a deck that bobs): the probe follows it
      return { visible: S.visible, feet: [S.pos[0] + o.x, S.pos[1] + o.y, S.pos[2] + o.z], up: -(P.hip[1] + P.head[0] * sn + y * c) * k, side: (P.hip[0] + P.head[0] * c - y * sn) * k * (S.facing === 'right' ? -1 : 1), size: k * P.headScale }; },
    // draw(g, frame, { x, y, px }): the timeline's drawing at a frame on any 2D context (sheets, tests) - origin = feet, px pixels per head
    draw(g2, frame, { x = 0, y = 0, px = 300 } = {}) { const S = stateAt(frame); g2.save(); g2.translate(x, y); g2.scale(px * (S.facing === 'right' ? -1 : 1), px); drawFigure(g2, S.pose, look, S.expr, { ...S.x, back: S.facing === 'back' }); g2.restore(); },
    timeline(k) { keys = k.map((q) => (typeof q.tint === 'string' ? { ...q, tint: rgbOf(q.tint) } : q)).sort((a, b) => a.f - b.f); for (const q of keys) { if (q.pose !== undefined) evalPose(q.pose, 0); if (q.expr !== undefined) exprOf(q.expr);
      if (q.mark && !MARKS.includes(q.mark)) throw new Error(`unknown mark "${q.mark}" (have: ${MARKS.join(', ')})`); if (q.facing && !['left', 'right', 'back'].includes(q.facing)) throw new Error(`unknown facing "${q.facing}"`); } if (keys[0].f > 0) keys.unshift({ f: 0, visible: false }); return this; },
    update(t, frame, camera) {
      const S = posed(frame, camera); object.visible = S.visible; if (!S.visible) return;
      if (opts.lookAt) {                                                                  // face a world point: side view when it is to the side on screen, front / back when it is toward / away from the camera
        v.set(opts.lookAt[0] - S.pos[0], 0, opts.lookAt[2] - S.pos[2]); r.set(1, 0, 0).applyQuaternion(camera.quaternion); const sx = v.dot(r); r.set(S.pos[0] - camera.position.x, 0, S.pos[2] - camera.position.z).normalize(); const sz = v.dot(r);
        const side = Math.abs(sx) > 0.6 * Math.abs(sz); S.facing = side ? (sx > 0 ? 'right' : 'left') : sz > 0 ? 'back' : 'left'; S.pose.turn = side ? 1 : 0;
      }
      if (lightFn) { const l = lightFn(frame, camera, S), fl = S.facing === 'right' ? -1 : 1, r2 = (v) => Math.round(v * 50) / 50;   // into drawing units (mirrored when facing right, y down), quantised: no redraw for a hair's change
        if (l) S.x.light = { x: r2(l.x * fl), y: r2(-l.y), band: l.band.map(r2), body: l.body.map(r2), key: keyColour(S).map(r2), lamp: r2(api.lightLevel ?? 0) }; }
      const sg = JSON.stringify([S.pose, S.expr, S.facing, S.propKey, S.x]);     // propKey: a function prop is invisible to JSON, its key frame is not
      if (sg !== sig) {                                                                   // redraw only when the drawing changes
        sig = sg; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH);
        g.translate(OX, OY); g.scale(PX * (S.facing === 'right' ? -1 : 1), PX); drawFigure(g, S.pose, look, S.expr, { ...S.x, back: S.facing === 'back' }); tex.needsUpdate = true;
      }
      const k = S.scale; card.scale.set(k, k, 1);
      if (S.tint) card.material.color.setRGB(S.tint[0] / 255, S.tint[1] / 255, S.tint[2] / 255, THREE.SRGBColorSpace);
      if (opts.billboard === 'screen') q.copy(camera.quaternion); else q.setFromAxisAngle(up, Math.atan2(camera.position.x - S.pos[0], camera.position.z - S.pos[2]));   // upright, turned to the camera
      if (S.roll) q.multiply(qr.setFromAxisAngle(zAx, S.roll));                             // shortcut: the ground shadow does not roll with the card, hide it (shadow: false) for a rider who turns over
      card.quaternion.copy(q); v.set(0, yOff * k, 0).applyQuaternion(q); card.position.set(S.pos[0] + v.x, S.pos[1] + v.y, S.pos[2] + v.z);
      for (const w of ['L', 'R']) { const b = balls[w], z = S.over[w]; b.visible = z != null; if (!b.visible) continue;             // a hand on a 3D prop: the ball again, on the same sight line, in front of the prop
        const dc = basis(S, camera), u = clamp(z / dc, -0.5, 0.9); handAt(S, w, v).lerp(camera.position, u); card.updateWorldMatrix(true, false);
        b.position.copy(card.worldToLocal(v)); b.scale.set((S.facing === 'right' ? -1 : 1) * (1 - u), 1 - u, 1); }                      // nearer = smaller, so that it covers the drawn hand exactly
      if (shadow) {
        // card perpendicular to the sun's ground direction, every point pushed along -sun down to y = feet: X axis r, Y axis the shear
        r.set(sun.z, 0, -sun.x).normalize(); v.set(1, 0, 0).applyQuaternion(camera.quaternion); if (r.dot(v) < 0) r.negate();
        yAx.set(-sun.x / sun.y, 0, -sun.z / sun.y);
        m.makeBasis(r.clone().multiplyScalar(k), yAx.clone().multiplyScalar(k), up).setPosition(S.pos[0] + yAx.x * yOff * k, S.pos[1] + 0.012, S.pos[2] + yAx.z * yOff * k);
        shadow.matrix.copy(m); shadow.matrixWorldNeedsUpdate = true;
      }
    },
  };
  return api;
}

// ---------- carry: a 3D prop never travels without a hand on it ----------
// carry(ch, object, { grip, grip2, twoHanded, hand: 'R', stops, legs, reach = 5, settle = 3, release = 4, front = 0.06, pad = 0.05 }) -> stage module { update, poseAt(frame, camera), gripAt(frame, camera), weight(frame), holds, hands }
//   grip      object-local point the hand closes on. Default: object.userData.grip (a prop builder names its own handle), else the origin.
//   grip2     the second handle point: the other hand takes it and the prop is held with TWO hands. Default: object.userData.grip2; a prop longer than 1 m with no grip2 gets one 0.22 m from
//             `grip` toward its middle. twoHanded: false = one hand whatever the prop says, true = two hands even on a short prop.
//   stops     where the prop rests: { pos: [x, y, z], quat } in the world, or { held: true | [x, y], angle | quat } = IN the hand - the grip sits on the hand of the figure as its pose has it at
//             that frame (or at [x, y], head units from the shoulder like handR), so the prop travels WITH a figure that walks or gestures. angle (rad) = the prop's local +x measured up from
//             the facing direction, in the figure's plane.
//   legs      leg i takes the prop from stops[i] to stops[i + 1]: { from, to, lift = 0.1 (m, arc), pick, put }. The three explicit actions of a leg:
//             pick  frame the hand is CLOSED on the grip (default from - settle: the hand is there `settle` frames before the prop moves; it starts reaching `reach` frames before pick)
//             from .. to   the prop moves, the hand on it
//             put   frame the hand opens (default to; false = it keeps hold, also the default when the leg ends in a `held` stop); it is back in its pose `release` frames later.
//             A pick after `from` or a put before `to` throws: the prop cannot move by itself. (`grab` = the older name of pick.)
//   front     depth order while a hand is on it: the grip is at least `front` m in FRONT of the flat body (the prop slides along its sight line, so the picture does not change - only what
//             hides what) and the hand ball is drawn over the prop, `pad` m nearer. front < 0 = at least that far BEHIND the body (far-side carry). front: null = leave the depth alone.
// Stand the figure within arm's reach of a WORLD stop's grip (0.5 m from the shoulder): `render.mjs --probe --every=1` flags HAND-SHORT where the arm cannot reach. A held stop is always in reach.
const localBox = (o) => { const b = new THREE.Box3(), inv = new THREE.Matrix4(), mm = new THREE.Matrix4(); o.updateWorldMatrix(true, true); inv.copy(o.matrixWorld).invert();
  o.traverse((c) => { if (!c.geometry) return; if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); b.union(c.geometry.boundingBox.clone().applyMatrix4(mm.multiplyMatrices(inv, c.matrixWorld))); }); return b; };
export function carry(ch, object, { grip = object.userData.grip ?? object.grip ?? [0, 0, 0], grip2 = object.userData.grip2 ?? object.grip2,   // object.grip: the hero props of props.js name their handle there
   twoHanded, hand = 'R', stops, legs, reach = 5, settle = 3, release = 4, front = 0.06, pad = 0.05 } = {}) {
  if (!(stops?.length >= 2) || legs?.length !== stops.length - 1) throw new Error('carry: n stops need n - 1 legs');
  const base = object.scale.clone(), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  if (twoHanded === false) grip2 = null;
  else if (!grip2) { const sz = localBox(object).getSize(V()).multiply(base), ax = sz.x >= sz.y && sz.x >= sz.z ? 0 : sz.y >= sz.z ? 1 : 2;      // a long prop takes two hands
    if (twoHanded || sz.getComponent(ax) > 1) { const c = localBox(object).getCenter(V()).getComponent(ax); grip2 = [...grip]; grip2[ax] += (Math.sign(c - grip[ax]) || 1) * 0.22 / base.getComponent(ax); } }
  // the frames a hand is closed on the prop: one [pick, put] per leg (overlapping ones are one long hold)
  const holds = legs.map((L, i) => { if (!(L.to >= L.from)) throw new Error(`carry: leg ${i} needs from <= to`);
    if (L.pick > L.from) throw new Error(`carry: leg ${i} moves the prop from frame ${L.from}, before its hand closes on it (pick ${L.pick})`);
    if (L.put !== false && L.put < L.to) throw new Error(`carry: leg ${i} lets go at frame ${L.put}, before the prop has arrived (to ${L.to})`);
    return [Math.min(L.pick ?? L.grab ?? L.from - settle, L.from), L.put === false || (L.put == null && stops[i + 1].held) ? Infinity : L.put ?? L.to]; });
  if (stops[0].held) holds.unshift([-Infinity, legs[0].from]);
  const weight = (f) => { let w = 0; for (const [a, b] of holds) w = Math.max(w, f < a ? sm(1 - (a - f) / reach) : f <= b ? 1 : sm(1 - (f - b) / release)); return w; };
  const P1 = { pos: V(), quat: Q() }, P2 = { pos: V(), quat: Q() }, g = V(), qz = Q(), zAx = new THREE.Vector3(0, 0, 1); let cam = null;
  const at = (st, f, camera, out) => {                      // a stop at a frame: a world pose, or in the hand of the figure as it stands at that frame
    if (!st.held) { out.pos.set(...st.pos); out.quat.copy(st.quat); return out; }
    if (!camera) throw new Error('carry: a held stop needs the camera - poseAt(frame, camera)');
    const F = ch.plane(f, camera), h = Array.isArray(st.held) ? st.held : F.S.pose['hand' + hand], sh = F.shoulder(hand);
    if (st.quat) out.quat.copy(st.quat); else out.quat.copy(F.quat).multiply(qz.setFromAxisAngle(zAx, F.flip < 0 ? st.angle ?? 0 : Math.PI - (st.angle ?? 0)));
    out.pos.copy(F.at(sh[0] + h[0], sh[1] + h[1], front ?? 0)).sub(g.set(...grip).multiply(base).applyQuaternion(out.quat)); return out; };
  const poseAt = (f, camera = cam) => { let i = -1; while (i + 1 < legs.length && f >= legs[i + 1].from) i++; if (i < 0) return at(stops[0], f, camera, P1);
    const L = legs[i], k = sm((f - L.from) / Math.max(L.to - L.from, 1e-6)); if (k >= 1) return at(stops[i + 1], f, camera, P1); at(stops[i], f, camera, P1); at(stops[i + 1], f, camera, P2);
    P1.pos.lerp(P2.pos, k); P1.pos.y += (L.lift ?? 0.1) * Math.sin(Math.PI * k); P1.quat.slerp(P2.quat, k); return P1; };
  const gripV = (f, camera, gr = grip) => { const P = poseAt(f, camera); return g.set(...gr).multiply(base).applyQuaternion(P.quat).add(P.pos); };
  const gripAt = (f, camera = cam, gr = grip) => gripV(f, camera, gr).toArray();
  // depth order: while a hand is on it the prop is scaled about the camera (same picture, other depth) until its grip is `front` m in front of / behind the flat body
  const pull = (f, camera) => { const w = weight(f); if (front == null || !(w > 0) || !camera) return { s: 1 };
    const F = ch.plane(f, camera), d = gripV(f, camera).sub(F.o).dot(F.normal), want = front >= 0 ? Math.max(d, front) : Math.min(d, front);
    return { s: F.dc - d > 0.05 ? 1 + w * ((want - F.dc) / (d - F.dc) - 1) : 1, F }; };
  const pinOf = (gr) => (f, camera) => { const w = weight(f); if (!(w > 0)) return null; cam = camera ?? cam; const { s, F } = pull(f, cam), p = gripV(f, cam, gr);
    return { point: p.toArray(), weight: w, over: F && front >= 0 ? F.dc + s * (p.sub(F.o).dot(F.normal) - F.dc) + pad : undefined }; };
  ch.pin(hand, pinOf(grip)); if (grip2) ch.pin(hand === 'R' ? 'L' : 'R', pinOf(grip2));
  return { poseAt, gripAt, weight, holds, hands: grip2 ? 2 : 1,
    update(t, frame, camera) { cam = camera; const { s } = pull(frame, camera), P = poseAt(frame, camera); object.quaternion.copy(P.quat); object.position.copy(P.pos);
      if (s !== 1) object.position.sub(camera.position).multiplyScalar(s).add(camera.position); object.scale.copy(base).multiplyScalar(s); } };
}

// ---------- handsOn: the probe for "a prop moved and nobody held it" ----------
// handsOn(objects, characters, { speed = 0.02 (m per frame), within = 0.12 (m) }) -> stage module { update, loose: [{ frame, name, speed, gap }] }
// On consecutive frames it measures how far each object's grip (userData.grip, else its origin) travelled as seen (across the sight line). Faster than `speed` with no drawn hand of any of the characters within `within`
// metres of the grip (measured across the sight line, i.e. as seen) = a loose prop: it is listed in .loose, warned about once per run (console: PROP-LOOSE ...) and added to
// the nearest character's reach.short, so `render.mjs --probe --every=1` prints HAND-SHORT for those frames and exits 1. Return it LAST among the modules (after the movers and the characters).
export function handsOn(objects, chars, { speed = 0.02, within = 0.12 } = {}) {
  objects = [objects].flat(); chars = [chars].flat();
  const prev = objects.map(() => new THREE.Vector3()), p = new THREE.Vector3(), h = new THREE.Vector3(), u = new THREE.Vector3(), loose = []; let last = null, run = -9;
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  return { loose, update(t, frame, camera) { const F = Math.round(frame); if (F === last) return; for (const c of chars) c.reach.loose = 0;
    objects.forEach((o, i) => { o.updateWorldMatrix(true, false); p.set(...(o.userData.grip ?? o.grip ?? [0, 0, 0])).applyMatrix4(o.matrixWorld); u.copy(p).sub(camera.position).normalize(); h.copy(p).sub(prev[i]); const sp = h.addScaledVector(u, -h.dot(u)).length();   // travel ACROSS the sight line: carry()'s depth slide is not a move
      if (F === last + 1 && sp > speed && shown(o)) { let gap = Infinity, who = null;
        for (const c of chars) { if (!shown(c.object) || !c.stateAt(frame).visible) continue;
          for (const w of ['L', 'R']) { h.set(...c.hand(frame, camera, w)); u.copy(h).sub(camera.position).normalize(); const d = h.copy(p).sub(camera.position).cross(u).length(); if (d < gap) { gap = d; who = c; } } }
        if (gap > within) { loose.push({ frame: F, name: o.name || 'prop ' + i, speed: +sp.toFixed(3), gap: who ? +gap.toFixed(3) : null });
          if (who) { who.reach.loose = Math.max(who.reach.loose, gap); who.reach.short = Math.max(who.reach.short, gap - within + 0.05); }
          if (F !== run + 1) console.warn(`PROP-LOOSE f${F}: "${o.name || 'prop ' + i}" moves ${sp.toFixed(2)} m/frame and the nearest hand is ${who ? gap.toFixed(2) + ' m' : 'nowhere'} away (carry() it, or pin a hand on it)`); run = F; } }
      prev[i].copy(p); }); last = F; } };
}

// ---------- crowd: n bystanders on a jittered grid, each its own small billboard, all looking at one point ----------
// crowd(n, { area: [w, d] metres, center, lookAt: [x,y,z], seed, presets (looks, default all PRESETS), expr, keys: [timeline keys given to everyone, e.g. { f, pose: 'startle', expr: 'shock' }],
//            headSize, sun, shadow, tint, lit, add }) -> { object, members: [character], update }   - add .object to the scene and return it from build() like a character
//   lit: pass ctx.lit -> every member goes through lit.addCharacter(member, add) like a hero: real cast shadow, feet contact, the set's light pickup and shadows across it
//   (add = addCharacter options, e.g. { contact: 0.6 }). Without it the members are the old painted billboards.
export function crowd(n, { area = [6, 3], center = [0, 0, 0], lookAt = [0, 0, 6], seed = 1, presets = Object.values(PRESETS), expr = 'neutral', keys = [], lit = null, add = {}, ...rest } = {}) {
  const object = new THREE.Group(), cols = Math.max(1, Math.round(Math.sqrt(n * area[0] / area[1]))), rows = Math.ceil(n / cols);
  const members = Array.from({ length: n }, (_, i) => { const h = (j) => hash(seed * 31.7 + i * 7.3 + j);
    const pos = [center[0] + ((i % cols + 0.5 + (h(1) - 0.5) * 0.7) / cols - 0.5) * area[0], center[1], center[2] + ((Math.floor(i / cols) + 0.5 + (h(2) - 0.5) * 0.7) / rows - 0.5) * area[1]];
    const c = createCharacter({ ...presets[(i + Math.floor(h(0) * presets.length)) % presets.length], px: 160, ...rest, ...(lit ? { shadow: false } : {}), lookAt }).timeline([{ f: 0, pos, pose: 'idle', expr, scale: 0.92 + 0.16 * h(3) }, ...keys]);
    if (lit) lit.addCharacter(c, add); object.add(c.object); return c; });   // addCharacter puts it in lit.scene: back into the crowd's group
  return { object, members, hush(a, b) { for (const m of members) m.hush(a, b); return this; }, update(t, frame, camera) { for (const m of members) m.update(t, frame, camera); } };
}
