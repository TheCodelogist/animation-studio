// Set: a cutaway toy-brick elevator shaft on a white studio floor. Metres; the shaft front faces +z.
// The car (red) hangs at x = CAR_X, the counterweight (grey) at x = BLOCK_X; both ropes run over the yellow pulley at PULLEY.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const P = 0.2, BH = 0.24;                                   // stud pitch, brick height
export const C = { red: '#d9231d', blue: '#1d5bd6', blue2: '#2a68e0', yellow: '#f7c51e', green: '#1f9d48', black: '#1b1b1f',
  grey: '#4a4f56', lgrey: '#868c95', white: '#f1f0ec', tan: '#c9803a', orange: '#f07a12' };
export const CAR_X = -0.7, BLOCK_X = 0.75, PULLEY = [0.025, 6.75, 0], PR = 0.725, CAR_TOP = 1.48, BLOCK_TOP = 2.1;
export const LEVEL_SUM = 4.0;                                       // carY + blockY: both hang level at 2.0

const mats = new Map();
export const plastic = (color) => {
  if (!mats.has(color)) mats.set(color, new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, specularIntensity: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.3, envMapIntensity: 0.18 }));
  return mats.get(color);
};
const rb = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.15);
const mesh = (geo, color, pos = [0, 0, 0]) => { const m = new THREE.Mesh(geo, plastic(color)); m.position.set(...pos); return m; };

// Instanced bricks. list: { x, y, z, w, d, h = BH, color, studs = true, k } - (x, y, z) = centre of the bottom face in parent space, w / d in studs.
// update(ageOf): ageOf(brick) = frames since it snapped on (< 0 hidden, Infinity = resting); the first 6 frames it drops in, in 3 clicks.
const BODY = new RoundedBoxGeometry(1, 1, 1, 2, 0.08), STUD = new THREE.CylinderGeometry(0.06, 0.06, 0.036, 14);
const DROP = [0.3, 0.12, 0.03];
export function brickSet(parent, list) {
  const studs = [], col = new THREE.Color(), m = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), off = new Float32Array(list.length);
  list.forEach((b, i) => { b.h ??= BH; if (b.studs !== false) for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) studs.push([i, (a - (b.w - 1) / 2) * P, (c - (b.d - 1) / 2) * P]); });
  const body = new THREE.InstancedMesh(BODY, plastic('#ffffff'), list.length), top = new THREE.InstancedMesh(STUD, plastic('#ffffff'), Math.max(1, studs.length));
  list.forEach((b, i) => body.setColorAt(i, col.set(b.color)));
  studs.forEach((s, j) => top.setColorAt(j, col.set(list[s[0]].color)));
  top.count = studs.length; body.frustumCulled = top.frustumCulled = false;
  parent.add(body, top);
  const set = { update(ageOf = () => Infinity) {
    list.forEach((b, i) => { const a = ageOf(b); off[i] = a < 0 ? NaN : a < 6 ? DROP[Math.floor(a / 2)] : 0;
      body.setMatrixAt(i, Number.isNaN(off[i]) ? zero : m.makeScale(b.w * P - 0.004, b.h - 0.004, b.d * P - 0.004).setPosition(b.x, b.y + b.h / 2 + off[i], b.z)); });
    studs.forEach(([i, dx, dz], j) => { const b = list[i]; top.setMatrixAt(j, Number.isNaN(off[i]) ? zero : m.makeTranslation(b.x + dx, b.y + b.h + 0.018 + off[i], b.z + dz)); });
    body.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = true;
  } };
  set.update();
  return set;
}

export function setupStudio({ scene, renderer }) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.background = new THREE.Color('#f2f1ee'); scene.fog = new THREE.Fog('#f2f1ee', 24, 50);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#d9d4ca', 0.6));
  const key = new THREE.DirectionalLight('#fff6ea', 1.6); key.position.set(-7, 13, 7);   // steeper: its mirror highlight on the front faces falls below the front cameras key.target.position.set(0, 3.5, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 }); key.shadow.camera.updateProjectionMatrix();
  const fill = new THREE.DirectionalLight('#eaf0ff', 0.5); fill.position.set(8, 5, 6);
  scene.add(key, key.target, fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: '#f4f3f0', roughness: 0.85, envMapIntensity: 0.3 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.noSolid = true; floor.userData.noCast = true; scene.add(floor);
  // soft contact shadow under the shaft
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.003, 0.5); blob.userData.noSolid = true; blob.userData.noCast = true; scene.add(blob);
}

// the shaft: base plate, landing, back wall, two pillars, top beam, motor box, pulley, brake pad, motor meter
export function buildShaft(scene) {
  const L = [{ x: 0, y: 0, z: 0.6, w: 22, d: 16, h: 0.1, color: C.green }, { x: CAR_X, y: 0.1, z: 1.3, w: 6, d: 8, h: 0.08, color: C.lgrey }];
  for (let r = 0; r < 32; r++) {
    const y = 0.1 + r * BH;
    for (const x of [-1.6, 1.6]) L.push({ x, y, z: -0.6, w: 2, d: 2, color: C.white, studs: false });
    const col = r % 2 ? C.blue2 : C.blue;
    if (r % 2 === 0) for (let k = 0; k < 7; k++) L.push({ x: -1.2 + k * 0.4, y, z: -0.7, w: 2, d: 1, color: col, studs: false });
    else { for (let k = 0; k < 6; k++) L.push({ x: -1.0 + k * 0.4, y, z: -0.7, w: 2, d: 1, color: col, studs: false });
      for (const x of [-1.3, 1.3]) L.push({ x, y, z: -0.7, w: 1, d: 1, color: col, studs: false }); }
  }
  L.push({ x: 0, y: 0.1 + 32 * BH, z: -0.3, w: 18, d: 5, color: C.green });
  for (let r = 0; r < 5; r++) L.push({ x: PULLEY[0], y: 6.0 + r * BH, z: -0.45, w: 5, d: 2, color: C.black, studs: false });
  brickSet(scene, L);

  const pulley = new THREE.Group(); pulley.position.set(...PULLEY); scene.add(pulley);
  const disc = mesh(new THREE.CylinderGeometry(PR - 0.02, PR - 0.02, 0.12, 48), C.yellow); disc.rotation.x = Math.PI / 2;
  const axle = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 16), C.grey, [0, 0, -0.12]); axle.rotation.x = Math.PI / 2;
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.022, 8, 48, Math.PI), plastic(C.black));   // the rope over the top
  const spin = new THREE.Group(); pulley.add(disc, axle, wrap, spin);
  for (const a of [0, Math.PI / 2]) { const s = mesh(rb(1.2, 0.1, 0.04), C.red, [0, 0, 0.075]); s.rotation.z = a; spin.add(s); }
  const hub = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20), C.black, [0, 0, 0.09]); hub.rotation.x = Math.PI / 2; spin.add(hub);
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, s = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), C.yellow, [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.075]); s.rotation.x = Math.PI / 2; spin.add(s); }

  // brake: a red shoe on the lower-left rim, on a black stem from the back wall
  const brake = new THREE.Group(); scene.add(brake);
  const padMat = plastic(C.red).clone(); padMat.emissive = new THREE.Color('#ff2a10'); padMat.emissiveIntensity = 0;
  const pad = new THREE.Mesh(rb(0.26, 0.12, 0.16), padMat); pad.rotation.z = Math.PI / 4;
  const stem = mesh(rb(0.07, 0.07, 0.56), C.black, [0, 0, -0.34]);
  brake.add(pad, stem);
  const setBrake = (r, glow) => { const a = -3 * Math.PI / 4; brake.position.set(PULLEY[0] + Math.cos(a) * r, PULLEY[1] + Math.sin(a) * r, 0); padMat.emissiveIntensity = glow; };

  // motor meter on the back wall: 8 cells, green -> yellow -> red
  const back = mesh(rb(0.3, 1.78, 0.06), C.white, [-1.05, 6.45, -0.57]); scene.add(back);
  const cells = [...Array(8)].map((_, k) => { const m = new THREE.Mesh(rb(0.2, 0.16, 0.06), new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.4 }));
    m.position.set(-1.05, 5.66 + k * 0.2, -0.52); scene.add(m); return m; });
  const lit = [C.green, C.green, C.green, C.yellow, C.yellow, C.orange, C.red, C.red];
  const setMeter = (n) => cells.forEach((m, k) => { const on = k < n; m.material.color.set(on ? lit[k] : '#3a3d42'); m.material.emissive.set(on ? lit[k] : '#000000'); m.material.emissiveIntensity = on ? 0.45 : 0; });

  // ropes: two vertical black cords, set per frame
  const rope = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), plastic(C.black)); scene.add(m); return m; };
  const ropes = [rope(), rope()];
  const setRope = (m, x, y0) => { const len = Math.max(0.01, PULLEY[1] - y0); m.position.set(x, y0 + len / 2, 0); m.scale.y = len; };
  return { spin, setBrake, setMeter, setRopes: (carY, blockY) => { setRope(ropes[0], CAR_X, carY + CAR_TOP); setRope(ropes[1], BLOCK_X, blockY + BLOCK_TOP); } };
}

// the red car, front open; origin = bottom centre
export function buildCar() {
  const g = new THREE.Group(), L = [{ x: 0, y: 0, z: 0, w: 6, d: 5, h: 0.08, color: C.red }];
  for (let r = 0; r < 5; r++) {
    const y = 0.08 + r * BH, col = r === 4 ? C.yellow : C.red;
    L.push({ x: 0, y, z: -0.4, w: 6, d: 1, color: col, studs: false });
    for (const x of [-0.5, 0.5]) L.push({ x, y, z: 0.1, w: 1, d: 4, color: col, studs: false });
  }
  L.push({ x: 0, y: 1.28, z: 0, w: 6, d: 5, h: 0.08, color: C.red }, { x: 0, y: 1.36, z: 0, w: 2, d: 2, h: 0.12, color: C.black, studs: false });
  brickSet(g, L);
  return g;
}

// the counterweight: a black hanger with 14 grey bricks (k = 0..13, bottom up): rows 0-4 dark grey = the empty car, rows 5-6 light grey = half a load
export function buildBlock() {
  const g = new THREE.Group(), L = [{ x: 0, y: 0, z: 0, w: 5, d: 3, h: 0.08, color: C.black, studs: false }];
  for (let r = 0, k = 0; r < 7; r++) for (const x of [-0.2, 0.2]) L.push({ x, y: 0.08 + r * BH, z: 0, w: 2, d: 3, color: r < 5 ? C.grey : C.lgrey, studs: r === 6, k: k++ });
  const set = brickSet(g, L);
  for (const x of [-0.47, 0.47]) g.add(mesh(rb(0.06, 2.0, 0.08), C.black, [x, 1.04, 0]));
  g.add(mesh(rb(1.0, 0.1, 0.2), C.black, [0, 2.05, 0]));
  // red arrow (pull down), in front of the block
  const arrow = new THREE.Group(); arrow.position.set(0, 1.1, 0.48);
  const am = new THREE.MeshStandardMaterial({ color: C.red, emissive: '#ff2a10', emissiveIntensity: 0.35, roughness: 0.4 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.05), am); shaft.position.y = 0.15;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.28, 4), am); head.rotation.set(Math.PI, Math.PI / 4, 0); head.position.y = -0.24;
  arrow.add(shaft, head); g.add(arrow);
  return { g, set, arrow };
}

// blocky figure with a round head and a tuft of hair; feet at the origin, facing +z. parts = [legs, body, head] (it can build itself in 3 snaps)
export function figure({ torso, legs, head = '#c98a5e', hair = '#a8481f' }) {
  const g = new THREE.Group(), legsG = new THREE.Group(), bodyG = new THREE.Group(), headG = new THREE.Group();
  const leg = (x) => { const p = new THREE.Group(); p.position.set(x, 0.3, 0); p.add(mesh(rb(0.11, 0.3, 0.13), legs, [0, -0.15, 0])); legsG.add(p); return p; };
  const legL = leg(-0.062), legR = leg(0.062);
  legsG.add(mesh(rb(0.25, 0.05, 0.13), legs, [0, 0.325, 0]));
  bodyG.add(mesh(rb(0.27, 0.27, 0.14), torso, [0, 0.485, 0]));
  const arm = (s) => { const p = new THREE.Group(); p.position.set(0.17 * s, 0.6, 0); p.add(mesh(rb(0.075, 0.25, 0.09), torso, [0, -0.11, 0]), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), head, [0, -0.255, 0])); bodyG.add(p); return p; };
  const armL = arm(-1), armR = arm(1);
  headG.add(mesh(rb(0.08, 0.05, 0.08), head, [0, 0.635, 0]), mesh(new RoundedBoxGeometry(0.22, 0.2, 0.19, 5, 0.085), head, [0, 0.75, 0]),
    mesh(new RoundedBoxGeometry(0.24, 0.1, 0.21, 5, 0.045), hair, [0, 0.835, -0.012]), mesh(new RoundedBoxGeometry(0.1, 0.07, 0.1, 5, 0.034), hair, [0, 0.895, -0.03]));
  for (const s of [-1, 1]) headG.add(mesh(rb(0.03, 0.04, 0.012), C.black, [0.048 * s, 0.76, 0.091]));
  headG.add(mesh(rb(0.04, 0.03, 0.03), head, [0, 0.728, 0.098]));
  g.add(legsG, bodyG, headG);
  return { g, legL, legR, armL, armR, parts: [legsG, bodyG, headG] };
}

// small brick dog; feet at the origin, nose toward +z
export function dog() {
  const g = new THREE.Group(), tail = mesh(rb(0.03, 0.03, 0.12), C.tan, [0, 0.29, -0.18]);
  tail.rotation.x = -0.6;   // points up
  g.add(mesh(rb(0.14, 0.13, 0.3), C.tan, [0, 0.19, 0]), mesh(rb(0.14, 0.13, 0.13), C.tan, [0, 0.3, 0.16]), mesh(rb(0.08, 0.06, 0.08), C.white, [0, 0.27, 0.25]),
    mesh(rb(0.04, 0.03, 0.03), C.black, [0, 0.295, 0.29]), tail);
  for (const s of [-1, 1]) g.add(mesh(rb(0.035, 0.09, 0.05), C.black, [0.075 * s, 0.35, 0.13]), mesh(new THREE.SphereGeometry(0.012, 8, 6), C.black, [0.035 * s, 0.33, 0.227]));
  for (const x of [-0.045, 0.045]) for (const z of [-0.1, 0.1]) g.add(mesh(rb(0.05, 0.13, 0.05), C.tan, [x, 0.065, z]));
  return g;
}

// a text tag (sprite, always on top). h = height in metres
export function label(text, { h = 0.28, bg = '#ffffff', edge = C.yellow, fg = '#1b1b1f' } = {}) {
  const font = '96px "Arial Black", Arial, sans-serif', c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 90; c.width = w; c.height = 150;
  g.fillStyle = bg; g.strokeStyle = edge; g.lineWidth = 12; g.beginPath(); g.roundRect(8, 8, w - 16, 134, 30); g.fill(); g.stroke();
  g.font = font; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 80);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false }));
  s.renderOrder = 10; s.userData.size = [h * w / 150, h]; s.visible = false;
  return s;
}
