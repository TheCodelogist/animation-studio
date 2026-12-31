// How bats find their way in the dark - ink silhouette, one porch at dusk.
//   S0 "This bat just flew toward her head ..."   wide side shot: the bat dives at her head and veers away a hand-width from it
//   S1 "It was hunting the moth at her lamp."     push in on the lamp: the bat lunges at the circling moth, the moth dodges
//   S2 "People say bats are blind, but ..."       close on the bat against the lamp glow, BLIND? crossed out; then it weaves through the hanging sprays
//   S3 "So it makes short sounds ..."             close on the bat: rings pulse out; pull back, she keeps reading; echo rings come back from the moth
//   S4 "But how far away is the moth?"            push in: dotted line bat -> moth with a "?"
//   S5 "The longer the echo takes ..."            a near and a far moth: the near echo comes back early (SHORT TRIP), the far one late (LONG TRIP)
//   S6 "Her head made an echo too ..."            back to the wide shot: a ring returns from her head, the bat turns away
import * as THREE from 'three';
import { cameraPath, pchip } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { buildWorld, buildWoman, buildBat, buildMoth, LAMP, HEAD, SPRAYS, rgb } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 1.0 });
const F = caps.frames, Wd = (w, n = 0) => wordFrame(caps, w, n);
const T = { people: Wd('People'), blind: Wd('blind'), but: Wd('but'), so: Wd('So'), her4: Wd('Her', 3), changed2: Wd('changed', 1) };

const clamp = (u) => Math.min(1, Math.max(0, u)), sm = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const ramp = (f, a, b) => clamp((f - a) / (b - a)), bump = (f, a, b) => Math.sin(Math.PI * ramp(f, a, b));

// ---------- bat path: [frame, x, y, z, facing (+1 = right)] ----------
// (the bat is drawn batScale(f) times larger in the wide and medium shots, so the keys keep its scaled wings off her head and the roof)
const BK = [
  [0, 2.2, 2.4, 0.4, -1], [30, 1.4, 1.95, 0.4, -1], [58, 0.45, 1.5, 0.4, -1], [76, 0.12, 1.32, 0.4, -1],     // dive at her head
  [88, 0.15, 1.6, 0.4, -0.2], [96, 0.28, 1.85, 0.4, 1], [120, 1.0, 1.95, 0.4, 1],                             // veers away
  [140, 1.45, 2.0, 0.4, 0.6], [152, 1.55, 2.2, 0.38, -1], [170, 1.15, 1.95, 0.35, -1], [180, 0.88, 1.8, 0.35, -1],   // lunge at the moth
  [195, 0.98, 1.98, 0.35, -1], [215, 0.92, 2.02, 0.35, -1], [240, 0.8, 1.93, 0.35, -1], [286, 0.74, 1.9, 0.35, -1],
];
// weave through the tree: under the hanging sprays, over the rising ones (tips at y 3.3, x every 0.6 m)
for (let f = 296; f <= 377; f += 3) { const x = 4.3 - 2.5 * (f - 296) / 81; BK.push([f, x, SPRAYS.tip + 0.45 * Math.cos(Math.PI * (x - 3.6) / 0.6), -1.5, -1]); }
BK.push([392, 1.05, 2.05, 0.35, -1], [440, 1.1, 2.1, 0.35, -1],
  [478, -0.15, 1.88, 0.35, -1], [492, -0.15, 1.88, 0.35, 1],                                                  // hovers between her and the lamp, turns to the moth
  [560, -0.12, 1.9, 0.35, 1], [640, -0.15, 1.86, 0.35, 1], [720, -0.13, 1.9, 0.35, 1], [800, -0.15, 1.88, 0.4, 1],
  [818, 0.45, 2.1, 0.4, 1], [836, 1.05, 2.1, 0.4, 0.2], [850, 1.2, 1.95, 0.4, -1],                           // loops out to the right
  [875, 0.7, 1.7, 0.4, -1], [898, 0.32, 1.45, 0.4, -1],                                                       // second dive
  [916, 0.2, 1.45, 0.4, -0.3], [930, 0.28, 1.75, 0.4, 1], [955, 0.85, 1.95, 0.4, 1], [994, 2.1, 2.4, 0.4, 1]);   // turns away on the echo
const bch = [1, 2, 3, 4].map((j) => pchip(BK.map((k) => k[0]), BK.map((k) => k[j])));
const batPos = (f) => [bch[0](f), bch[1](f) + 0.02 * Math.sin(f * 0.13), bch[2](f)];
const batFace = (f) => bch[3](f);
// wide shots 2.5x, close shots / tree 1x, medium shots (her + lamp + moths) 2x
const batScale = (f) => 2.5 - 1.5 * sm(ramp(f, 130, 172)) + sm(ramp(f, 440, 480)) + 0.5 * sm(ramp(f, 800, 842));
const mouth = (f) => { const p = batPos(f); return [p[0] + 0.13 * batScale(f) * (Math.sign(batFace(f)) || -1), p[1] + 0.005]; };
const body = (f) => { const p = batPos(f); return [p[0], p[1]]; };              // rings are centred on the bat

// ---------- moths ----------
const lampMoth = (f) => { const a = 0.1 * (f - 178);
  return [LAMP[0] + 0.25 * Math.cos(a), LAMP[1] + 0.13 * Math.sin(a) + 0.03 * Math.sin(2.3 * a) - 0.13 * bump(f, 172, 204), 0.15]; };
const FM = [[640, 2.6, 2.1], [690, 1.12, 2.34], [838, 1.08, 2.36], [880, 2.8, 2.0]];   // far moth: right of the lamp, ~1.4 m from the bat
const fmx = pchip(FM.map((k) => k[0]), FM.map((k) => k[1])), fmy = pchip(FM.map((k) => k[0]), FM.map((k) => k[2]));
const farMoth = (f) => [fmx(f) + 0.05 * Math.sin(0.2 * f), fmy(f) + 0.04 * Math.sin(0.27 * f), 0.15];
const FAR_ON = [640, 880];

// ---------- sound rings: pings from the bat's mouth, echoes from what they hit (pure, precomputed) ----------
const OUT = rgb('#f6d8ff'), ECHO = rgb('#ffe7b8');
const PINGS = [
  ...[417, 423, 429, 500, 506, 515, 552, 558].map((t) => ({ t, v: 0.03, R: 2.2, targets: [{ at: lampMoth }] })),
  { t: 700, v: 0.035, R: 2.0, targets: [{ at: lampMoth, name: 'near' }, { at: farMoth, name: 'far' }] },
  { t: 878, v: 0.1, R: 2.4, targets: [{ at: () => HEAD, name: 'head' }] },
];
const RINGS = [], ARRIVE = {};
for (const p of PINGS) {
  const c = body(p.t); RINGS.push({ t0: p.t, c, v: p.v, R: p.R, w: 0.011, col: OUT });
  for (const tg of p.targets) for (let f = p.t; (f - p.t) * p.v <= p.R; f += 0.5) {
    const q = tg.at(f); if ((f - p.t) * p.v < Math.hypot(q[0] - c[0], q[1] - c[1])) continue;
    let fa = f; while (fa < f + 200 && (fa - f) * p.v < Math.hypot(body(fa)[0] - q[0], body(fa)[1] - q[1])) fa += 0.5;   // echo reaches the bat
    RINGS.push({ t0: f, c: [q[0], q[1]], v: p.v, R: (fa - f) * p.v + 0.12, w: 0.008, col: ECHO });
    if (tg.name) ARRIVE[tg.name] = fa; break;
  }
}

// ---------- camera: one porch; dissolves on sentence / clause starts ----------
const cam = cameraPath({ pos: [0.25, 1.55, 5.4], look: [0.3, 1.5, 0], fov: 50 })
  .key(130, { pos: [0.45, 1.58, 5.2], look: [0.42, 1.52, 0] })
  .key(200, { pos: [0.78, 1.8, 3.0], look: [0.66, 1.78, 0] })                 // push in on the lamp and the moth
  .key(T.people, { pos: [0.84, 1.82, 2.8], look: [0.7, 1.8, 0] })
  .dissolve(10, { pos: [0.86, 1.9, 2.0], look: [0.72, 1.88, 0] })            // close on the bat against the glow
  .key(T.but, { pos: [0.76, 1.9, 1.85], look: [0.7, 1.88, 0] })
  .dissolve(10, { pos: [4.0, 3.3, 2.0], look: [4.0, 3.3, -1.5] })            // the tree: track the bat sideways
  .key(380, { pos: [2.5, 3.25, 2.0], look: [2.5, 3.25, -1.5] })               // stops right of the porch roof edge (x 1.95): no black block in frame
  .key(T.so, { pos: [2.42, 3.22, 2.0], look: [2.42, 3.22, -1.5] })
  .dissolve(10, { pos: [1.02, 2.0, 2.2], look: [0.9, 1.95, 0] })             // close on the bat: rings
  .key(440, { pos: [0.95, 1.98, 2.4], look: [0.85, 1.93, 0] })
  .key(480, { pos: [0.12, 1.75, 4.6], look: [0.1, 1.72, 0] })                 // pull back: she keeps reading, the bat near the centre
  .key(595, { pos: [0.18, 1.78, 4.5], look: [0.15, 1.74, 0] })
  .key(640, { pos: [0.32, 1.87, 2.9], look: [0.3, 1.85, 0] })                 // how far? bat and moth
  .key(684, { pos: [0.3, 1.88, 2.8], look: [0.28, 1.86, 0] })
  .key(720, { pos: [0.17, 1.95, 4.9], look: [0.15, 1.92, 0] })                // near and far moth
  .key(T.her4, { pos: [0.12, 1.95, 5.0], look: [0.14, 1.92, 0] })
  .dissolve(12, { pos: [0.25, 1.55, 5.4], look: [0.35, 1.5, 0] })            // back to the wide shot
  .key(F - 1, { pos: [0.45, 1.58, 5.3], look: [0.42, 1.52, 0] });

// ---------- overlay text ----------
const text = (g, s, x, y, size, alpha, col = '#ffe9c4') => {
  g.save(); g.globalAlpha = alpha; g.font = `${size}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * 0.16; g.strokeStyle = '#0a0a0f'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); const w = g.measureText(s).width; g.restore(); return w; };

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: T.changed2,
  async build(ctx) {
    const { scene, overlay, W, H } = ctx, g2 = overlay.getContext('2d');
    const { updateAir } = buildWorld(scene);
    const woman = buildWoman(); scene.add(woman.group);
    const bat = buildBat(); scene.add(bat.group);
    const moths = [buildMoth(), buildMoth()]; for (const m of moths) scene.add(m.group);
    const ringMat = () => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uS: { value: 1 }, uR: { value: 0 }, uW: { value: 0.01 }, uC: { value: new THREE.Vector3() }, uO: { value: 0 } },
      vertexShader: 'uniform float uS; varying vec2 vP; void main(){ vP = position.xy * uS; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0., 1.); }',
      fragmentShader: 'uniform float uR, uW, uO; uniform vec3 uC; varying vec2 vP; void main(){ float a = 1. - smoothstep(0., uW, abs(length(vP) - uR)); gl_FragColor = vec4(uC, a * uO); }' });
    const pool = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringMat()); m.frustumCulled = false; m.renderOrder = 10; m.userData.noSolid = true; m.visible = false; scene.add(m); return m; });
    const px = (cam3, p) => { const v = new THREE.Vector3(p[0], p[1], p[2] ?? 0).project(cam3); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    const placeMoth = (m, p, f, ph) => { m.group.position.set(p[0], p[1], p[2]); const k = 0.25 + 0.75 * Math.abs(Math.sin(0.9 * f + ph));
      m.up.scale.y = k; m.lo.scale.y = 0.4 + 0.6 * k; };

    return [{ update(t, f, camera) {
      updateAir(f);
      // woman: calm reading, a slow nod; one page turns while the rings pass over her
      woman.head.rotation.z = -0.18 + 0.025 * Math.sin(f * 0.035);
      woman.page.rotation.z = (95 + 80 * sm(ramp(f, 500, 522))) * Math.PI / 180;
      // bat: position, facing (a puppet turn through edge-on), tilt along its flight, wing beat
      const p = batPos(f), q0 = batPos(f - 1), q1 = batPos(f + 1), fv = batFace(f), s = Math.sign(fv) || -1;
      bat.group.position.set(p[0], p[1], p[2]);
      const bk = batScale(f); bat.group.scale.set(s * Math.max(0.12, Math.abs(fv)) * bk, bk, bk);
      bat.group.rotation.z = s * 0.7 * Math.max(-0.7, Math.min(0.7, Math.atan2(q1[1] - q0[1], Math.abs(q1[0] - q0[0]) + 0.02)));
      const w = 0.42 * f;
      bat.near.rotation.z = 1.25 + 1.05 * Math.sin(w); bat.far.rotation.z = 1.15 + 0.95 * Math.sin(w - 0.35);
      // moths
      const lm = lampMoth(f), lm1 = lampMoth(f + 1); placeMoth(moths[0], lm, f, 0); moths[0].group.scale.x = 1.25 * (lm1[0] >= lm[0] ? 1 : -1);
      const fm = farMoth(f); moths[1].group.visible = f >= FAR_ON[0] && f <= FAR_ON[1]; placeMoth(moths[1], fm, f, 1.7); moths[1].group.scale.x = 1.25 * (fmx(f + 1) >= fmx(f) ? 1 : -1);
      // rings
      let n = 0;
      for (const r of RINGS) { const rad = (f - r.t0) * r.v; if (f < r.t0 || rad > r.R || n >= pool.length) continue;
        const m = pool[n++], u = m.material.uniforms; m.visible = true; m.position.set(r.c[0], r.c[1], 0.45);
        u.uS.value = rad + 2 * r.w; u.uR.value = rad; u.uW.value = r.w; u.uC.value.set(...r.col); u.uO.value = 0.95 * Math.min(1, (f - r.t0 + 1) / 3) * Math.pow(1 - rad / r.R, 0.6); }
      for (; n < pool.length; n++) pool[n].visible = false;
      // overlay: BLIND? crossed out
      if (f >= T.blind && f < T.but + 12 && camera.position.y < 2.5) {        // only in the close shot, not in the tree shot it dissolves into
        const a = Math.min(ramp(f, T.blind, T.blind + 5), 1 - ramp(f, T.but + 2, T.but + 12)), [x, y] = px(camera, [p[0], p[1] + 0.33, p[2]]);
        const tw = text(g2, 'BLIND?', x, y, 110, a), k = ramp(f, T.blind + 7, T.blind + 16);
        if (k > 0) { g2.save(); g2.globalAlpha = a; g2.lineCap = 'round'; const x0 = x - tw / 2 - 14, x1 = x0 + (tw + 28) * k;
          g2.strokeStyle = '#0a0a0f'; g2.lineWidth = 20; g2.beginPath(); g2.moveTo(x0, y + 8); g2.lineTo(x1, y - 4); g2.stroke();
          g2.strokeStyle = '#ff7a4a'; g2.lineWidth = 11; g2.beginPath(); g2.moveTo(x0, y + 8); g2.lineTo(x1, y - 4); g2.stroke(); g2.restore(); }
      }
      // overlay: how far? dotted line bat -> moth
      if (f >= 610 && f < 684) {
        const a = Math.min(ramp(f, 610, 618), 1 - ramp(f, 674, 684)), m0 = mouth(f), [x0, y0] = px(camera, [m0[0], m0[1], 0.4]), [x1, y1] = px(camera, lm);
        const L = Math.hypot(x1 - x0, y1 - y0), N = Math.floor(L / 22);
        g2.save(); g2.globalAlpha = a; g2.fillStyle = '#ffe9c4'; g2.strokeStyle = '#0a0a0f'; g2.lineWidth = 3;
        for (let i = 1; i < N; i++) { g2.beginPath(); g2.arc(x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * i / N, 6, 0, Math.PI * 2); g2.fill(); g2.stroke(); }
        g2.restore(); text(g2, '?', (x0 + x1) / 2, (y0 + y1) / 2 - 90, 150, a);
      }
      // overlay: the trip lengths, each when its echo is back at the bat
      for (const [key, s2, pt] of [['near', 'SHORT TRIP', [LAMP[0], LAMP[1] - 0.42, 0]], ['far', 'LONG TRIP', [fm[0], fm[1] + 0.3, 0.15]]]) {
        const fa = ARRIVE[key]; if (fa == null || f < fa || f > T.her4) continue;
        const [x, y] = px(camera, pt); text(g2, s2, x, y, 58, Math.min(ramp(f, fa, fa + 6), 1 - ramp(f, T.her4 - 10, T.her4)));
      }
    } }];
  },
};
