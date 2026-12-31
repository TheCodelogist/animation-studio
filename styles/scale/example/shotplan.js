// How big is a blue whale, really? - "True to scale" style, painted world, top-down over open ocean.
// Real sizes: paddleboard 3.2 m, paddler 1.8 m, FIBA court 28 x 15 m, blue whale 33.5 m (about 10 boards).
// Shots: close on the board as a dark shape slides under it -> straight pull-back, no end in view -> dissolve wide: whole whale,
// board a labelled dot; court traces out from the board (28 m vs 33.5 m); hold on "150 tonnes" -> dissolve back to the board:
// the tail slips under and sinks away.
import * as THREE from 'three';
import { cameraPath, pchip } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { S } from 'kit/scale.js';
import { WORDS } from './words.js';
import { L, buildWater, buildWhale, buildBoard, buildCourt } from './env.js';

const captions = captionsFromWords(WORDS, { tail: 1.0 });
const W = globalThis.FRAME?.W ?? 1080, H = globalThis.FRAME?.H ?? 1920;
const sm = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const win = (t, a, b, k = 0.25) => Math.max(0, Math.min(1, (t - a) / k, (b - t) / k));

// whale: distance (m) its nose has travelled past the board toward -z; nose under the board at 1.5 s, almost still while the
// court comparison runs, tail under the board at 29.7 s (it never stops: monotone, 0.1-2.8 m/s)
const D = pchip([0, 1.5, 9, 12.6, 24, 27.2, 29.7, 33.6], [-2.6, 0, 13, 17.5, 18.3, 26.5, 33.5, 39]);
const WX = 0.4;                                              // whale track, 0.4 m beside the board
const COURT0 = -D(13) + L, COURT1 = COURT0 - 28;             // court laid from the whale's tail end (when it traces) forward

const top = (x, h, z) => ({ pos: [x, h, z], look: [x, 0, z - 0.01] });
const camera = cameraPath({ ...top(0.1, 9, 0.3), fov: 50 })
  .key(150, top(0.1, 10.6, 0.6))                            // close on the board, the dark shape slides under
  .key(200, top(0.1, 15, 1.2))                              // "From above, ...": straight up
  .key(258, top(0.1, 25, 2.0))
  .key(270, top(0.1, 26.8, 2.15))
  .dissolve(12, top(WX, 46, 3.6))                           // "It is a blue whale": wide, the whole animal
  .key(378, top(WX, 48, 0.2))
  .key(660, top(WX, 50.5, -1.8))
  .key(wordFrame(captions, 'Then'), top(WX, 53, -6.5))
  .dissolve(12, top(0.2, 10, 0.6))                          // "Then the tail passes under your board"
  .key(captions.frames - 1, top(0.2, 11.6, 0.3));

// big comparison caption (top) and small labels with leader lines (overlay, 1080x1920 coordinates)
const BIG = [
  { from: 10.14, to: 12.95, big: 'Blue whale', sub: 'the largest animal on Earth' },
  { from: 15.115, to: 16.55, big: '28 m', sub: 'a basketball court' },
  { from: 20.675, to: 23.9, big: '33.5 m', sub: 'the biggest blue whales' },
  { from: 26.845, to: 28.3, big: '150 tonnes', sub: 'about 150 metric tons' },
];
const SERIF = 'Georgia, "Times New Roman", serif';

export const plan = {
  world: 'painted',
  frames: captions.frames,
  camera,
  captions,
  payoff: wordFrame(captions, 'gone'),
  explainers: [{ word: 'paddleboard', point: [0, 0, 0] }, { word: '28', point: [-7.5, 0, (COURT0 + COURT1) / 2] }],
  build: async (ctx) => {
    const { scene, overlay } = ctx;
    scene.background = new THREE.Color(0x09303c);
    const water = buildWater(scene), whale = buildWhale(scene), board = buildBoard(scene), court = buildCourt(scene, COURT0, COURT1);
    const g = overlay.getContext('2d'), V = new THREE.Vector3();
    const scr = (cam, p) => { V.set(p[0], p[1], p[2]).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; };
    const text = (s, x, y, font, color, align = 'left') => { g.font = font; g.textAlign = align; g.fillStyle = color; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8 * S; g.shadowOffsetY = 2 * S; g.fillText(s, x, y); g.shadowColor = 'transparent'; };
    const stroke = (w) => { g.strokeStyle = '#ffffff'; g.lineWidth = w; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4 * S; };
    // small label: anchor point (px), ring radius (0 = dot), elbow offset, title + sub
    const label = (a, ring, dx, dy, title, sub, alpha) => {
      if (alpha <= 0) return; g.save(); g.globalAlpha = alpha; stroke(2.5);
      const e = [a[0] + dx, a[1] + dy], d = Math.hypot(dx, dy), r = ring || 7, s = [a[0] + dx / d * r, a[1] + dy / d * r];
      g.beginPath(); if (ring) g.arc(a[0], a[1], ring, 0, Math.PI * 2); else { g.fillStyle = '#fff'; g.arc(a[0], a[1], 6, 0, Math.PI * 2); g.fill(); } g.stroke();
      g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(e[0], e[1]); g.stroke();
      const side = dx >= 0 ? 1 : -1, al = side > 0 ? 'left' : 'right';
      text(title, e[0] + side * 10, e[1] + 6, `700 44px ${SERIF}`, '#ffffff', al);
      if (sub) text(sub, e[0] + side * 10, e[1] + 42, `400 30px ${SERIF}`, '#c9d8e2', al);
      g.restore(); };
    // dimension line from a to b (px), drawn up to `frac`, label written along it once complete
    const dim = (a, b, frac, title, alpha, side) => {
      if (alpha <= 0 || frac <= 0) return; g.save(); g.globalAlpha = alpha; stroke(3);
      const e = [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * 16, (b[0] - a[0]) / l * 16];
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(e[0], e[1]); for (const p of frac >= 1 ? [a, b] : [a]) { g.moveTo(p[0] - n[0], p[1] - n[1]); g.lineTo(p[0] + n[0], p[1] + n[1]); } g.stroke();
      if (frac >= 1) { g.translate((a[0] + b[0]) / 2 + side * 34, (a[1] + b[1]) / 2); g.rotate(-Math.PI / 2); text(title, 0, side > 0 ? 14 : 0, `700 42px ${SERIF}`, '#ffffff', 'center'); }
      g.restore(); };
    const whaleAt = (s, y = 0) => [whale.group.position.x, whale.group.position.y + y, whale.group.position.z + s * L];
    const boardPt = (z) => { V.set(0, 0, z); board.group.localToWorld(V); return [V.x, V.y, V.z]; };

    return [{
      update(t, frame, cam) {
        // ---- world ----
        water.update(t, sm((t - 9.6) / 1.4));
        board.update(t); board.group.updateMatrixWorld();
        const sink = sm((t - 30.2) / 2.1);
        whale.group.position.set(WX + 0.25 * Math.sin(t * 0.23), -2.6 - 11 * sink, -D(t));
        whale.group.visible = t < 32.6;
        whale.mat.uniforms.time.value = t;
        whale.mat.uniforms.reveal.value = sm((t - 9.6) / 1.4); whale.mat.uniforms.sink.value = 0.18 + 0.82 * sink;
        court.set(sm((t - 13.0) / 2.0) * 19, 1 - sm((t - 21.9) / 0.8));
        // ---- overlay ----
        g.save();
        g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(80, 150, 8, 0, Math.PI * 2); g.fill();
        text('TRUE SCALE', 102, 162, `700 36px ${SERIF}`, '#ffffff'); text('LENGTHS TO SCALE', 102, 198, `400 24px ${SERIF}`, '#a9bfcc');
        const b = BIG.find((c) => t >= c.from - 0.1 && t <= c.to + 0.1);
        if (b) { g.globalAlpha = win(t, b.from, b.to, 0.2); text(b.big, 540, 360, `700 136px ${SERIF}`, '#ffffff', 'center'); text(b.sub, 540, 428, `400 46px ${SERIF}`, '#e3ecf1', 'center'); g.globalAlpha = 1; }
        g.restore();
        if (t < 9.0) {                                       // close shot and pull-back
          label(scr(cam, boardPt(-1.6)), 0, 170, -220, 'paddleboard', '3.2 m', win(t, 0.3, 8.9, 0.3));
          label(scr(cam, [WX + 1.2, -1, 7]), 0, -230, 150, 'how long?', 'it does not end', win(t, 5.6, 8.9, 0.3));
        } else if (t < 28.36) {                              // wide shot
          const bp = scr(cam, boardPt(0)), ring = Math.max(18, Math.abs(scr(cam, boardPt(-2.2))[1] - bp[1]));
          const dimOn = t > 14.9 && t < 24.2;                // the right-hand dimension line owns that side then: ring only
          if (dimOn) { g.save(); stroke(2.5); g.beginPath(); g.arc(bp[0], bp[1], ring, 0, Math.PI * 2); g.stroke(); g.restore(); }
          else label(bp, ring, 190, -150, 'paddleboard', '3.2 m, to scale', win(t, 9.4, 28.3, 0.3));
          label(scr(cam, whaleAt(0.33, 1)), 0, -250, -170, 'blue whale', 'to scale', win(t, 10.14, 12.95, 0.3));
          const x = -9.2, cz0 = scr(cam, [x, 0, COURT0]), cz1 = scr(cam, [x, 0, COURT1]);
          dim(cz0, cz1, sm((t - 15.115) / 0.5), '28 m  court', win(t, 15.0, 22.7, 0.3), -1);
          const n = scr(cam, [9.4, 0, whale.group.position.z]), tl = scr(cam, [9.4, 0, whale.group.position.z + L]);
          dim(n, tl, sm((t - 16.9) / (20.675 - 16.9)), '33.5 m  whale', win(t, 16.9, 23.9, 0.3), 1);
          label(scr(cam, whaleAt(0.42, 1)), 0, 230, -150, 'about 150 t', 'its weight', win(t, 26.845, 28.3, 0.25));
        }
      },
    }];
  },
};
