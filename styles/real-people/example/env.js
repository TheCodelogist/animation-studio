// The café: a counter in front, shelves, a menu board and warm lamps behind; the paper cup with its lid; soft steam.
import * as THREE from 'three';
import { photoMaterial, roundBox } from 'kit/photo.js';

export const TOP = 1.0;                                   // counter height
export const matte = (color, roughness = 0.5, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
export const lathe = (points, material, segments = 48) => {   // round objects from a profile [[radius, height], ...]
  const m = new THREE.Mesh(new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), segments), material);
  m.castShadow = m.receiveShadow = true; return m;
};
export const canvasTexture = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const MUG = [[0, 0], [0.036, 0], [0.04, 0.01], [0.042, 0.09], [0.038, 0.09], [0.036, 0.015], [0, 0.012]];
const JAR = [[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.16], [0.04, 0.19], [0.04, 0.21], [0, 0.21]];

export async function cafe(scene) {
  const wall = await photoMaterial('plaster', { color: '#3fb0ae', repeat: [3, 2] });
  const wood = await photoMaterial('wood', { color: '#fff0dc', repeat: [2.2, 0.5] }), shelf = await photoMaterial('wood', { color: '#e9b98a', repeat: [2, 0.3] });
  const add = (m, x, y, z) => { m.position.set(x, y, z); scene.add(m); return m; };
  const back = add(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), wall), 0, 2, -2.1); back.receiveShadow = true;
  // counter in front of the person, back bar behind
  add(roundBox(3.4, 0.06, 0.62, wood, 0.012), 0, TOP - 0.03, 0.4);
  add(roundBox(3.4, TOP - 0.06, 0.5, matte('#2b7f82', 0.6)), 0, (TOP - 0.06) / 2, 0.44);
  add(roundBox(4, 0.9, 0.5, matte('#2b7f82', 0.6)), 0, 0.45, -1.75); add(roundBox(4, 0.05, 0.56, shelf), 0, 0.92, -1.75);
  // menu board
  const menu = canvasTexture(1024, 768, (g) => { g.fillStyle = '#20262b'; g.fillRect(0, 0, 1024, 768); g.fillStyle = '#ffcf5a'; g.font = '900 104px Arial Black, Arial'; g.fillText('COFFEE', 70, 140); g.font = '700 78px Arial';
    [['Espresso', '$2'], ['Filter', '$3'], ['Latte', '$4'], ['Mocha', '$5']].forEach(([a, b], i) => { g.fillStyle = '#f6f1e6'; g.fillText(a, 70, 290 + i * 122); g.fillStyle = '#ff8f6b'; g.fillText(b, 830, 290 + i * 122); }); });
  add(roundBox(1.5, 1.12, 0.05, matte('#c98f58', 0.6)), 0.72, 2.02, -2.02);
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.02), new THREE.MeshStandardMaterial({ map: menu, emissiveMap: menu, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.7 })), 0.72, 2.02, -1.99);
  // shelves with mugs and jars (seeded, never Math.random)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const y of [1.2, 1.62, 2.04]) { add(roundBox(1.5, 0.045, 0.26, shelf), -0.95, y, -1.95);
    for (let i = 0; i < 9; i++) add(lathe(rnd() < 0.4 ? JAR : MUG, matte(['#f4efe4', '#ff7a59', '#ffc845', '#f4efe4', '#2e6f7a'][Math.floor(rnd() * 5)], 0.3)), -1.6 + i * 0.16, y + 0.023, -1.92 + rnd() * 0.06); }
  // espresso machine and lamps
  add(roundBox(0.62, 0.42, 0.4, matte('#d9dde0', 0.22, { metalness: 0.9 }), 0.05), -0.15, 1.16, -1.72); add(roundBox(0.5, 0.05, 0.42, matte('#ff6b4a', 0.4), 0.02), -0.15, 1.4, -1.72);
  for (const [x, z] of [[-0.9, -0.9], [0.35, -1.1], [1.25, -0.8]]) { add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd18a', emissiveIntensity: 5 })), x, 2.42, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.4), matte('#222222')), x, 3.2, z); }
  // a second cup on a saucer
  add(lathe([[0, 0], [0.05, 0], [0.07, 0.008], [0.07, 0.011], [0.05, 0.004], [0, 0.004]], matte('#ffffff', 0.25)), 0.36, TOP, 0.42); add(lathe(MUG, matte('#ffc845', 0.3)), 0.36, TOP + 0.005, 0.42);
}

// origin = the middle of the cup (the grip point of kit/people.js), so its base is CUP / 2 below
export const CUP = 0.115;
export function paperCup(scene) {
  const cup = new THREE.Group(), add = (m) => { m.position.y -= CUP / 2; cup.add(m); return m; }; cup.name = 'cup'; scene.add(cup);
  add(lathe([[0, 0], [0.028, 0], [0.029, 0.004], [0.0385, CUP - 0.004], [0.0405, CUP - 0.002], [0.0405, CUP + 0.001], [0.0375, CUP], [0.0372, CUP - 0.012]], matte('#fbf7ef', 0.55), 64));
  const sleeve = add(lathe([[0.0318, 0.03], [0.0372, 0.082]], matte('#d9643c', 0.8, { side: THREE.DoubleSide }), 64)); sleeve.scale.setScalar(1.018);
  const coffee = add(new THREE.Mesh(new THREE.CircleGeometry(0.0372, 48).rotateX(-Math.PI / 2), matte('#3a1c0c', 0.12))); coffee.position.y += CUP - 0.012;
  const lid = add(lathe([[0, CUP + 0.012], [0.031, CUP + 0.012], [0.033, CUP + 0.016], [0.0355, CUP + 0.014], [0.037, CUP + 0.002], [0.0425, CUP + 0.001], [0.0425, CUP - 0.004], [0.0405, CUP - 0.005]], matte('#2a2d30', 0.35, { side: THREE.DoubleSide }), 64));
  return { cup, lid };
}

// steam rising from `from` (an Object3D); strength(frame) 0..1
export function steam(scene, from, strength) {
  const puff = canvasTexture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(0.5, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const all = [...Array(60)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); s.raycast = () => {}; s.userData = { o: i / 60, a: (i * 2.4) % 6.283 }; scene.add(s); return s; });
  const at = new THREE.Vector3();
  return { update(t, frame) { from.getWorldPosition(at); const k = strength(frame);
    for (const s of all) { const p = (s.userData.o + t * 0.42) % 1, a = s.userData.a + p * 3.2;
      s.position.set(at.x + Math.cos(a) * 0.012 * (1 + p * 2.2) + 0.02 * p * Math.sin(t * 1.7 + p * 4), at.y + CUP / 2 + p * 0.24, at.z + Math.sin(a) * 0.012 * (1 + p * 2));
      s.scale.setScalar(0.03 + 0.1 * p); s.material.opacity = k * 0.5 * Math.sin(Math.PI * Math.min(1, p * 1.05)) ** 0.6 * (1 - p * 0.5); s.material.rotation = a; s.visible = k > 0; } } };
}
