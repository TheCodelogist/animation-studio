// "Practising every day vs cramming the night before" - split-screen versus, drawn flat on the 2D overlay (1080x1920),
// rebuilt from styles/versus/reference/example.html. Same desk in both halves (local coords 1080x960, y down):
// window, wall clock, wall calendar, lamp, mug, notebook, a tray of note cards and a 'done' pile.
// Top: CRAM, one long night, fast flips, then sleepy and stopped. Bottom: SPACED, a few cards a day, calendar turns.
// Every pixel is a pure function of t (seconds); the few random numbers are seeded.
import { S as SC } from 'kit/scale.js';

export const ORANGE = '#d97757';
const GREY = '#5a5a5a', HEAVY = '"Arial Black", "Arial-Black", Arial, sans-serif';
const FLOOR = 820, TRAYX = 370, PILEX = 710, DECK = 44, G = 2600;
const READ = [392, 525], REL = [430, 562], HAND_REL = [450, 570];
const TORSO = 108, UA = 86, FA = 84, TH = 88, SH = 96, HEAD_R = 30;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, s) => a + (b - a) * s;
const lp = (a, b, s) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
const ss = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s); };
const eio = (s) => { s = clamp(s); return s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2; };
const eo = (s) => 1 - (1 - clamp(s)) ** 2;
const trayTop = (n) => 638 - n * 2, pileTop = (n) => 641 - n * 2;
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261212);
const STARS = Array.from({ length: 12 }, () => [118 + rnd() * 164, 258 + rnd() * 150, rnd() * 6.28]);

// ---------------- timing: every beat sits on a spoken word ----------------
export function makeTimeline(WORDS) {
  const norm = (s) => s.toLowerCase().replace(/[^\w']/g, '');
  const w = (word, nth = 0) => { const h = WORDS.filter((x) => norm(x.word) === norm(word))[nth]; if (!h) throw new Error(`timeline: no word "${word}" #${nth}`); return h.start; };
  return { exam: w('exam'), tomorrow: w('tomorrow'), youre: w("you're"), opening: w('opening'), on: w('On'), all: w('all'),
    below: w('below'), same: w('same'), little: w('little'), in1: w('In'), night2: w('night', 1), sleep: w('sleep'), people: w('people'),
    learned: w('learned'), worse: w('worse'), in2: w('In', 1), p80: w('80'), p15: w('15'), did: w('did'), spreading: w('Spreading'),
    worked2: w('worked', 1), but: w('But'), so: w('So'), start: w('start'), be: w('be'), below2: w('below', 1), end: WORDS.at(-1).end };
}
function sched(T) {
  const top = { t0: T.on + 0.15, P: 0.3, FL: 0.3 };                     // nonstop: a card every 0.3 s
  top.n = Math.floor((T.in1 + 0.9 - top.t0) / top.P); top.stop = top.t0 + top.n * top.P;
  const bot = { t0: T.on + 0.2, P: 0.55, FL: 0.3, DAY: 3.4, PER: 4 };   // 4 calm cards, then the day turns
  bot.start = (i) => bot.t0 + Math.floor(i / bot.PER) * bot.DAY + (i % bot.PER) * bot.P;
  return { top, bot };
}

// ---------------- figure ----------------
const blink = (t, ph) => { const x = (t + ph) % 3.7; return x < 0.14 ? Math.abs(x - 0.07) / 0.07 : 1; };
const rest = (t, ph) => ({ hx: 250, hy: 702 + 1.6 * Math.sin(t * 2.1 + ph), lean: 0.22 + 0.015 * Math.sin(t * 1.3 + ph), tilt: -0.05,
  hF: [314, 636], hB: [304, 638], lid: blink(t, ph), shrug: 0 });
const corners = (c) => [[c.x + 20, c.y + c.h / 2 - 4], [c.x - 20, c.y + c.h / 2 - 2]];
// one card: reach into the tray, lift it to the face, flip it, swing to the release point (it then flies to the pile)
function cycle(base, u, nTray, hand0) {
  const p = { ...base }, grab = [TRAYX, trayTop(nTray) - 3]; let card = null;
  if (u < 0.2) { const s = eio(u / 0.2); p.hF = lp(hand0, grab, s); p.lean = lerp(base.lean, 0.42, s); }
  else if (u < 0.4) { const s = eio((u - 0.2) / 0.2), c = lp(grab, READ, s); c[1] -= 30 * Math.sin(Math.PI * s);
    card = { x: c[0], y: c[1], w: 86, h: lerp(3, 58, s), f: 0 }; const [a, b] = corners(card); p.hF = a; p.hB = lp(base.hB, b, s); p.lean = lerp(0.42, 0.26, s); }
  else if (u < 0.75) { const s = (u - 0.4) / 0.35; card = { x: READ[0], y: READ[1] - 4 * Math.sin(Math.PI * s), w: 86, h: 58, f: eio(s) };
    [p.hF, p.hB] = corners(card); p.lean = 0.26; p.tilt = 0.12; }
  else { const s = eio((u - 0.75) / 0.25), c = lp(READ, REL, s); card = { x: c[0], y: c[1], w: 86, h: lerp(58, 24, s), f: 1 };
    const [a, b] = corners(card); p.hF = a; p.hB = lp(b, base.hB, s); p.lean = lerp(0.26, 0.4, s); }
  return { pose: p, card };
}
// a released card flies a gravity arc onto the pile and lands flat
function flight(tau, FL, to) {
  const vx = (to[0] - REL[0]) / FL, vy = (to[1] - REL[1] - 0.5 * G * FL * FL) / FL, s = tau / FL;
  return { x: REL[0] + vx * tau, y: REL[1] + vy * tau + 0.5 * G * tau * tau, w: lerp(86, 90, s), h: lerp(24, 3, s), f: 1 };
}
function ik(a, b, l1, l2, bend) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(1e-3, Math.hypot(dx, dy)), dm = Math.min(d, l1 + l2 - 0.5), ux = dx / d, uy = dy / d;
  const q = (l1 * l1 - l2 * l2 + dm * dm) / (2 * dm), h = Math.sqrt(Math.max(0, l1 * l1 - q * q));
  return [[a[0] + ux * q - uy * h * bend, a[1] + uy * q + ux * h * bend], [a[0] + ux * dm, a[1] + uy * dm]];
}
function joints(p) {
  const sl = Math.sin(p.lean), cl = Math.cos(p.lean), up = (p.shrug || 0) * 12, ht = p.lean + p.tilt;
  const neck = [p.hx + sl * TORSO, p.hy - cl * TORSO - up * 0.4], sh = [p.hx + sl * TORSO * 0.86, p.hy - cl * TORSO * 0.86 - up];
  return { sh, ht, head: [neck[0] + Math.sin(ht) * 36, neck[1] - Math.cos(ht) * 36] };
}
function limb(g, pts, w) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) g.lineTo(q[0], q[1]);
  g.strokeStyle = '#000'; g.lineWidth = w + 9; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = w; g.stroke();
}
function drawFigure(g, p, front) {
  const { sh, ht, head } = joints(p);
  const armB = ik(sh, p.hB, UA, FA, 1), armF = ik(sh, p.hF, UA, FA, 1);
  const hipB = [p.hx - 4, p.hy], hipF = [p.hx + 4, p.hy];
  const legB = ik(hipB, [p.hx + 92, FLOOR - 8], TH, SH, -1), legF = ik(hipF, [p.hx + 108, FLOOR - 8], TH, SH, -1);
  limb(g, [sh, ...armB], 15);
  limb(g, [hipB, ...legB, [legB[1][0] + 18, legB[1][1] + 2]], 17);
  limb(g, [[p.hx, p.hy], [sh[0] + (sh[0] - p.hx) * 0.08, sh[1] + (sh[1] - p.hy) * 0.08]], 30);
  limb(g, [hipF, ...legF, [legF[1][0] + 18, legF[1][1] + 2]], 17);
  g.fillStyle = '#000'; g.beginPath(); g.arc(head[0], head[1], HEAD_R + 4.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(head[0], head[1], HEAD_R, 0, Math.PI * 2); g.fill();
  const c = Math.cos(ht), s = Math.sin(ht);
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(head[0] + c * 13 + s * 3, head[1] + s * 13 - c * 3, 4.2, Math.max(1.1, 5.5 * p.lid), ht, 0, Math.PI * 2); g.fill();
  front();
  limb(g, [sh, ...armF], 15);
}

// ---------------- props ----------------
function line(g, x1, y1, x2, y2, w, a = 1) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function drawCard(g, c) {
  const k = Math.cos(Math.PI * (c.f || 0)), w = Math.max(3, c.w * Math.abs(k));
  g.save(); g.translate(c.x, c.y);
  g.fillStyle = '#fff'; g.fillRect(-w / 2, -c.h / 2, w, c.h); g.strokeStyle = '#000'; g.lineWidth = 2; g.strokeRect(-w / 2, -c.h / 2, w, c.h);
  if (c.h > 18 && w > 12) {
    g.scale(Math.abs(k), c.h / 58); g.fillStyle = '#000';
    if (k >= 0 && c.label) { g.font = `900 24px ${HEAVY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.label, 0, 2); }
    else if (k >= 0) for (const [y, l] of [[-14, 56], [-1, 46], [12, 52]]) g.fillRect(-l / 2, y - 2, l, 4);
    else { g.fillRect(-22, -8, 44, 5); g.fillRect(-22, 4, 30, 5); }
  }
  g.restore();
}
function stack(g, cx, base, n) {
  if (n <= 0) return; const top = base - n * 2;
  g.fillStyle = '#fff'; g.fillRect(cx - 45, top, 90, n * 2);
  g.strokeStyle = '#000'; g.lineWidth = 0.9; g.beginPath(); for (let i = 3; i < n; i += 3) { g.moveTo(cx - 45, top + i * 2); g.lineTo(cx + 45, top + i * 2); } g.stroke();
}
function windowView(g, win, t) {
  const x0 = 110, y0 = 250, w = 180, h = 200;
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  const sun = (x, y) => { g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.fill(); g.lineWidth = 4;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.4; g.beginPath(); g.moveTo(x + Math.cos(a) * 28, y + Math.sin(a) * 28); g.lineTo(x + Math.cos(a) * 38, y + Math.sin(a) * 38); g.stroke(); } };
  if (win.kind === 'top') {
    const m = win.m;
    for (const [x, y, ph] of STARS) { g.globalAlpha = (1 - m) * (0.55 + 0.45 * Math.sin(t * 2.3 + ph)); g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1; const my = 300 + 200 * m;
    g.beginPath(); g.arc(248, my, 22, 0, Math.PI * 2); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(257, my - 6, 19, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff';
    if (m > 0) sun(170, 490 - 150 * m);
  } else { const q = win.q; sun(x0 + 24 + q * (w - 48), y0 + h - 26 - 125 * Math.sin(Math.PI * q)); }
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(x0, y0, w, h);
  line(g, x0 + w / 2, y0, x0 + w / 2, y0 + h, 4); line(g, x0, y0 + h / 2, x0 + w, y0 + h / 2, 4); line(g, x0 - 14, y0 + h + 8, x0 + w + 14, y0 + h + 8, 8);
}
function clock(g, h) {
  const cx = 480, cy = 330, r = 50, hand = (frac, len, w) => { const a = frac * Math.PI * 2 - Math.PI / 2; line(g, cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, w); };
  g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(g, cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, cx + Math.cos(a) * 45, cy + Math.sin(a) * 45, i % 3 ? 2.5 : 4.5); }
  hand((h % 12) / 12, 25, 7); hand(h % 1, 37, 5); hand((h * 60) % 1, 41, 2);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
}
function page(g, pg, phi) {
  const k = Math.cos(phi); if (Math.abs(k) < 0.02) return;
  g.save(); g.translate(600, 300); g.scale(1, k);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 140, 150); g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(0, 0, 140, 150);
  if (k > 0) {
    g.fillStyle = '#000'; g.fillRect(0, 0, 140, 22);
    if (pg.type === 'exam') { g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `900 40px ${HEAVY}`; g.fillText('EXAM', 70, 88); g.font = `900 16px ${HEAVY}`; g.fillText('TOMORROW', 70, 120); }
    else { g.fillStyle = '#c8c8c8'; for (const y of [58, 84, 110]) g.fillRect(22, y, 96, 4); }
    if (pg.check > 0) { g.strokeStyle = ORANGE; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([140 * pg.check, 200]);
      g.beginPath(); g.moveTo(38, 84); g.lineTo(62, 110); g.lineTo(108, 52); g.stroke(); g.setLineDash([]); }
  }
  g.restore();
}
function calendar(g, cal) {
  line(g, 670, 262, 620, 292, 3, 0.8); line(g, 670, 262, 720, 292, 3, 0.8);
  page(g, cal.base, 0); if (cal.anim) page(g, cal.anim, cal.anim.phi);
  g.strokeStyle = '#fff'; g.lineWidth = 4; for (const x of [635, 705]) { g.beginPath(); g.arc(x, 298, 8, 0, Math.PI * 2); g.stroke(); }
}
function notebook(g, a) {
  g.fillStyle = '#fff'; g.fillRect(442, 630, 96, 11);
  const py = lerp(629, 637, ss(Math.PI / 2, Math.PI, a));
  limb(g, [[540, py], [540 - 98 * Math.cos(a), py - 98 * Math.sin(a)]], 5);
}
function lamp(g, on) {
  if (on) { g.fillStyle = 'rgba(255,255,255,0.09)'; g.beginPath(); g.moveTo(826, 462); g.lineTo(884, 486); g.lineTo(880, 642); g.lineTo(600, 642); g.closePath(); g.fill(); }
  line(g, 930, 636, 955, 500, 6); line(g, 955, 500, 878, 456, 6);
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(930, 638, 34, 6, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(852, 432); g.lineTo(900, 452); g.lineTo(884, 486); g.lineTo(826, 462); g.closePath(); g.fill();
  if (on) { g.beginPath(); g.arc(855, 478, 9, 0, Math.PI * 2); g.fill(); }
}
function mug(g, t) {
  g.fillStyle = '#000'; g.fillRect(790, 598, 42, 42); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(790, 598, 42, 42);
  g.beginPath(); g.arc(834, 618, 12, -Math.PI / 2, Math.PI / 2); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 2; i++) { g.beginPath(); for (let y = 588; y > 540; y -= 4) { const x = 803 + i * 16 + 5 * Math.sin(y * 0.09 + t * 3 + i * 2); y === 588 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
}
function drawWorld(g, st, t) {
  windowView(g, st.win, t); clock(g, st.clockH); calendar(g, st.cal);
  line(g, -700, FLOOR, 1800, FLOOR, 4, 0.75);
  line(g, 162, 712, 292, 712, 10); line(g, 168, 712, 168, 540, 8); line(g, 174, 712, 174, FLOOR, 7); line(g, 286, 712, 286, FLOOR, 7);
  g.fillStyle = '#fff'; g.fillRect(300, 642, 700, 12); g.fillRect(312, 654, 10, FLOOR - 654); g.fillRect(978, 654, 10, FLOOR - 654);
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(760, 654, 200, 46);
  line(g, 318, 598, 318, 641, 5); line(g, 422, 598, 422, 641, 5);
  stack(g, TRAYX, 638, st.nTray); notebook(g, st.nbA); stack(g, PILEX, 641, st.nPile); mug(g, t); lamp(g, st.lamp);
  drawFigure(g, st.pose, () => { if (st.held) drawCard(g, st.held); });
  for (const c of st.flying) drawCard(g, c);
  for (const p of st.pops) {
    const a = t - p.tl, k = eo(a / 0.4), al = 1 - ss(0.2, 0.4, a);
    g.globalAlpha = al; g.font = `900 40px ${HEAVY}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = st.popColor;
    g.fillText('+1', PILEX - 56, p.y - 18 - 40 * k);
    if (st.popColor === ORANGE) { g.strokeStyle = ORANGE; g.lineWidth = lerp(6, 1.5, k); g.beginPath(); g.ellipse(PILEX, p.y, 50 + 50 * k, 8 + 14 * k, 0, 0, Math.PI * 2); g.stroke(); }
    g.globalAlpha = 1;
  }
}

// ---------------- the two desks over time ----------------
function nbAngle(t, To) {
  if (t < To) return 0; if (t < To + 0.25) return 0.75 * eio((t - To) / 0.25);
  const d = t - To - 0.25; return Math.min(Math.PI, 0.75 + 3 * d + 10 * d * d);
}
function topState(t, T, sc) {
  const c = sc.top, base = rest(t, 0); let pose = { ...base }, held = null, nTray = DECK; const flying = [], pops = [];
  if (t >= T.opening - 0.35 && t < T.opening + 0.6) {                         // the hand lifts the notebook cover, it falls open
    const a = Math.min(nbAngle(t, T.opening), 0.75), tip = [540 - 98 * Math.cos(a), 629 - 98 * Math.sin(a)];
    const sIn = eio((t - T.opening + 0.35) / 0.35), sOut = eio((t - T.opening - 0.25) / 0.35);
    pose.hF = lp(lp(base.hF, tip, sIn), base.hF, sOut); pose.lean = lerp(base.lean, 0.55, sIn * (1 - sOut));
  }
  if (t >= c.t0 && t < c.stop) {
    const k = Math.floor((t - c.t0) / c.P), u = (t - c.t0) / c.P - k, r = cycle(base, u, DECK - k, k ? HAND_REL : base.hF);
    pose = r.pose; held = r.card; nTray = DECK - k - (u >= 0.2 ? 1 : 0);
  } else if (t >= c.stop) { nTray = DECK - c.n; pose.hF = lp(HAND_REL, base.hF, eio((t - c.stop) / 0.35)); }
  let landed = 0, lastLand = null;
  for (let k = 0; k < c.n; k++) {
    const tr = c.t0 + (k + 1) * c.P, tl = tr + c.FL;
    if (t >= tr && t < tl) flying.push(flight(t - tr, c.FL, [PILEX, pileTop(k) - 1.5]));
    if (t >= tl) { landed = k + 1; lastLand = tl; if (t - tl < 0.28) pops.push({ tl, y: pileTop(k) }); }   // cram lands every 0.3 s: one +1 at a time
  }
  const sleepy = ss(T.night2, T.night2 + 0.8, t);                          // after the night: eyes droop, head sags
  pose.lid = lerp(pose.lid, 0.2 + 0.07 * Math.sin(t * 1.9), sleepy); pose.tilt += sleepy * (0.32 + 0.06 * Math.sin(t * 0.9)); pose.lean += 0.06 * sleepy;
  if (t >= T.people - 0.35) {                                                 // one NEW card: read it, shrug, lower it
    const grab = [TRAYX, trayTop(DECK - c.n) - 3], n1 = T.people + 0.45;
    if (t < T.people) { const s = eio((t - T.people + 0.35) / 0.35); pose.hF = lp(base.hF, grab, s); pose.lean = lerp(pose.lean, 0.42, s); }
    else {
      nTray = DECK - c.n - 1;
      const s = eio((t - T.people) / 0.45), sh = clamp((t - T.learned) / 1.1), shrug = sh > 0 && sh < 1 ? Math.sin(Math.PI * sh) : 0;
      const down = eio((t - T.worse - 0.35) / 0.5);
      let cp = lp(grab, READ, s); cp[1] -= 30 * Math.sin(Math.PI * s); cp = lp(cp, [372, 606], down);
      held = { x: cp[0], y: cp[1] - 10 * shrug, w: 86, h: lerp(lerp(3, 58, s), 50, down), f: 0, label: 'NEW' };
      const [a, b] = corners(held);
      pose.hF = a; pose.hB = lp(t < n1 ? lp(base.hB, b, s) : b, [READ[0] - 72, READ[1] + 6], shrug); pose.shrug = shrug;
      pose.lean = lerp(lerp(pose.lean, 0.3, s), pose.lean, down);
    }
  }
  const cal = { base: { type: 'exam' }, anim: null };
  const fl = (t - T.exam + 0.1) / 0.45; if (fl < 1) cal.anim = { type: 'blank', phi: Math.PI * eio(fl) };
  for (let i = 0; i < 3; i++) {                                               // the payoff: three pages come back down = days earlier
    const s = (t - T.start - i * 0.38) / 0.34;
    if (s >= 1) cal.base = { type: 'blank' }; else if (s > 0) { cal.anim = { type: 'blank', phi: Math.PI * (1 - eio(s)) }; break; }
  }
  return { pose, held, flying, pops, nTray, nPile: landed, lastLand, nbA: nbAngle(t, T.opening), lamp: true, popColor: '#fff',
    win: { kind: 'top', m: ss(T.in1 - 0.3, T.in1 + 1.3, t) }, cal,
    clockH: 22.9 + t / 3600 + 8 * eio((t - c.t0) / (c.stop - c.t0)) };
}
function botState(t, T, sc) {
  const b = sc.bot, base = rest(t, 1.7); let pose = { ...base }, held = null, lifted = 0, landed = 0, lastLand = null; const flying = [], pops = [];
  for (let i = 0; i < DECK; i++) {
    const s0 = b.start(i), tr = s0 + b.P, tl = tr + b.FL; if (s0 > t) break;
    if (t >= s0 + 0.2 * b.P) lifted = i + 1;
    if (t >= tr && t < tl) flying.push(flight(t - tr, b.FL, [PILEX, pileTop(i) - 1.5]));
    if (t >= tl) { landed = i + 1; lastLand = tl; if (t - tl < 0.4) pops.push({ tl, y: pileTop(i) }); }
  }
  const d = Math.max(0, Math.floor((t - b.t0) / b.DAY)), dt = t - b.t0 - d * b.DAY;
  if (t >= b.t0) {
    const j = Math.floor(dt / b.P);
    if (j < b.PER) { const r = cycle(base, dt / b.P - j, DECK - (d * b.PER + j), j ? HAND_REL : base.hF); pose = r.pose; held = r.card; }
    else { pose.hF = lp(HAND_REL, base.hF, eio((dt - b.PER * b.P) / 0.35)); const st = Math.sin(Math.PI * clamp((dt - 2.6) / 0.7)); pose.lean -= 0.1 * st; pose.tilt -= 0.15 * st; }
  }
  const cal = { base: { type: 'day', check: 0 }, anim: null };              // tick the day off, then the page turns
  if (t >= b.t0) { if (dt < 2.6) cal.base.check = ss(2.2, 2.5, dt); else if (dt < 3.1) cal.anim = { type: 'day', check: 1, phi: Math.PI * eio((dt - 2.6) / 0.5) }; }
  const hd = t < b.t0 ? 16 : dt < 2.6 ? 16 + dt * 0.2 : lerp(16.52, 40, eio((dt - 2.6) / 0.8));
  return { pose, held, flying, pops, nTray: DECK - lifted, nPile: landed, lastLand, nbA: Math.PI, lamp: false, popColor: ORANGE,
    win: { kind: 'bot', q: t < b.t0 ? 0.3 : clamp(dt / b.DAY) }, cal, clockH: 24 * d + hd };
}

// ---------------- cameras (2D: scale s, world point f lands in the middle of its frame) ----------------
const WIDE = { s: 1, f: [540, 520] };
function camOf(list, t) {
  let c = list[0]; for (const s of list) if (t >= s.at) c = s;
  const dt = t - c.at, k = 1 + (c.push ?? 0.012) * dt;
  if (c.to) { const e = eio(dt / c.dur); return { s: lerp(c.s, c.to.s, e) * k, fx: lerp(c.f[0], c.to.f[0], e), fy: lerp(c.f[1], c.to.f[1], e) }; }
  return { s: c.s * k, fx: c.f[0], fy: c.f[1], nf: c.nf };
}
function view(g, y0, h, cy, cam, draw, dim = 0) {
  g.save(); g.setTransform(SC, 0, 0, SC, 0, 0); g.beginPath(); g.rect(0, y0, 1080, h); g.clip();
  g.setTransform(SC * cam.s, 0, 0, SC * cam.s, SC * (540 - cam.fx * cam.s), SC * (y0 + cy - cam.fy * cam.s));
  draw();
  g.setTransform(SC, 0, 0, SC, 0, 0);
  if (dim > 0) { g.fillStyle = `rgba(0,0,0,${dim})`; g.fillRect(0, y0, 1080, h); }
  const k = h === 960 && !cam.nf ? clamp((cam.s - 1.1) / 0.4) : 0;          // close-ups in a half: fade the wall behind the label and counter
  if (k > 0) { const gr = g.createLinearGradient(0, y0, 0, y0 + 300); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(0.75, `rgba(0,0,0,${0.85 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, y0, 1080, 300); }
  g.restore();
}
const toScreen = (cam, y0, cy, p) => [540 + (p[0] - cam.fx) * cam.s, y0 + cy + (p[1] - cam.fy) * cam.s];
const headTag = (st) => { const h = joints(st.pose).head; return [h[0], h[1] - 72]; };

// ---------------- HUD ----------------
function tag(g, text, p, alpha = 1) {
  if (alpha <= 0) return; g.save(); g.setTransform(SC, 0, 0, SC, 0, 0); g.globalAlpha = alpha;
  g.font = `900 26px ${HEAVY}`; const w = g.measureText(text).width + 40;
  g.fillStyle = '#000'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.roundRect(p[0] - w / 2, p[1] - 23, w, 46, 23); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, p[0], p[1] + 1); g.restore();
}
function hud(g, oy, label, n, color, sub, big, pop) {
  g.save(); g.setTransform(SC, 0, 0, SC, 0, SC * oy);
  g.font = `900 46px ${HEAVY}`; g.letterSpacing = '4px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText(label, 56, 104);
  const size = big ? 210 : 150, y = big ? 236 : 186, k = 1 + 0.16 * pop;
  g.letterSpacing = '0px'; g.save(); g.translate(1030, y); g.scale(k, k); g.font = `900 ${size}px ${HEAVY}`; g.textAlign = 'right'; g.lineJoin = 'round';
  g.strokeStyle = '#000'; g.lineWidth = 16; g.strokeText(String(n), 0, 0); g.fillStyle = color; g.fillText(String(n), 0, 0); g.restore();
  g.font = `900 24px ${HEAVY}`; g.letterSpacing = '4px'; g.textAlign = 'right'; g.fillStyle = color; g.fillText(sub, 1024, y + 44);
  g.restore();
}
const popOf = (t, tl) => (tl === null || t < tl ? 0 : Math.exp(-(t - tl) / 0.09));
const mixHex = (a, b, s) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], s))).join(',')})`; };
function chart(g, t, T) {                                                     // F9: over 80 % felt it worked, 15 % did better
  const base = 1450, H = 760, gA = eio((t - T.p80 + 0.15) / 1.0), gB = eio((t - T.p15 + 0.1) / 0.7);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `900 40px ${HEAVY}`; g.fillStyle = '#9a9a9a'; g.fillText('STUDYING ALL AT ONCE', 540, 420);
  line(g, 140, base, 940, base, 6);
  const bar = (x, frac, gr, col, big, l1, l2) => {
    if (gr <= 0) return; const h = H * frac * gr; g.fillStyle = col; g.fillRect(x, base - h, 260, h);
    g.font = `900 70px ${HEAVY}`; g.fillText(big(gr), x + 130, base - h - 28);
    g.font = `900 30px ${HEAVY}`; g.fillText(l1, x + 130, base + 56); g.fillText(l2, x + 130, base + 96);
  };
  bar(200, 0.8, gA, '#fff', (s) => `OVER ${Math.round(80 * s)}%`, 'FELT IT WORKED', 'AS WELL OR BETTER');
  bar(620, 0.15, gB, ORANGE, (s) => `${Math.round(15 * s)}%`, 'ACTUALLY DID', 'BETTER');
}

export async function createVersus(ctx, T) {
  await Promise.all([`900 46px ${HEAVY}`, `900 150px ${HEAVY}`].map((f) => document.fonts.load(f)));
  const g = ctx.overlay.getContext('2d'), sc = sched(T);
  const single = [{ at: 0, s: 1.3, f: [560, 560] }, { at: T.tomorrow, s: 3.2, f: [670, 372] }, { at: T.youre, s: 1.6, f: [470, 580], push: 0.05 }, { at: T.but, s: 2.4, f: [760, 440], push: 0.02 }];
  const topCams = [{ at: T.on, ...WIDE }, { at: T.all, s: 1.9, f: [330, 370] }, { at: T.below, ...WIDE }, { at: T.night2, s: 2.3, f: [330, 672], nf: true }, { at: T.worse + 0.5, ...WIDE },
    { at: T.spreading, ...WIDE }, { at: T.so, ...WIDE }];
  const botCams = [{ at: T.on, ...WIDE }, { at: T.same, s: 1.9, f: [520, 590] }, { at: T.little, s: 2.5, f: [670, 375] }, { at: T.in1, ...WIDE },
    { at: T.spreading, ...WIDE }, { at: T.so, ...WIDE }, { at: T.be, ...WIDE, to: { s: 1.45, f: [360, 560] }, dur: 1.3 }];
  const chartCams = [{ at: T.in2, s: 1, f: [540, 960], push: 0.01 }, { at: T.did, s: 1.15, f: [540, 1130], push: 0.012 }];
  return {
    update(t) {
      g.setTransform(SC, 0, 0, SC, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1920);
      const top = topState(t, T, sc);
      if (t < T.on || (t >= T.but && t < T.so)) {                            // one desk, full frame: the hook and "but you have one night"
        const cam = camOf(single, t), dark = t >= T.but;
        view(g, 0, 1920, 960, cam, () => {
          drawWorld(g, top, t);
          if (dark) { const gr = g.createRadialGradient(850, 500, 60, 850, 500, 440); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.9)'); g.fillStyle = gr; g.fillRect(-500, -500, 2500, 2500); }
        });
        if (!dark) tag(g, 'YOU', toScreen(cam, 0, 960, headTag(top)));
        return;
      }
      if (t >= T.in2 && t < T.spreading) { view(g, 0, 1920, 960, camOf(chartCams, t), () => chart(g, t, T)); return; }
      const bot = botState(t, T, sc), ct = camOf(topCams, t), cb = camOf(botCams, t);
      const dimTop = t >= T.spreading && t < T.but ? 0.62 : 0.55 * ss(T.be, T.be + 0.8, t);
      view(g, 0, 960, 480, ct, () => drawWorld(g, top, t), dimTop);
      view(g, 960, 960, 480, cb, () => drawWorld(g, bot, t));
      const grey = ss(T.sleep, T.sleep + 0.4, t);
      hud(g, 0, 'CRAM', top.nPile, mixHex('#ffffff', GREY, grey), grey > 0.5 ? 'STOPPED' : 'CARDS', false, popOf(t, top.lastLand));
      hud(g, 960, 'SPACED', bot.nPile, ORANGE, t >= T.spreading ? 'STILL GOING' : 'CARDS', t >= T.worked2 && t < T.so, popOf(t, bot.lastLand));
      if (t >= T.spreading && t < T.but) { g.save(); g.setTransform(SC, 0, 0, SC, 0, 0); g.font = `900 22px ${HEAVY}`; g.letterSpacing = '3px'; g.textAlign = 'center'; g.fillStyle = '#b5b5b5'; g.fillText('A REVIEW OF 317 EXPERIMENTS', 540, 1888); g.restore(); }
      g.save(); g.setTransform(SC, 0, 0, SC, 0, 0);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 958, 1080, 4);
      g.fillStyle = '#000'; g.beginPath(); g.roundRect(490, 936, 100, 48, 24); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.stroke();
      g.font = `900 24px ${HEAVY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('VS', 540, 961); g.restore();
      // YOU sits on the top desk; on "be the one below" it slides down onto the friend
      const A = toScreen(ct, 0, 480, headTag(top)), B = toScreen(cb, 960, 480, headTag(bot)), s = eio((t - T.be) / 0.9);
      tag(g, 'FRIEND', B, 1 - ss(T.be + 0.55, T.be + 0.85, t));
      tag(g, 'YOU', [lerp(A[0], B[0], s) + 90 * Math.sin(Math.PI * s), lerp(A[1], B[1], s)]);
    },
  };
}
