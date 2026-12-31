// Block Buddies: chunky game characters with simple black eyes, and the parts of their world. See STYLE.md for how to use them.
// Metres. A character faces +z, its own left is +x, its feet stand at root y. Everything is a pure function of the frame.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mats = new Map(), geos = new Map();
export const mat = (color, o = {}) => { const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...o })); return mats.get(k); };
export function box(w, h, d, color, pos = [0, 0, 0], r = 0.04, o) {
  const k = [w, h, d, r].join(); if (!geos.has(k)) geos.set(k, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
  const m = new THREE.Mesh(geos.get(k), mat(color, o)); m.position.set(...pos); m.castShadow = m.receiveShadow = true; return m;
}
// a lock of hair: a rounded box from y = 0 down to y = -1 that gets thinner toward its tip
const LOCK = new RoundedBoxGeometry(1, 1, 1, 4, 0.22).translate(0, -0.5, 0); { const p = LOCK.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.62 * Math.max(-1, p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } LOCK.computeVertexNormals(); }
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
export function canvasTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---- face: black oval eyes, thin brows and a small mouth carry the feeling. Drawn on a canvas, only when it changes.
const FACES = { // eye [width, height], brow [lift, tilt: + = angry, - = sad], mouth
  calm: { eye: [27, 44], brow: [0, 0], mouth: 'line' }, happy: { eye: [27, 45], brow: [-10, -0.05], mouth: 'smile' }, laugh: { eye: 'arc', brow: [-16, -0.08], mouth: 'grin' },
  sad: { eye: [26, 40], brow: [-6, -0.42], mouth: 'frown' }, scared: { eye: [33, 54], brow: [-28, -0.4], mouth: 'yell' }, brave: { eye: [27, 38], brow: [10, 0.32], mouth: 'line' },
  angry: { eye: [27, 34], brow: [16, 0.42], mouth: 'teeth' }, smug: { eye: [27, 25], brow: [4, 0.14], mouth: 'smirk' }, wow: { eye: [31, 52], brow: [-32, -0.08], mouth: 'o' }, talk: { eye: [27, 44], brow: [-8, -0.04], mouth: 'talk' } };
export const FACE_NAMES = Object.keys(FACES);
function drawFace(g, name, blink, brow, look, lashes, tear, mouth) {
  const f = FACES[name], W = 512, ink = '#15131a'; if (!f) throw new Error(`face "${name}" (have: ${FACE_NAMES.join(', ')})`); g.clearRect(0, 0, W, 478); g.lineCap = g.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const x = W / 2 + s * 92 + look[0] * 20, y = 226 + look[1] * 18; g.fillStyle = g.strokeStyle = ink;
    if (blink || f.eye === 'arc') { g.lineWidth = 15; g.beginPath(); if (blink) { g.moveTo(x - 28, y + 6); g.quadraticCurveTo(x, y + 18, x + 28, y + 6); } else { g.moveTo(x - 34, y + 16); g.quadraticCurveTo(x, y - 40, x + 34, y + 16); } g.stroke(); }
    else { const [w, h] = f.eye; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - w * 0.28 + look[0] * 5, y - h * 0.42, w * 0.36, h * 0.27, 0, 0, 7); g.fill(); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(x + w * 0.3, y + h * 0.45, w * 0.18, h * 0.12, 0, 0, 7); g.fill(); g.globalAlpha = 1;
      if (lashes) { g.lineWidth = 9; for (const k of [0, 1]) { g.beginPath(); g.moveTo(x + s * (w - 5 - k * 4), y - h * (0.35 + k * 0.32)); g.lineTo(x + s * (w + 17 - k * 5), y - h * (0.35 + k * 0.32) - 13); g.stroke(); } } }
    g.save(); g.translate(x + s * 3, y - 84 + f.brow[0]); g.rotate(s * -f.brow[1]); g.fillStyle = brow; g.beginPath(); g.moveTo(-s * 42, -10); g.lineTo(s * 40, -5); g.lineTo(s * 42, 3); g.lineTo(-s * 42, 10); g.closePath(); g.lineWidth = 7; g.strokeStyle = brow; g.fill(); g.stroke(); g.restore();
    if (tear) { g.fillStyle = 'rgba(150, 215, 255, 0.95)'; const ty = y + 52 + tear * 90; g.beginPath(); g.moveTo(x + s * 14, ty - 26); g.quadraticCurveTo(x + s * 14 + 19, ty + 8, x + s * 14, ty + 14); g.quadraticCurveTo(x + s * 14 - 19, ty + 8, x + s * 14, ty - 26); g.fill(); }
  }
  const x = W / 2 + look[0] * 14, y = 352 + look[1] * 8, dark = '#4a1420', line = (p) => { g.strokeStyle = ink; g.lineWidth = 12; g.beginPath(); p(); g.stroke(); };
  const hole = (path, teeth, ty) => { g.save(); g.beginPath(); path(); g.closePath(); g.fillStyle = dark; g.fill(); g.clip(); g.fillStyle = '#ffffff'; if (teeth) g.fillRect(x - 100, y - 70, 200, teeth); g.fillStyle = '#e8566f'; g.beginPath(); g.ellipse(x, ty, 40, 24, 0, 0, 7); g.fill(); g.restore(); };
  const M = { line: () => line(() => { g.moveTo(x - 30, y); g.lineTo(x + 30, y); }), smile: () => line(() => { g.moveTo(x - 46, y - 12); g.quadraticCurveTo(x, y + 30, x + 46, y - 12); }), frown: () => line(() => { g.moveTo(x - 38, y + 14); g.quadraticCurveTo(x, y - 20, x + 38, y + 14); }),
    smirk: () => line(() => { g.moveTo(x - 36, y + 6); g.quadraticCurveTo(x + 10, y + 16, x + 46, y - 18); }), o: () => hole(() => g.ellipse(x, y + 4, 22, 29, 0, 0, 7), 0, y + 34), talk: () => hole(() => g.roundRect(x - 36, y - 22, 72, 44, 21), 60, y + 26),
    grin: () => hole(() => { g.moveTo(x - 60, y - 26); g.lineTo(x + 60, y - 26); g.quadraticCurveTo(x + 48, y + 44, x, y + 44); g.quadraticCurveTo(x - 48, y + 44, x - 60, y - 26); }, 62, y + 44), yell: () => hole(() => g.roundRect(x - 42, y - 32, 84, 82, 34), 54, y + 50),
    teeth: () => { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(x - 48, y - 18, 96, 36, 12); g.fill(); g.lineWidth = 8; g.strokeStyle = ink; g.stroke(); g.beginPath(); g.moveTo(x - 48, y); g.lineTo(x + 48, y); for (const k of [-24, 0, 24]) { g.moveTo(x + k, y - 18); g.lineTo(x + k, y + 18); } g.lineWidth = 5; g.stroke(); } };
  M[mouth ?? f.mouth]();
}

const LEG = 0.44, ARM = 0.42, HX = 0.33, HY = 0.31, HZ = 0.3, HR = 0.17;
/** look: { skin, top, top2 (hems, pocket, cuffs), legs, shoes, hair, brow, style: 'spiky' | 'buns' | 'cap' | 'long', cap, patch (colour of the patches on worn clothes), scale (0.62-0.8: a child), pack (backpack), tee (open jacket over this shirt colour), emblem(g) (128 x 128 canvas) } */
export function createBuddy(parent, look) {
  const root = group(parent), hips = group(root, 0, LEG * 2, 0), spine = group(hips), neck = group(spine, 0, 0.84, 0), L = { skin: '#f0b98d', shoes: '#ffffff', ...look };
  // torso: hoodie with a hem, pocket, zip and collar
  spine.add(box(0.8, 0.82, 0.44, L.top, [0, 0.42, 0], 0.012), box(0.82, 0.12, 0.46, L.top2, [0, 0.07, 0], 0.012));
  if (L.tee) { spine.add(box(0.3, 0.74, 0.03, L.tee, [0, 0.42, 0.217], 0.01)); for (const s of [-1, 1]) spine.add(box(0.07, 0.76, 0.05, L.top2, [s * 0.18, 0.42, 0.222], 0.012)); } else spine.add(box(0.5, 0.24, 0.05, L.top2, [0, 0.27, 0.225], 0.012));
  spine.add(box(0.56, 0.14, 0.24, L.top2, [0, 0.8, -0.2], 0.012));
  for (const s of [-1, 1]) spine.add(box(0.035, 0.2, 0.03, '#ffffff', [s * (L.tee ? 0.18 : 0.1), 0.66, L.tee ? 0.25 : 0.232], 0.012), box(0.2, 0.1, 0.1, L.top2, [s * 0.17, 0.81, 0.19], 0.012));
  if (L.emblem) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshStandardMaterial({ map: canvasTexture(128, 128, L.emblem), transparent: true, roughness: 0.7 })); e.position.set(L.pack ? 0.165 : 0.2, L.pack ? 0.478 : 0.55, 0.2225); if (L.pack) e.scale.setScalar(0.72); spine.add(e); }
  if (L.pack) { spine.add(box(0.58, 0.6, 0.24, L.pack, [0, 0.44, -0.34], 0.012), box(0.42, 0.26, 0.1, '#ffffff', [0, 0.32, -0.47], 0.012), box(0.6, 0.18, 0.26, L.top2, [0, 0.68, -0.34], 0.012));
    for (const s of [-1, 1]) spine.add(box(0.09, 0.6, 0.03, L.pack, [s * 0.29, 0.52, 0.232], 0.012)); }
  // limbs: two blocks and a round joint, so a bent knee or elbow never opens
  const limb = (from, x, y, w, d, len, c1, c2, end) => {
    const a = group(from, x, y, 0), b = group(a, 0, -len, 0), j = new THREE.Mesh(new THREE.CylinderGeometry(d / 2 - 0.004, d / 2 - 0.004, w - 0.012, 20), mat(c1)); j.rotation.z = Math.PI / 2; j.castShadow = j.receiveShadow = true; b.add(j);
    a.add(box(w, len + 0.08, d, c1, [0, -len / 2 + 0.02, 0], 0.012)); b.add(box(w - 0.006, len - 0.08, d - 0.006, c2, [0, -len / 2 + 0.04, 0], 0.012)); end(b); return [a, b]; };
  root.scale.setScalar(L.scale ?? 1);
  const feet = [];
  const leg = (s) => limb(hips, s * 0.2, 0, 0.385, 0.4, LEG, L.legs, L.legs, (b) => { const f = group(b, 0, -LEG + 0.14, 0); feet.push(f); f.add(box(0.41, 0.18, 0.54, L.shoes, [0, -0.02, 0.06], 0.012), box(0.42, 0.06, 0.56, '#ffffff', [0, -0.11, 0.06], 0.012), box(0.2, 0.05, 0.12, L.top, [0, 0.07, 0.19], 0.012)); });
  const arm = (s) => limb(spine, s * 0.622, 0.68, 0.405, 0.408, ARM, L.top, L.top, (b) => b.add(box(0.425, 0.09, 0.428, L.top2, [0, -ARM + 0.13, 0], 0.012), box(0.393, 0.24, 0.396, L.skin, [0, -ARM - 0.0, 0], 0.012)));
  const legs = [leg(1), leg(-1)], arms = [arm(1), arm(-1)];
  if (L.patch) for (const [to, y, z, a, s] of [[arms[1][0], -0.2, 0.206, 0.14, 0.2], [legs[0][0], -0.3, 0.202, -0.1, 0.2]]) { const m = box(s, s, 0.03, L.patch, [0, y, z], 0.01); m.rotation.z = a; to.add(m);
    for (const k of [-1, 1]) for (const q of [-1, 1]) m.add(box(0.014, 0.05, 0.012, '#ffffff', [k * s * 0.28, q * s / 2, 0.014], 0.003)); }
  // head
  const head = group(neck, 0, 0.32, 0); head.add(box(HX * 2, HY * 2, HZ * 2, L.skin, [0, 0, 0], HR));
  // hair: a cap plus tapered locks [x, y, z, pitch, roll, width, length]; a lock hangs down from its root
  const H = L.hair, hb = (w, h, d, p, q = 0.09) => head.add(box(w, h, d, H, p, q)), lock = ([x, y, z, rx, rz, w = 0.2, l = 0.34]) => { const m = new THREE.Mesh(LOCK, mat(H)); m.scale.set(w, l, w * 0.8); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; head.add(m); };
  if (L.style !== 'cap') hb(0.71, 0.2, 0.66, [0, 0.26, -0.015]);
  if (L.style === 'spiky') { hb(0.71, 0.42, 0.2, [0, 0.12, -0.23]);
    [[-0.3, 0.33, 0.27, -0.25, -0.28, 0.2, 0.3], [-0.16, 0.37, 0.31, -0.28, -0.5, 0.22, 0.32], [0.03, 0.38, 0.32, -0.3, -0.75, 0.23, 0.36], [0.2, 0.37, 0.3, -0.25, 0.55, 0.2, 0.3], [0.33, 0.33, 0.24, -0.15, 0.12, 0.18, 0.34],
     [-0.35, 0.28, 0.08, 0, 0.02, 0.2, 0.38], [0.36, 0.28, 0.08, 0, -0.02, 0.2, 0.38], [-0.36, 0.26, -0.14, 0.1, 0, 0.22, 0.42], [0.36, 0.26, -0.14, 0.1, 0, 0.22, 0.42], [-0.2, 0.2, -0.34, 0.12, 0.05, 0.26, 0.46], [0.05, 0.2, -0.36, 0.14, 0, 0.28, 0.48], [0.25, 0.2, -0.33, 0.12, -0.05, 0.24, 0.44]].forEach(lock);
    [[-0.2, 0.3, 0.1, 0.3, 2.75, 0.26, 0.28], [0.02, 0.32, 0.12, 0.5, 3.3, 0.28, 0.32], [0.22, 0.3, 0.06, 0.3, 3.65, 0.25, 0.27], [-0.1, 0.3, -0.14, -0.4, 2.95, 0.28, 0.27], [0.14, 0.3, -0.16, -0.5, 3.35, 0.28, 0.28]].forEach(lock); }
  if (L.style === 'buns') { hb(0.72, 0.62, 0.2, [0, 0.0, -0.24]); for (const s of [-1, 1]) { hb(0.29, 0.28, 0.29, [s * 0.27, 0.47, -0.08], 0.12); head.add(box(0.21, 0.07, 0.21, L.top2, [s * 0.235, 0.36, -0.07], 0.03)); }
    [[-0.27, 0.34, 0.3, -0.2, -0.12, 0.22, 0.3], [-0.08, 0.37, 0.32, -0.26, -0.3, 0.23, 0.26], [0.12, 0.37, 0.32, -0.26, 0.25, 0.23, 0.26], [0.28, 0.34, 0.29, -0.2, 0.12, 0.22, 0.32], [-0.36, 0.27, 0.1, 0, 0, 0.2, 0.62], [0.36, 0.27, 0.1, 0, 0, 0.2, 0.62], [-0.36, 0.25, -0.1, 0, 0, 0.26, 0.66], [0.36, 0.25, -0.1, 0, 0, 0.26, 0.66]].forEach(lock); }
  if (L.style === 'long') { hb(0.74, 1.0, 0.2, [0, -0.16, -0.25]);
    [[-0.24, 0.36, 0.3, -0.2, -0.35, 0.26, 0.34], [-0.02, 0.38, 0.32, -0.26, -0.7, 0.24, 0.34], [0.24, 0.36, 0.3, -0.2, 0.3, 0.26, 0.36], [-0.37, 0.28, 0.1, 0, 0, 0.2, 0.95], [0.37, 0.28, 0.1, 0, 0, 0.2, 0.95], [-0.36, 0.26, -0.12, 0, 0, 0.28, 1.1], [0.36, 0.26, -0.12, 0, 0, 0.28, 1.1]].forEach(lock); }
  if (L.style === 'cap') { hb(0.7, 0.34, 0.2, [0, 0.0, -0.22]); [[-0.35, 0.14, 0.06, 0, 0, 0.16, 0.24], [0.35, 0.14, 0.06, 0, 0, 0.16, 0.24]].forEach(lock); head.add(box(0.74, 0.27, 0.68, L.cap, [0, 0.31, -0.01], 0.12), box(0.56, 0.06, 0.34, L.cap, [0, 0.235, 0.42], 0.03), box(0.1, 0.05, 0.1, '#ffffff', [0, 0.45, -0.01], 0.02)); }
  const fc = document.createElement('canvas'); fc.width = 512; fc.height = 478; const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
  const fg = new THREE.PlaneGeometry(0.6, 0.56, 24, 24), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const a = Math.max(0, Math.abs(fp.getX(i)) - HX + HR), b = Math.max(0, Math.abs(fp.getY(i)) - HY + HR); fp.setZ(i, HZ - HR + Math.sqrt(Math.max(0, HR * HR - a * a - b * b)) + 0.003); } fg.computeVertexNormals();
  const face = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); face.receiveShadow = true; head.add(face);
  let shown = '';
  const buddy = { root, head, hips, arms, legs,
    /** puts a hand on a world point (call after pose): the elbow bends as far as needed; a point out of reach gets a straight arm; roll turns the elbow round the line shoulder - hand (0 = below, Math.PI = above) */
    touch(i, target, roll = 0) { const [a, b] = arms[i], t = spine.worldToLocal(target.clone()).sub(a.position), l2 = ARM + 0.06, d = Math.min(t.length(), (ARM + l2) * 0.999), e = Math.acos(Math.max(-1, Math.min(1, (d * d - ARM * ARM - l2 * l2) / (2 * ARM * l2))));
      a.quaternion.setFromUnitVectors(new THREE.Vector3(0, -ARM - l2 * Math.cos(e), l2 * Math.sin(e)).normalize(), t.normalize()); if (roll) a.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(t, roll)); b.rotation.x = -e; root.updateMatrixWorld(true); return buddy; },
    /** world position of a hand: 0 = left (+x side), 1 = right */ hand: (i) => arms[i][1].localToWorld(new THREE.Vector3(0, -ARM - 0.06, 0)),
    /** p: { at, yaw, lift (feet above the ground), hip: [pitch, yaw, roll], spine, head: [pitch, yaw, roll], armL / armR: [forward, out, elbow, twist], legL / legR: [forward, out, knee], face (FACE_NAMES), look: [x, y], mouth (another mouth on the same face: talk, o, yell, line), blink, tear: 0..1, flat: false in the air, or [left, right] } ; L = the character's own left (+x) */
    pose(p) {
      root.position.set(...(p.at ?? [0, 0, 0])); root.rotation.y = p.yaw ?? 0; hips.rotation.set(...(p.hip ?? [0, 0, 0])); spine.rotation.set(...(p.spine ?? [0, 0, 0])); neck.rotation.set(...(p.head ?? [0, 0, 0]));
      [p.armL ?? [0, 0.06, 0.1], p.armR ?? [0, 0.06, 0.1]].forEach(([f, out, el, tw = 0], i) => { const s = i ? -1 : 1; arms[i][0].rotation.set(-f, s * tw, s * out, 'XZY'); arms[i][1].rotation.x = -el; });
      [p.legL ?? [0, 0, 0], p.legR ?? [0, 0, 0]].forEach(([f, out, kn], i) => { const s = i ? -1 : 1; legs[i][0].rotation.set(-f, 0, s * out, 'XZY'); legs[i][1].rotation.x = kn; });
      root.updateMatrixWorld(true); const q = new THREE.Quaternion(), rq = root.getWorldQuaternion(new THREE.Quaternion());   // on the ground the soles are flat; in the air (flat: false) they follow the shin
      feet.forEach((f, i) => { f.quaternion.identity(); if ((Array.isArray(p.flat) ? p.flat[i] : p.flat) !== false) f.quaternion.copy(f.parent.getWorldQuaternion(q).invert().multiply(rq)); });
      hips.position.y = LEG * 2; root.updateMatrixWorld(true);   // the lowest sole stands on the ground
      const b = new THREE.Box3(), low = Math.min(...legs.map((l) => b.setFromObject(l[1], true).min.y)); hips.position.y += (root.position.y + (p.lift ?? 0) - low) / root.scale.y;
      const look = (p.look ?? [0, 0]).map((v) => Math.round(v * 8) / 8), tear = Math.round((p.tear ?? 0) * 20) / 20, key = [p.face ?? 'happy', !!p.blink, look, tear, p.mouth].join(); if (key !== shown) { shown = key; drawFace(fc.getContext('2d'), p.face ?? 'happy', p.blink, L.brow ?? H, look, L.style === 'buns' || L.style === 'long', tear, p.mouth); ft.needsUpdate = true; }
      root.updateMatrixWorld(true); return buddy;
    } };
  return buddy;
}

// ---- motion: poses are plain objects, so they can be mixed
const lerp = (a, b, u) => a + (b - a) * u, REST = { hip: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], armL: [0, 0.06, 0.1, 0], armR: [0, 0.06, 0.1, 0], legL: [0, 0, 0], legR: [0, 0, 0] };
export const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** a -> b, u 0..1: joints, lift, yaw and at glide; face, look and flat switch at the middle */
export function mixPose(a, b, u) { const o = u < 0.5 ? { ...a } : { ...b }; for (const k in REST) o[k] = REST[k].map((r, i) => lerp((a[k] ?? REST[k])[i] ?? r, (b[k] ?? REST[k])[i] ?? r, u)); for (const k of ['lift', 'yaw']) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, u); if (a.at && b.at) o.at = a.at.map((v, i) => lerp(v, b.at[i], u)); return o; }
/** run cycle: phase in radians, about 2.6 m per full turn */
export function run(phase, power = 1) { const s = Math.sin(phase), c = Math.cos(phase), leg = (a, b) => [0.15 + 0.95 * a * power, 0.02, 0.25 + 1.25 * Math.max(0, b) * power], arm = (a) => [0.1 + 1.0 * a * power, 0.14, 1.45, 0];
  return { hip: [0.2 * power, 0.12 * s, 0], spine: [0.06, -0.26 * s, 0], head: [-0.16, 0.12 * s, 0], legL: leg(s, c), legR: leg(-s, -c), armL: arm(-s), armR: arm(s), lift: 0.13 * power * Math.abs(s), flat: false }; }
/** the top of a jump: one knee up, arms thrown wide */
export const JUMP = { hip: [0.2, 0, 0.04], spine: [0.08, 0.12, 0], head: [-0.16, 0, 0], armL: [2.4, 0.5, 0.3, 0], armR: [2.1, 0.85, 0.45, 0], legL: [1.3, 0.05, 0.8], legR: [-0.7, 0.05, 0.95], flat: false };
/** breathing for someone who stands; seed keeps two people out of step */
export const idle = (t, seed = 0) => { const b = Math.sin(t * 2.4 + seed); return { spine: [0.015 * b, 0, 0], head: [-0.02 * b, 0.05 * Math.sin(t * 0.9 + seed), 0], armL: [0.04 * b, 0.1, 0.18, 0], armR: [0.04 * b, 0.1, 0.18, 0], legL: [0, 0.05, 0], legR: [0, 0.05, 0] }; };
export const blinks = (f, seed = 0) => (f + seed * 37) % 101 < 4;

// ---- light: createPhoto (kit/photo.js) gives the lens; a mood steers its key, its rim and the air
const MOODS = {
  night: { from: [-6, 9, 8], key: '#ccd4ff', power: 1.9, rim: 1.5, rimColor: '#a9b8ff', env: 0.48, hemi: 0.65, ground: '#8f94c4', fog: ['#2b3a70', 14, 70], exposure: 1.05 },
  day: { from: [6, 10, 9], key: '#fffaf0', power: 2.8, rim: 0.9, rimColor: '#d5ecff', env: 0.74, hemi: 0.7, ground: '#cfe0c4', fog: ['#a9dcff', 30, 130], exposure: 1.0 },
  dusk: { from: [-8, 6, 7], key: '#ffe0bd', power: 2.7, rim: 1.5, rimColor: '#ffb3c4', env: 0.58, hemi: 0.65, ground: '#b9a6c8', fog: ['#f0b6a4', 24, 110], exposure: 1.02 },
  lava: { from: [-8, 11, -2], key: '#fff3e0', power: 2.9, rim: 1.0, rimColor: '#ffc79a', env: 0.72, hemi: 0.95, ground: '#ffd9bd', fog: ['#b9dcf5', 20, 90], exposure: 1.0 } };
export function createLight({ scene }, area = 8) { const [key, rim] = scene.children.filter((o) => o.isDirectionalLight), hemi = new THREE.HemisphereLight('#dff0ff', '#ffffff', 0.5), fog = scene.fog = new THREE.Fog('#ffffff', 30, 130); scene.add(hemi);
  Object.assign(key.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.5, far: 60 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.mapSize.set(4096, 4096); key.shadow.normalBias = 0.025;
  return (name, photo, [x, y, z] = [0, 1, 0]) => { const m = MOODS[name], [a, b, c] = m.from; key.color.set(m.key); key.intensity = m.power; key.position.set(x + a, y + b, z + c); key.target.position.set(x, y, z); rim.color.set(m.rimColor); rim.intensity = m.rim; rim.position.set(x - a, y + b * 0.7, z - c); rim.target.position.set(x, y, z);
    scene.environmentIntensity = m.env; hemi.intensity = m.hemi; hemi.groundColor.set(m.ground); fog.color.set(m.fog[0]); fog.near = m.fog[1]; fog.far = m.fog[2]; photo.exposure = m.exposure; }; }

// ---- world parts
export function sky(parent, top, mid, low) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(low) } },
    vertexShader: 'varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 a, b, c; varying vec3 p; void main() { float h = normalize(p).y; gl_FragColor = vec4(h > 0.0 ? mix(b, a, smoothstep(0.0, 0.55, h)) : mix(b, c, smoothstep(0.0, -0.15, h)), 1.0); }' })); m.userData.noSolid = true; parent.add(m);
}
export function cloud(parent, x, y, z, s = 1, color = '#ffffff') { const g = group(parent, x, y, z); g.scale.setScalar(s);
  for (const [w, h, d, px, py] of [[5, 1.2, 2.4, 0, 0], [2.8, 1.4, 2, -0.6, 0.9], [2, 1, 1.8, 1.4, 0.7], [1.8, 0.8, 1.6, -2.6, 0.1]]) { const m = box(w, h, d, color, [px, py, 0], 0.3, { emissive: color, emissiveIntensity: 0.6 }); m.castShadow = false; g.add(m); } }
/** rain: call the returned function every frame with the time and the middle of the action */
export function rain(parent, area = 16, n = 1100) { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.5, 0.014), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.42, depthWrite: false }), n), o = new THREE.Matrix4(); m.frustumCulled = false; m.renderOrder = 1; m.userData.noSolid = true; parent.add(m); // after the faces, always in the same order
  return (t, [x, y, z] = [0, 0, 0]) => { for (let i = 0; i < n; i++) m.setMatrixAt(i, o.makeTranslation(x + ((i * 0.75488) % 1 - 0.5) * area, y + 9 - (i * 0.41421 * 9 + t * (15 + i % 5)) % 9, z + ((i * 0.56984) % 1 - 0.5) * area)); m.instanceMatrix.needsUpdate = true; return m; }; }
export function tree(parent, x, z, s = 1, c = ['#3fae49', '#56c457', '#74d765']) { const g = group(parent, x, 0, z); g.scale.setScalar(s); g.add(box(0.42, 1.5, 0.42, '#8a5a35', [0, 0.75, 0], 0.02), box(2.3, 1.05, 2.3, c[0], [0, 1.9, 0], 0.02), box(1.75, 0.9, 1.75, c[1], [0, 2.75, 0], 0.02), box(1.05, 0.7, 1.05, c[2], [0, 3.45, 0], 0.02)); return g; }
export function checker(w, d, a, b, cell) { const t = canvasTexture(64, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 64, 64); g.fillStyle = b; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.repeat.set(w / cell / 2, d / cell / 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }
export function sign(text, w, h, bg, fg = '#ffffff') { const g = new THREE.Group(); g.add(box(w, h, 0.14, bg, [0, 0, 0], 0.06));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.06), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, map: canvasTexture(1024, Math.round(1024 * h / w), (c, W, H) => { c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = H * 0.72; do c.font = `900 ${s -= 4}px "Arial Black"`; while (c.measureText(text).width > W * 0.9); c.fillText(text, W / 2, H * 0.53); }) })); m.position.z = 0.075; g.add(m); return g; }
export const lavaMaterial = () => new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { vec4 w = modelMatrix * vec4(position, 1.0); u = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float time; varying vec2 u; vec2 r(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  vec2 cell(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = 0.5 + 0.42 * sin(time * 0.7 + 6.283 * r(i + g)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }
  void main() { vec2 c = cell(u * 0.62 + 0.15 * sin(u.yx * 1.3 + time * 0.4)); float e = c.y - c.x; vec3 col = mix(vec3(1.0, 0.62, 0.06), vec3(1.0, 0.27, 0.01), smoothstep(0.02, 0.16, e)); col = mix(col, vec3(0.62, 0.035, 0.004), smoothstep(0.16, 0.6, e)); gl_FragColor = vec4(col, 1.0); }` });
