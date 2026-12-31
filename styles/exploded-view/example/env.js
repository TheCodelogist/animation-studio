// Exploded-view studio: light-grey sweep, soft even light, a white optical mouse rig whose parts slide apart along their own axes,
// props (fabric pad, glass sheet, paper, small screen) and the 2D overlay helpers (leader-line labels, arrows, sensor-picture tiles).
import * as THREE from 'three';

export const hash = (a, b = 0, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const up = (f, from, n) => sm((f - from) / n);
export const hump = (f, from, n) => (f > from && f < from + n ? Math.sin(Math.PI * (f - from) / n) : 0);

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const tex = (c, rep = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t; };

// ---------- studio ----------
export function addLights(scene, renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  scene.background = new THREE.Color('#dcdde0');
  const key = new THREE.DirectionalLight('#ffffff', 2.1); key.position.set(2.5, 7, 4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 20 });
  const fill = new THREE.DirectionalLight('#eef3ff', 0.7); fill.position.set(-4, 3, 2);
  const rim = new THREE.DirectionalLight('#ffffff', 0.5); rim.position.set(0, 4, -5);
  scene.add(key, fill, rim, new THREE.HemisphereLight('#ffffff', '#b9bcc0', 1.25));
}

// seamless sweep: floor from z=+7 curving up into a back wall at z=-5
export function makeSweep() {
  const g = new THREE.PlaneGeometry(24, 1, 1, 60), p = g.attributes.position, uv = g.attributes.uv, R = 2.5, F = 9, A = Math.PI / 2 * R, L = F + A + 9;
  for (let i = 0; i < p.count; i++) {
    const d = (1 - uv.getY(i)) * L; let y, z;
    if (d < F) { z = 7 - d; y = 0; } else if (d < F + A) { const a = (d - F) / R; z = 7 - F - R * Math.sin(a); y = R - R * Math.cos(a); } else { z = 7 - F - R; y = R + (d - F - A); }
    p.setXYZ(i, p.getX(i), y, z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#e2e3e5', roughness: 0.95, side: THREE.DoubleSide }));
  m.receiveShadow = true; m.userData.noCast = true; m.userData.noSolid = true; m.name = 'sweep';
  return m;
}

const blobTex = tex(canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));
export function makeBlob(w, l) {   // soft contact shadow
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: blobTex, color: '#000', transparent: true, opacity: 0.3, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.userData.noCast = true; m.renderOrder = 1; return m;
}

// ---------- the mouse ----------
const PLASTIC = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
export const metal = () => new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 0.9, roughness: 0.32 });

// parts slide apart along their own axes; stagger order = top first. setExplode(e) 0 = assembled, 1 = fully apart
export function makeMouse({ shell: shellColor = '#f3f3f0', base: baseColor = '#d9dad7' } = {}) {
  const group = new THREE.Group(), parts = {}, M = { shell: PLASTIC(shellColor), base: PLASTIC(baseColor), rubber: new THREE.MeshStandardMaterial({ color: '#34363a', roughness: 0.85 }),
    metal: metal(), board: new THREE.MeshStandardMaterial({ color: '#1f7d43', roughness: 0.6 }), black: new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.4 }),
    gold: new THREE.MeshStandardMaterial({ color: '#c9a43a', metalness: 0.8, roughness: 0.35 }),
    led: new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2a1a', emissiveIntensity: 1.2 }),
    lens: new THREE.MeshStandardMaterial({ color: '#bfe3f0', roughness: 0.05, transparent: true, opacity: 0.65 }),
    chip: new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.4, emissive: '#38e07a', emissiveIntensity: 0 }) };
  const part = (name, rest, off) => { const p = new THREE.Group(); p.name = name; p.position.set(...rest); p.userData.rest = new THREE.Vector3(...rest); p.userData.off = new THREE.Vector3(...off); group.add(p); parts[name] = p; return p; };
  const mesh = (p, geo, mat, pos = [0, 0, 0], scale) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (scale) m.scale.set(...scale); p.add(m); return m; };
  const HW = 0.34, HL = 0.58, HH = 0.3;

  mesh(part('base', [0, 0.03, 0], [0, -0.42, 0]), new THREE.CylinderGeometry(1, 1, 0.06, 48), M.base, [0, 0, 0], [HW, 1, HL]);
  const lens = part('lens', [0, 0.04, 0.05], [0, -0.26, 0]);
  mesh(lens, new THREE.CylinderGeometry(0.065, 0.065, 0.04, 32), M.lens);
  mesh(lens, new THREE.TorusGeometry(0.072, 0.012, 10, 32), M.metal).rotation.x = Math.PI / 2;
  const chip = part('chip', [0, 0.11, 0.05], [0, -0.06, 0]);
  mesh(chip, new THREE.BoxGeometry(0.15, 0.05, 0.15), M.chip);
  mesh(chip, new THREE.BoxGeometry(0.1, 0.012, 0.1), M.metal, [0, 0.03, 0]);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) mesh(chip, new THREE.BoxGeometry(0.012, 0.01, 0.03), M.metal, [-0.054 + i * 0.036, -0.02, s * 0.085]);
  // board sized to stay inside the dome (corners poked through the shell)
  const board = part('board', [0, 0.17, 0], [0, 0.08, 0]);
  mesh(board, new THREE.BoxGeometry(0.32, 0.022, 0.62), M.board);
  mesh(board, new THREE.BoxGeometry(0.1, 0.03, 0.09), M.black, [-0.07, 0.025, 0.16]);
  mesh(board, new THREE.BoxGeometry(0.06, 0.025, 0.05), M.black, [0.08, 0.022, 0.14]);
  for (let i = 0; i < 5; i++) mesh(board, new THREE.BoxGeometry(0.02, 0.004, 0.05), M.gold, [-0.1 + i * 0.05, 0.013, -0.2]);
  for (const s of [-1, 1]) mesh(board, new THREE.BoxGeometry(0.05, 0.035, 0.05), M.metal, [s * 0.09, 0.028, -0.24]);   // button switches
  const led = part('led', [0.13, 0.11, -0.03], [0.3, 0, 0]);
  mesh(led, new THREE.SphereGeometry(0.03, 16, 12), M.led);
  mesh(led, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16), M.led, [0, -0.02, 0]);
  const wheel = part('wheel', [0, 0.27, -0.3], [0, 0.4, 0]);
  mesh(wheel, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 32), M.rubber).rotation.z = Math.PI / 2;
  mesh(wheel, new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12), M.metal).rotation.z = Math.PI / 2;
  mesh(part('shell', [0, 0.06, 0], [0, 0.62, 0]), new THREE.SphereGeometry(1, 48, 20, 0, Math.PI, 0, Math.PI / 2), M.shell, [0, 0, 0], [HW, HH, HL]);
  mesh(part('buttonL', [0, 0.065, 0], [-0.07, 0.84, 0]), new THREE.SphereGeometry(1, 24, 16, 1.5 * Math.PI + 0.012, Math.PI / 2 - 0.012, 0, Math.PI / 2), M.shell, [0, 0, 0], [HW, HH, HL]);
  mesh(part('buttonR', [0, 0.065, 0], [0.07, 0.84, 0]), new THREE.SphereGeometry(1, 24, 16, Math.PI, Math.PI / 2 - 0.012, 0, Math.PI / 2), M.shell, [0, 0, 0], [HW, HH, HL]);

  const ORDER = ['buttonL', 'buttonR', 'shell', 'wheel', 'board', 'led', 'chip', 'lens', 'base'], step = [0, 0, 1, 2, 3, 4, 5, 6, 7];
  const setExplode = (e) => ORDER.forEach((n, i) => { const a = sm((e - step[i] * 0.07) / 0.51), p = parts[n]; p.position.copy(p.userData.rest).addScaledVector(p.userData.off, a); });
  // anchor points for labels, in part-local coordinates
  const ANCHOR = { buttonL: [-0.15, 0.24, -0.32], shell: [0.2, 0.2, 0.3], wheel: [0, 0.06, 0], board: [0.14, 0.01, 0.12], led: [0, 0, 0], chip: [0, 0, 0], lens: [0, 0, 0], base: [-0.24, 0, 0.3] };
  const anchor = (n, v = new THREE.Vector3()) => { group.updateMatrixWorld(true); return parts[n].localToWorld(v.set(...ANCHOR[n])); };
  // cutaway: housing turns see-through
  const ghost = (k) => { for (const m of [M.shell, M.base]) { m.transparent = k > 0; m.opacity = 1 - 0.8 * k; m.depthWrite = k < 0.3; }
    for (const n of ['shell', 'buttonL', 'buttonR', 'base']) parts[n].traverse((o) => { o.castShadow = k < 0.5; }); };
  return { group, parts, M, setExplode, anchor, ghost };
}

// ---------- props ----------
const fabric = tex(canvas(256, 256, (g) => { g.fillStyle = '#2b2d33'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = 30 + Math.floor(hash(i, 1) * 28); g.fillStyle = `rgb(${v},${v + 2},${v + 8})`; g.fillRect(hash(i, 2) * 256, hash(i, 3) * 256, 1 + hash(i, 4) * 2, 1); } }), 5);
export function makePad() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 1.6), new THREE.MeshStandardMaterial({ map: fabric, roughness: 1 })); m.name = 'mouse pad'; m.receiveShadow = true; return m;
}
export function makeGlass(w = 2.6, l = 1.9) {
  const geo = new THREE.BoxGeometry(w, 0.03, l), g = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#d6eef2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#8fbcc6' })));
  g.name = 'glass sheet'; g.receiveShadow = true; g.userData.noCast = true; g.userData.noSolid = true; return g;
}
export function makePaper() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.006, 1.7), new THREE.MeshStandardMaterial({ color: '#fbfbf7', roughness: 0.9 })); m.name = 'paper'; m.receiveShadow = true; return m;
}

// small screen on a stand; draw(cx, cy) puts the cursor at (cx, cy) on its 512x320 picture
export function makeScreen() {
  const group = new THREE.Group(), c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'), t = tex(c);
  const mm = metal(), dark = new THREE.MeshStandardMaterial({ color: '#2e3135', roughness: 0.5 });
  const bez = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.42, 0.08), dark); bez.position.y = 1.55; group.add(bez);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 1.3), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); scr.position.set(0, 1.55, 0.041); group.add(scr);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 16), mm); neck.position.y = 0.42; group.add(neck);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.04, 40), mm); foot.position.y = 0.02; group.add(foot);
  const draw = (cx, cy) => {
    g.fillStyle = '#dfe7ee'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#ffffff'; g.fillRect(70, 50, 300, 190); g.fillStyle = '#b9c6d2'; g.fillRect(70, 50, 300, 18);
    g.fillStyle = '#e6ebf0'; for (let i = 0; i < 5; i++) g.fillRect(90, 85 + i * 28, 200 - i * 22, 10);
    g.fillStyle = '#9fb3c4'; for (let i = 0; i < 4; i++) g.fillRect(420, 40 + i * 62, 44, 40);
    g.save(); g.translate(cx, cy); g.scale(1.6, 1.6);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.5, 13); g.lineTo(7.5, 20); g.lineTo(10, 19); g.lineTo(7, 12); g.lineTo(12.5, 12); g.closePath();
    g.fillStyle = '#111'; g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.fill(); g.stroke(); g.restore();
    t.needsUpdate = true;
  };
  draw(256, 160);
  return { group, draw };
}

// ---------- sensor pictures (2D, for the overlay) ----------
export const MARK = [300, 300];   // a distinctive mark on the pad picture (canvas px)
export const padPic = canvas(600, 600, (g) => { g.fillStyle = '#4b4d53'; g.fillRect(0, 0, 600, 600);
  for (let i = 0; i < 2200; i++) { const v = 60 + Math.floor(hash(i, 5) * 120); g.fillStyle = `rgb(${v},${v},${v + 6})`; const s = 2 + hash(i, 6) * 6; g.fillRect(hash(i, 7) * 600, hash(i, 8) * 600, s, s); }
  g.lineCap = 'round'; for (let i = 0; i < 260; i++) { const v = 90 + Math.floor(hash(i, 9) * 120), x = hash(i, 10) * 600, y = hash(i, 11) * 600, a = hash(i, 12) * 6.3, l = 10 + hash(i, 13) * 30;
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.fillStyle = '#f1f1ea'; g.beginPath(); g.ellipse(MARK[0], MARK[1], 13, 9, 0.5, 0, 7); g.fill(); });
export const glassPic = canvas(600, 600, (g) => { g.fillStyle = '#8b9095'; g.fillRect(0, 0, 600, 600);
  g.fillStyle = '#92979c'; for (let i = 0; i < 3; i++) g.fillRect(150 + i * 140, 200 + i * 70, 3, 3); });
export const dustPic = canvas(600, 600, (g) => { g.fillStyle = '#050507'; g.fillRect(0, 0, 600, 600);
  for (let i = 0; i < 170; i++) { const r = 1.5 + hash(i, 20) * hash(i, 21) * 7, v = 150 + Math.floor(hash(i, 22) * 105); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(hash(i, 23) * 600, hash(i, 24) * 600, r, 0, 7); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = hash(i, 30) * 600, y = hash(i, 31) * 600, a = hash(i, 32) * 6.3, l = 80 + hash(i, 33) * 160;
    g.strokeStyle = 'rgba(235,240,245,0.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });

// ---------- overlay drawing ----------
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
export const INK = '#2b2f34', GREEN = '#14894a', RED = '#c8372d';
const v3 = new THREE.Vector3();
export const W0 = globalThis.FRAME?.W ?? 1080, H0 = globalThis.FRAME?.H ?? 1920;
export function project(p, camera) { v3.copy(p).project(camera); return { x: (v3.x + 1) / 2 * W0, y: (1 - v3.y) / 2 * H0, ok: v3.z < 1 }; }

// leader line from a world point to a small label; side -1 = text on the left margin, +1 = right margin
export function label(g, camera, p, text, side, alpha, { hi = false, dy = 0 } = {}) {
  if (alpha <= 0.01) return; const a = project(p, camera); if (!a.ok) return;
  const col = hi ? GREEN : INK, tx = side < 0 ? 250 : 830, ty = a.y + dy;
  g.save(); g.globalAlpha = Math.min(1, alpha); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = hi ? 3 : 2;
  g.beginPath(); g.arc(a.x, a.y, hi ? 7 : 5, 0, 7); g.fill();
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(tx, ty); g.stroke();
  g.font = `${hi ? 700 : 500} ${hi ? 36 : 28}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = side < 0 ? 'right' : 'left';
  const w = g.measureText(text).width, x = side < 0 ? tx - 12 : tx + 12;
  g.fillStyle = 'rgba(255,255,255,0.78)'; g.fillRect(side < 0 ? x - w - 8 : x - 8, ty - (hi ? 25 : 20), w + 16, hi ? 50 : 40);
  g.fillStyle = col; g.fillText(text, x, ty + 1); g.restore();
}
export function text(g, s, x, y, { size = 30, weight = 600, color = INK, align = 'center', alpha = 1 } = {}) {
  if (alpha <= 0.01) return; g.save(); g.globalAlpha = alpha; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y); g.restore();
}
export function arrow(g, x0, y0, x1, y1, { color = INK, width = 4, head = 18, alpha = 1 } = {}) {
  if (alpha <= 0.01) return; const a = Math.atan2(y1 - y0, x1 - x0);
  g.save(); g.globalAlpha = alpha; g.strokeStyle = g.fillStyle = color; g.lineWidth = width; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8); g.stroke();
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head); g.lineTo(x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head); g.closePath(); g.fill(); g.restore();
}
// a square sensor picture: a 200x200 crop of src at (ox, oy), drawn size x size at (x, y), with a frame
export function tile(g, src, ox, oy, x, y, size, alpha = 1) {
  if (alpha <= 0.01) return; g.save(); g.globalAlpha = alpha;
  g.fillStyle = '#ffffff'; g.fillRect(x - 6, y - 6, size + 12, size + 12);
  g.drawImage(src, ox, oy, 200, 200, x, y, size, size);
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x - 6, y - 6, size + 12, size + 12); g.restore();
}
