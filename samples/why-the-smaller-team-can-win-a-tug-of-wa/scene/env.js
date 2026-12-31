// The sports field. The rope runs along x with the middle line at x = 0: Pip pulls on the dry side (x < 0), Bo on the wet side (x > 0).
// The camera always stands on the +z side, the watching buddies sit at z = -3.
import * as THREE from 'three';
import { box as softBox, sky, cloud, tree, checker, canvasTexture } from 'styles/block-buddies/blocky.js';

export const box = (w, h, d, c, pos, r = 0.015, o) => softBox(w, h, d, c, pos, Math.min(r, 0.02), o); // crisp block edges
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

/** where the lead hands hold the rope, measured along it from the flag; the rear hand sits BACK further out */
export const GRIP = { pip: -0.88, bo: 0.95, pipBack: 0.29, boBack: 0.47 };

export function field(p) {
  sky(p, '#2f8df2', '#a9dcff', '#a9dcff');
  p.add(checker(160, 160, '#78d65d', '#6ccb52', 1.5), box(0.14, 0.014, 5.6, '#ffffff', [0, 0.004, 0.1], 0.004));
  // the wet patch: darker and glossy, stepped block edges
  const wet = { roughness: 0.1, envMapIntensity: 1.5 };
  p.add(box(4.5, 0.016, 3.6, '#2b8c4d', [2.4, 0, 0], 0.004, wet), box(1.0, 0.014, 2.4, '#2b8c4d', [5.05, 0, 0.2], 0.004, wet),
    box(2.8, 0.014, 0.7, '#2b8c4d', [2.7, 0, 2.05], 0.004, wet), box(2.2, 0.014, 0.5, '#2b8c4d', [2.3, 0, -1.95], 0.004, wet));
  for (const [w, d, x, z] of [[0.9, 0.2, 2.7, 0.98], [0.42, 0.16, 1.35, 0.86], [0.6, 0.2, 3.5, -1.2], [0.5, 0.18, 1.2, -1.25], [0.7, 0.22, 2.2, 1.6], [0.5, 0.2, 3.9, 0.3]])
    p.add(box(w, 0.006, d, '#b5ecf5', [x, 0.0085, z], 0.002, { roughness: 0.04, transparent: true, opacity: 0.55 }));

  // blades of grass, darker on the wet side; Bo's sliding lane stays free
  const blade = new THREE.BoxGeometry(0.028, 1, 0.028).translate(0, 0.5, 0), spots = [];
  for (let i = 0; i < 560; i++) { const x = -7 + rnd(i, 1) * 14, z = -2.1 + rnd(i, 2) * 5.6; if (Math.abs(x) < 0.16 || (x > 0 && x < 2.8 && Math.abs(z) < 0.66)) continue;
    for (let k = 0; k < 3; k++) spots.push([x + (rnd(i, 3 + k) - 0.5) * 0.13, z + (rnd(i, 7 + k) - 0.5) * 0.13, 0.06 + rnd(i, 11 + k) * 0.07, (rnd(i, 15 + k) - 0.5) * 0.5, i + k]); }
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 0.8 }), spots.length), o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z, h, a, n], i) => { o.position.set(x, 0, z); o.rotation.set(a * 0.6, 0, a); o.scale.set(1, h, 1); o.updateMatrix(); grass.setMatrixAt(i, o.matrix);
    grass.setColorAt(i, c.set(x > 0.15 && x < 5.5 && Math.abs(z) < 2.2 ? ['#1f7a3d', '#27894a'][n % 2] : ['#4cb53c', '#58c447', '#8ade6c'][n % 3])); });
  grass.frustumCulled = false; grass.castShadow = grass.receiveShadow = true; p.add(grass);

  // low benches on a step
  for (const [x, w] of [[-1.1, 3.8], [2.55, 3.2]]) p.add(box(w, 0.3, 1.2, '#e9edf5', [x, 0.15, -2.95]), box(w - 0.2, 0.17, 0.5, '#d8954f', [x, 0.375, -3.2]), box(w, 0.07, 1.22, '#ff8a3c', [x, 0.2, -2.95]));
  // bunting between three poles
  const flags = [], colours = ['#ff5a4d', '#ffd23c', '#35b7e8', '#ff7fb0', '#8a5be0'], tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.19, 0, 0, 0, -0.42, 0, 0.19, 0, 0], 3)); tri.computeVertexNormals();
  const cloth = colours.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide }));
  for (const x of [-5.4, 0, 5.4]) p.add(box(0.14, 4.0, 0.14, '#ffffff', [x, 2.0, -4.3]), box(0.24, 0.16, 0.24, '#ff5a4d', [x, 4.05, -4.3]));
  for (const x0 of [-5.4, 0]) { const at = (u) => V(x0 + 5.4 * u, 3.9 - 0.62 * 4 * u * (1 - u), -4.3), line = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
    p.add(new THREE.Mesh(new THREE.TubeGeometry(line, 40, 0.018, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 })));
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(tri, cloth[(i + (x0 ? 2 : 0)) % 5]); m.position.copy(at((i + 0.7) / 11.4)); m.castShadow = true; p.add(m); flags.push(m); } }
  // hedge, trees and a plain school far behind
  for (const [x, w] of [[-5.6, 5.4], [0.2, 5.6], [6, 5.4]]) p.add(box(w, 0.9, 0.9, '#48ad4e', [x, 0.45, -5.7]), box(w - 0.3, 0.2, 0.7, '#5fc75c', [x, 0.98, -5.7]));
  for (const [x, z, s] of [[-5.3, -7.6, 1.2], [-2.3, -8.8, 1.05], [2.9, -8.4, 1.15], [6.1, -7.6, 1.3], [-9, -9.5, 1.5], [10, -10, 1.5]]) tree(p, x, z, s);
  p.add(box(15, 5.4, 3, '#ffe2a8', [0.5, 2.7, -20]), box(15.8, 0.6, 3.8, '#e2604a', [0.5, 5.6, -20]), box(4.4, 7, 3.4, '#fff1cf', [0.5, 3.5, -19.6]), box(5, 0.6, 4, '#e2604a', [0.5, 7.2, -19.6]), box(1.6, 2.4, 0.2, '#3f7fd0', [0.5, 1.2, -17.85]));
  for (const x of [-5.6, -3.5, 4.5, 6.6]) for (const y of [1.5, 3.8]) p.add(box(1.4, 1.3, 0.12, '#ffffff', [x, y, -18.46]), box(1.16, 1.06, 0.12, '#7cc8f5', [x, y, -18.4], 0.01, { roughness: 0.18 }));
  cloud(p, -13, 19, -46, 1.7); cloud(p, 6, 23, -52, 1.6); cloud(p, 20, 15, -44, 1.4); cloud(p, -4, 13, -50, 1.1);
  return (t) => flags.forEach((m, i) => { m.rotation.x = 0.16 * Math.sin(t * 2.3 + i * 0.8); m.rotation.y = 0.08 * Math.sin(t * 1.7 + i); });
}

/** the rope and its red flag. taut(): a dead straight line through all four hands; held() / ground(): a loose rope */
export function createRope(p) {
  const map = canvasTexture(64, 64, (g) => { g.fillStyle = '#e8c48a'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#b98848'; g.lineWidth = 13; for (const x of [-64, 0, 64]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 64, -6); g.stroke(); } });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(46, 2);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map, roughness: 0.8 })); mesh.name = 'rope'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; p.add(mesh);
  const flag = new THREE.Group(); flag.name = 'flag'; p.add(flag); flag.add(box(0.13, 0.15, 0.15, '#c81e2b', [0, 0, 0]), box(0.36, 0.42, 0.03, '#f0303c', [0, -0.27, 0], 0.01));
  const draw = (pts) => { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 170, 0.047, 9); };
  const lay = (at) => { flag.position.copy(at); flag.position.y += 0.03; flag.rotation.set(-Math.PI / 2, 0, 0.25); };
  const { pip, bo, pipBack, boBack } = GRIP;
  return { mesh, flag,
    /** shift: the flag's place along x (+ = toward Bo); hP, hB: height of the two lead hands */
    taut(shift, hP, hB, sway = 0) {
      const at = (s) => V(shift + s, hP + (hB - hP) * (s - pip) / (bo - pip), 0), a = at(pip - pipBack - 0.11), b = at(bo + boBack + 0.15), tail = (pts) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(18);
      draw([...tail([V(a.x - 2.0, 0.05, -0.78), V(a.x - 1.0, 0.05, -0.76), V(a.x - 0.42, 0.06, -0.66), V(a.x - 0.16, a.y * 0.55, -0.44), a]), at(pip), at(-0.3), at(0), at(0.4), at(bo),
        ...tail([b, V(b.x + 0.22, b.y * 0.55, -0.7), V(b.x + 0.62, 0.06, -0.98), V(b.x + 1.4, 0.05, -1.02), V(b.x + 2.2, 0.05, -0.92)])]);
      flag.position.copy(at(0)); flag.rotation.set(0, 0, sway); return { at };
    },
    /** both of Pip's hands hold a loose rope at x +- 0.2 */
    held(x, y, z) { const m = Math.max(0.05, y * 0.6);
      draw([V(x - 2.2, 0.05, 0.05), V(x - 1.1, 0.05, 0.15), V(x - 0.62, 0.05, 0.22), V(x - 0.4, m, z - 0.04), V(x - 0.2, y, z), V(x + 0.2, y, z), V(x + 0.4, m, z - 0.04), V(x + 0.62, 0.05, 0.22), V(0, 0.05, 0.24), V(1.1, 0.05, 0.75), V(2.4, 0.05, 0.72), V(3.5, 0.05, 0.5)]);
      lay(V(0, 0.05, 0.24)); return [V(x + 0.2, y, z), V(x - 0.2, y, z)]; },
    ground(pts, at) { draw(pts.map((q) => V(...q))); lay(V(...at)); } };
}

/** a flat block arrow that points along +x from its tail at the origin */
export function arrow(p, name, x, turn) {
  const s = new THREE.Shape(); [[0, -0.1], [0.38, -0.1], [0.38, -0.23], [0.7, 0], [0.38, 0.23], [0.38, 0.1], [0, 0.1]].forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06), new THREE.MeshStandardMaterial({ color: '#ff8f1a', emissive: '#ff6a00', emissiveIntensity: 0.35, roughness: 0.5 }));
  m.name = name; m.position.set(x, 2.32, 0.1); m.rotation.y = turn; m.castShadow = true; p.add(m); return m;
}

/** two muddy streaks that Bo's boots leave on the wet grass */
export function createStreaks(p) {
  const list = [0.3, -0.3].map((z) => { const m = box(1, 0.012, 0.37, '#5e4326', [0, 0.012, z], 0.004, { roughness: 0.35 }); m.castShadow = false; p.add(m); return m; });
  return (spans) => list.forEach((m, i) => { const s = spans?.[i], d = s ? s[1] - s[0] : 0; m.visible = d > 0.02; if (m.visible) { m.scale.x = d; m.position.x = (s[0] + s[1]) / 2; } });
}

/** bits of earth and drops of water. bursts: [{ set, frame, at: [x, y, z], kind: 'dirt' | 'water', n, power, dir }] */
export function createBits(p, bursts) {
  const make = (color, o) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, ...o }), 400); m.frustumCulled = false; m.castShadow = true; m.count = 0; p.add(m); return m; };
  const kinds = { dirt: make('#6e4a2a', { roughness: 0.9 }), water: make('#c4f1fb', { roughness: 0.08, emissive: '#6fc9e4', emissiveIntensity: 0.25 }) }, o = new THREE.Object3D();
  return (f, set) => { const used = { dirt: 0, water: 0 };
    bursts.forEach((b, j) => { const a = (f - b.frame) / 30; if (b.set !== set || a < 0 || a > 0.9) return;
      for (let i = 0; i < b.n; i++) { const r = (k) => rnd(i + j * 31, k), turn = r(1) * 6.283, out = (0.4 + r(2)) * b.power, y = b.at[1] + (1.3 + r(3) * 1.7) * b.power * a - 4.9 * a * a; if (y < 0.012 || used[b.kind] >= 400) continue;
        const s = (0.026 + r(4) * 0.034) * (1 - a * 0.6); o.position.set(b.at[0] + (Math.cos(turn) * out + (b.dir ?? 0)) * a + (r(5) - 0.5) * 0.2, y, b.at[2] + Math.sin(turn) * out * a + (r(6) - 0.5) * 0.2); o.rotation.set(a * 9 * r(7), a * 7, turn); o.scale.setScalar(s); o.updateMatrix(); kinds[b.kind].setMatrixAt(used[b.kind]++, o.matrix); } });
    for (const k in kinds) { kinds[k].count = used[k]; kinds[k].visible = used[k] > 0; kinds[k].instanceMatrix.needsUpdate = true; } };
}

/** white four-point sparkles: glints([[position, size 0..1], ...]) */
export function createGlints(p, n = 6) {
  const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.16 : 1; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, 1); }
  const geo = new THREE.ShapeGeometry(s), mat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, side: THREE.DoubleSide }), list = Array.from({ length: n }, () => { const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; p.add(m); return m; });
  return (spots = []) => list.forEach((m, i) => { const q = spots[i]; m.visible = !!q && q[1] > 0.01; if (m.visible) { m.position.copy(q[0]); m.scale.setScalar(q[1]); m.rotation.z = q[1] * 0.6; } });
}
