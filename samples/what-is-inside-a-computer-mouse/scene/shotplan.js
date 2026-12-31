// "What is inside a computer mouse" - exploded view on a light-grey studio sweep.
//   0 "This mouse just split into pieces ... tiny camera inside it."  studio: the floating mouse splits into parts, labels; CAMERA CHIP glows
//   1 "On a mouse pad, the cursor moves."                             desk: mouse on the fabric pad, the cursor glides on the screen
//   2 "On clear glass, the cursor moves badly, or not at all."         same desk: glass slides in for the pad; the cursor jitters, then stops
//   3 "The camera takes more than 1000 pictures a second ..."          cutaway: LED light -> pad -> lens -> chip; pictures stream out, BEFORE / NOW compare
//   4 "Clear glass has almost no marks, so the pictures do not change." same cutaway on glass: two grey pictures, "=" NO CHANGE
//   5 "So we put paper under the mouse."                               desk again: paper slides under the mouse, the cursor moves again
//   6 "But some mice need no paper on glass."                          a second (graphite) mouse on bare glass, its cursor moves
//   7 "Their camera sees dust and tiny scratches on the glass."         push in on the glass: dust and scratches, camera-view picture; back to the exploded studio shot
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
import { hash, sm, up, hump, addLights, makeSweep, makeBlob, makeMouse, makePad, makeGlass, makePaper, makeScreen,
  padPic, glassPic, dustPic, MARK, project, label, text, arrow, tile, INK, GREEN, RED } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 1.0 });
const F = caps.frames, w = (x, n = 0) => wordFrame(caps, x, n);
const T = { split: w('split'), pieces: w('pieces'), camera0: w('camera', 0), on1: w('On', 0), pad: w('pad'), cursor: w('cursor', 0),
  on2: w('On', 1), glassA: w('glass', 0), badly: w('badly'), notAll: w('not', 0), the3: w('The', 2), takes: w('takes'), k1000: w('1000'),
  compares: w('compares'), before: w('before'), clearB: w('Clear', 1), marks: w('marks'), pics2: w('pictures', 1), change: w('change'),
  so: w('So', 1), paper: w('paper', 0), but: w('But'), mice: w('mice'), their: w('Their'), camera2: w('camera', 2), dust: w('dust'), scratches: w('scratches') };
const BACK = T.scratches + 17;   // bookend dissolve back to the exploded studio shot

// ---- camera: slow turntable moves in every shot; a change of place is a dissolve on a sentence start
const STUDIO = [0, 1.04, 0], DESK = [0, 0.15, 0.1], CUT = [0, 0.13, 0.05], DUST = [0.75, 0.03, 0.35];
const cam = cameraPath({ pos: [1.8, 2.2, 4.0], look: STUDIO, fov: 34, set: 'studio' });
cam.orbit(T.on1, { deg: 22, target: STUDIO, factor: 0.94 })
  .dissolve(10, { pos: [1.5, 2.2, 4.9], look: DESK, fov: 42, set: 'desk' })
  .orbit(T.the3 - T.on1, { deg: -14, target: DESK, factor: 0.95 })
  // cutaway: long lens from 3+ m, so nothing sits right in front of the camera
  .dissolve(10, { pos: [3.2, 1.2, 2.8], look: CUT, fov: 22, set: 'cut' })
  .pushIn(T.clearB - T.the3, { target: CUT, factor: 0.72 })
  .orbit(T.so - T.clearB, { deg: 14, target: CUT })
  .dissolve(10, { pos: [-1.4, 2.2, 4.9], look: DESK, fov: 42, set: 'desk' })
  .orbit(T.but - T.so, { deg: 10, target: DESK, factor: 0.97 })
  .dissolve(10, { pos: [1.5, 2.2, 4.9], look: DESK, fov: 42, set: 'glass' })
  .orbit(T.their - T.but, { deg: -10, target: DESK })
  .pushIn(BACK - T.their, { target: DUST, factor: 0.25 })
  .dissolve(12, { pos: [1.2, 2.25, 4.25], look: STUDIO, fov: 34, set: 'studio' })
  .orbit(F - BACK, { deg: 10, target: STUDIO, factor: 0.97 });

// mouse motion on the desk (x, z, yaw) and the cursor it drives on the 512x320 screen picture
const motion = (f, amp = 1) => { const k = amp * up(f, T.pad, 25); return [0.3 * k * Math.sin(0.055 * f), 0.13 * k * Math.sin(0.083 * f + 1), 0.15 * k * Math.sin(0.04 * f)]; };
const follow = (f, amp = 1) => { const [x, z] = motion(f, amp); return [256 + x * 560, 165 + z * 560]; };
const PAPER_OK = T.paper + 22;
const bad = (f) => { const fs = Math.floor(f / 7) * 7, p = follow(fs); return [256 + (p[0] - 256) * 0.35 + 7 * (hash(fs, 1) - 0.5), 165 + (p[1] - 165) * 0.35 + 7 * (hash(fs, 2) - 0.5)]; };
const deskCursor = (f) => {
  if (f < T.glassA + 6) return follow(f);
  const frozen = bad(T.notAll - 1);
  if (f >= PAPER_OK) { const k = up(f, PAPER_OK, 10), p = follow(f); return [frozen[0] + (p[0] - frozen[0]) * k, frozen[1] + (p[1] - frozen[1]) * k]; }
  return f < T.notAll ? bad(f) : frozen;
};
const fade = (f, from, n = 8) => up(f, from, n);

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, sets: {}, payoff: BACK + 10,
  async build(ctx) {
    const { scene, renderer, sets } = ctx;
    addLights(scene, renderer);
    const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
    const group = (name) => { const g = new THREE.Group(); g.name = name; g.add(makeSweep()); sets[name] = g; scene.add(g); return g; };

    // studio: the floating mouse
    const studio = group('studio'), m0 = makeMouse(), blob0 = makeBlob(1.2, 1.6); studio.add(m0.group, blob0); blob0.position.y = 0.002;
    // desk: pad / glass / paper, the screen
    const desk = group('desk'), m1 = makeMouse(), pad = makePad(), glass = makeGlass(), paper = makePaper(), scr1 = makeScreen(), blob1 = makeBlob(0.8, 1.3);
    scr1.group.position.set(0, 0, -2.2); desk.add(m1.group, pad, glass, paper, scr1.group, blob1);
    // cutaway: see-through mouse over pad / glass, the light path LED -> surface -> lens -> chip
    const cut = group('cut'), m2 = makeMouse(), pad2 = makePad(), glass2 = makeGlass(), blob2 = makeBlob(0.8, 1.3); cut.add(m2.group, pad2, glass2, blob2); m2.ghost(1);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#ff3b2a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    const beam = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.6, A.distanceTo(B), 16, 1, true), beamMat);
      m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.userData.noCast = true; m2.group.add(m); return m; };
    beam([0.13, 0.09, -0.03], [0, 0.0, 0.05], 0.012); beam([0, 0.0, 0.05], [0, 0.11, 0.05], 0.02);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ color: '#ff4a35', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    spot.rotation.x = -Math.PI / 2; spot.position.set(0, 0.032, 0.05); spot.userData.noCast = true; cut.add(spot);
    // glass: a second, graphite mouse on bare glass; dust and scratches on the glass
    const gl2 = group('glass'), m3 = makeMouse({ shell: '#5b6068', base: '#3e4248' }), glass3 = makeGlass(3.2, 2.4), scr3 = makeScreen(), blob3 = makeBlob(0.8, 1.3);
    scr3.group.position.set(0, 0, -2.2); gl2.add(m3.group, glass3, scr3.group, blob3); glass3.position.y = 0.015;
    const N = 220, dust = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#6f6a63', roughness: 0.9 }), N), mx = new THREE.Matrix4();
    dust.name = 'dust'; dust.userData.noCast = true;
    for (let i = 0; i < N; i++) { const near = i < 150, r = near ? 0.55 * Math.sqrt(hash(i, 40)) : 1.4 * hash(i, 40), a = hash(i, 41) * 6.283, s = 0.003 + 0.006 * hash(i, 42) * hash(i, 43);
      const x = near ? DUST[0] + r * Math.cos(a) : 1.5 * (hash(i, 44) - 0.5) * 2, z = near ? DUST[2] + r * Math.sin(a) * 0.8 : (hash(i, 45) - 0.5) * 2.2;
      mx.compose(new THREE.Vector3(x, 0.03 + s * 0.6, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.6, s)); dust.setMatrixAt(i, mx); }
    const DUST_PT = new THREE.Vector3(DUST[0] - 0.06, 0.035, DUST[2] + 0.04);   // one bigger speck, the label's anchor
    const speck = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), dust.material); speck.position.copy(DUST_PT); speck.scale.y = 0.6;
    const scrMat = new THREE.MeshStandardMaterial({ color: '#f4f7f9', roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.25 });
    for (let i = 0; i < 14; i++) { const l = 0.15 + 0.35 * hash(i, 50), s = new THREE.Mesh(new THREE.BoxGeometry(l, 0.002, 0.004), scrMat);
      s.position.set(DUST[0] + (hash(i, 51) - 0.5) * 0.9, 0.031, DUST[2] + (hash(i, 52) - 0.5) * 0.7); s.rotation.y = hash(i, 53) * 3.14; s.userData.noCast = true; gl2.add(s); }
    const SCR_PT = new THREE.Vector3(DUST[0] + 0.2, 0.031, DUST[2] - 0.12);
    const scratch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.003, 0.006), scrMat); scratch.position.copy(SCR_PT); scratch.rotation.y = 0.5; scratch.userData.noCast = true;
    gl2.add(dust, speck, scratch);

    scene.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noCast; o.receiveShadow = true; } });
    m2.ghost(1);

    const g = ctx.overlay.getContext('2d'), v = new THREE.Vector3();
    const place = (m, f, amp, y = 0.03) => { const [x, z, yaw] = motion(f, amp); m.group.position.set(x, y, z); m.group.rotation.y = yaw; return [x, z]; };
    const chipGlow = (M, f, on) => { M.chip.emissiveIntensity = on * (0.9 + 0.5 * Math.sin(f * 0.25)); };

    const LABELS = [['buttonL', 'Buttons', -1], ['shell', 'Shell', 1], ['wheel', 'Scroll wheel', -1], ['board', 'Circuit board', 1], ['led', 'Red LED', 1], ['lens', 'Lens', -1], ['base', 'Base', -1]];
    const studioUpdate = (f, camera) => {
      const end = f > T.on1 + 20, e = end ? 1 : up(f, T.split, 50);
      m0.group.position.y = 1.0 + 0.025 * Math.sin(f * 0.05); m0.setExplode(e);
      blob0.material.opacity = 0.28 - 0.08 * e; blob0.scale.setScalar(1 + 0.25 * e);
      const hi = end ? 1 : up(f, T.camera0 - 4, 8); chipGlow(m0.M, f, hi);
      LABELS.forEach(([n, s, side], i) => label(g, camera, m0.anchor(n, v), s, side, end ? 1 : fade(f, T.split + 32 + i * 5)));
      label(g, camera, m0.anchor('chip', v), 'Camera chip', -1, hi, { hi: true, dy: -10 });
    };

    const deskUpdate = (f) => {
      const swap = up(f, T.on2 + 2, 22), paperIn = f > T.so ? up(f, T.paper - 6, 24) : 0;
      pad.position.x = 3.4 * swap; pad.visible = swap < 1; pad.position.y = 0.015;
      glass.position.set(-3.4 * (1 - swap), 0.015, 0); glass.visible = swap > 0;
      paper.position.set(0, 0.033, 2.6 * (1 - paperIn)); paper.visible = paperIn > 0;
      const lift = 0.14 * (hump(f, T.on2 - 2, 32) + hump(f, T.paper - 10, 34));
      const [x, z] = place(m1, f, 1, 0.03 + 0.006 * (paperIn > 0.6 ? 1 : 0) + lift);
      blob1.position.set(x, 0.037, z); blob1.material.opacity = 0.35 / (1 + 8 * lift);
      scr1.draw(...deskCursor(f));
    };

    const cutUpdate = (f, camera) => {
      const swap = up(f, T.clearB + 4, 20);
      pad2.position.set(3 * swap, 0.015, 0); pad2.visible = swap < 1; glass2.position.set(-3 * (1 - swap), 0.015, 0); glass2.visible = swap > 0;
      m2.group.position.set(0.04 * Math.sin(f * 0.03), 0.03, 0); chipGlow(m2.M, f, 1); blob2.position.set(m2.group.position.x, 0.034, 0);
      beamMat.opacity = 0.4 + 0.25 * hash(f, 3); spot.position.x = m2.group.position.x; spot.material.opacity = 0.8 - 0.5 * swap;
      label(g, camera, m2.anchor('chip', v), 'Camera chip', -1, fade(f, T.the3 + 6), { hi: true });
      label(g, camera, m2.anchor('led', v), 'Red LED', 1, fade(f, T.the3 + 14));
      label(g, camera, m2.anchor('lens', v), 'Lens', 1, fade(f, T.the3 + 20), { dy: 40 });
      label(g, camera, v.set(m2.group.position.x - 0.1, 0.03, 0.3), 'Almost no marks', -1, fade(f, T.marks - 4) * (1 - fade(f, T.so - 10)), { dy: 60 });
      // pictures stream out of the chip, 1000+ a second
      const chip = project(m2.anchor('chip', v), camera), sA = fade(f, T.takes) * (1 - fade(f, T.compares - 6));
      if (sA > 0.01) {
        const sp = 46, base = (f - T.takes) * sp;
        for (let j = 0; j < 9; j++) { const x = 1100 - ((base + j * 150) % 1350); tile(g, padPic, 140 + ((j + Math.floor(base / 1350) * 9) * 9) % 200, 150, x, 330, 120, sA); }
        g.save(); g.globalAlpha = sA; g.strokeStyle = INK; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(chip.x, chip.y); g.lineTo(540, 480); g.stroke(); g.restore();
        text(g, '1000+ pictures every second', 540, 270, { size: 34, alpha: sA * fade(f, T.k1000 - 3) });
      }
      // compare each picture with the one before
      const cA = fade(f, T.compares - 4), onGlass = f >= T.clearB + 12, S = 300, Lx = 90, Rx = 690, Y = 260, d = [Math.floor(f / 6) % 2 ? 26 : 34, 12];
      if (cA > 0.01) {
        const src = onGlass ? glassPic : padPic, o = [MARK[0] - 100, MARK[1] - 100];
        text(g, 'BEFORE', Lx + S / 2, Y - 34, { size: 28, alpha: cA }); text(g, 'NOW', Rx + S / 2, Y - 34, { size: 28, alpha: cA });
        tile(g, src, o[0], o[1], Lx, Y, S, cA); tile(g, src, onGlass ? o[0] : o[0] + d[0], onGlass ? o[1] : o[1] + d[1], Rx, Y, S, cA);
        if (!onGlass) {
          const k = S / 200, p0 = [Lx + 100 * k, Y + 100 * k], p1 = [Rx + (100 - d[0]) * k, Y + (100 - d[1]) * k];
          g.save(); g.globalAlpha = cA; g.strokeStyle = GREEN; g.lineWidth = 3; for (const p of [p0, p1]) { g.beginPath(); g.arc(p[0], p[1], 26, 0, 7); g.stroke(); } g.restore();
          arrow(g, Rx + 100 * k, Y + 100 * k, p1[0] + 18, p1[1] + 6, { color: GREEN, width: 3, head: 14, alpha: cA });
          arrow(g, Lx + S + 20, Y + S / 2, Rx - 20, Y + S / 2, { alpha: cA });
          text(g, 'compare', 540, Y + S / 2 - 34, { size: 26, weight: 500, alpha: cA });
          text(g, 'marks moved = mouse moved', 540, Y + S + 50, { size: 30, color: GREEN, alpha: cA * fade(f, T.before - 6) });
        } else {
          text(g, '=', 540, Y + S / 2, { size: 90, weight: 700, alpha: cA });
          text(g, 'NO CHANGE', 540, Y + S + 50, { size: 38, weight: 700, color: RED, alpha: fade(f, T.pics2) });
        }
      }
    };

    const glassUpdate = (f, camera) => {
      const [x, z] = place(m3, f, 0.66); blob3.position.set(x, 0.032, z); chipGlow(m3.M, f, 0);
      scr3.draw(...follow(f, 0.66));
      const vA = fade(f, T.camera2 - 4), [mx0, mz0] = motion(f, 0.66), S = 340;
      if (vA > 0.01) {
        tile(g, dustPic, 200 + mx0 * 300, 200 + mz0 * 300, 540 - S / 2, 230, S, vA);
        text(g, 'WHAT THE CAMERA SEES', 540, 196, { size: 28, alpha: vA });
      }
      label(g, camera, DUST_PT, 'Dust', -1, fade(f, T.dust - 3), { hi: true, dy: 40 });
      label(g, camera, SCR_PT, 'Scratches', 1, fade(f, T.scratches - 3), { hi: true, dy: 40 });
    };

    return [{ name: 'mouse story', update(t, frame, camera, set) {
      const f = frame;
      if (set === 'studio') studioUpdate(f, camera); else if (set === 'desk') deskUpdate(f); else if (set === 'cut') cutUpdate(f, camera); else if (set === 'glass') glassUpdate(f, camera);
    } }];
  },
};
