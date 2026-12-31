// The cast and the three places of the example: a town street, the lava run (along +z, platform tops at y = TOP) and the finish at sunset.
import * as THREE from 'three';
import { box as softBox, sky, cloud, tree, checker, sign, lavaMaterial, canvasTexture } from 'styles/block-buddies/blocky.js';
const box = (w, h, d, c, pos, r = 0.02, o) => softBox(w, h, d, c, pos, Math.min(r, 0.02), o); // crisp block edges

const bolt = (g) => { g.fillStyle = '#ffd23c'; g.beginPath(); [[74, 8], [28, 72], [58, 72], [46, 120], [100, 50], [68, 50], [86, 8]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
export const MAX = { top: '#2f7df0', top2: '#1f57bd', legs: '#39405a', shoes: '#ff5a3c', hair: '#6b3a1e', brow: '#3d1f10', style: 'spiky', pack: '#ff9d2e', emblem: bolt };
export const REX = { skin: '#d99a6c', top: '#d8343f', top2: '#f4f1ea', tee: '#f4f1ea', legs: '#4a5570', shoes: '#2c3147', hair: '#2b2230', style: 'cap', cap: '#262a3d' };
export const ZOE = { skin: '#9c6240', top: '#ff6fa8', top2: '#8a4be0', legs: '#5a3fb0', shoes: '#ffd23c', hair: '#2a1d2e', style: 'buns' };
export const TOP = 3.2, EDGE = 17;

function house(p, x, z, yaw, w, h, wall, roof, name, accent) {
  const g = new THREE.Group(), d = 4, add = (...a) => g.add(box(...a)); g.position.set(x, 0, z); g.rotation.y = yaw; p.add(g);
  add(w, h, d, wall, [0, h / 2, -d / 2], 0.05); add(w + 0.4, 0.4, d + 0.4, roof, [0, h + 0.1, -d / 2], 0.08); add(w * 0.6, 0.4, d * 0.6, roof, [0, h + 0.45, -d / 2], 0.08); add(w + 0.1, 0.35, 0.12, '#8d94a3', [0, 0.18, 0.02], 0.03);
  const win = (wx, wy, ww, wh) => { add(ww + 0.2, wh + 0.2, 0.12, '#ffffff', [wx, wy, 0.02], 0.04); add(ww, wh, 0.1, '#7cc8f5', [wx, wy, 0.06], 0.02, { roughness: 0.18 }); add(ww, 0.07, 0.13, '#ffffff', [wx, wy, 0.06], 0.02); add(0.07, wh, 0.13, '#ffffff', [wx, wy, 0.06], 0.02); };
  for (let wy = 4.75; wy + 0.7 < h; wy += 1.9) for (const wx of [-w * 0.27, w * 0.27]) win(wx, wy, 0.95, 1.05);
  win(-w * 0.22, 1.35, w * 0.4, 1.3); add(1.15, 2.15, 0.14, '#ffffff', [w * 0.27, 1.07, 0.02], 0.04); add(0.95, 2.0, 0.14, accent, [w * 0.27, 1.0, 0.06], 0.04); add(0.1, 0.1, 0.1, '#ffd23c', [w * 0.27 + 0.34, 1.0, 0.16], 0.04);
  for (let i = 0; i < 9; i++) { const a = box(w / 9, 0.1, 1.0, i % 2 ? '#ffffff' : accent, [(i - 4) * w / 9, 2.8, 0.45], 0.03); a.rotation.x = 0.42; g.add(a); }
  const s = sign(name, Math.min(w - 0.6, 3.6), 0.66, accent); s.position.set(0, 3.55, 0.12); g.add(s);
}
export function town(p) {
  sky(p, '#2f8df2', '#a9dcff', '#a9dcff'); p.add(checker(160, 160, '#6fcf57', '#66c54f', 1.5), box(60, 0.12, 5, '#c9ced8', [0, 0, 0.6], 0.03));
  for (let i = -20; i < 21; i++) p.add(box(0.03, 0.02, 5, '#aab0bd', [i * 1.5, 0.055, 0.6], 0.005));
  house(p, -5.2, -4.6, 0.12, 5.2, 6.0, '#ffc65c', '#d9553f', 'BAKERY', '#e8553f'); house(p, 0.25, -6.6, 0, 5.0, 5.9, '#7cc7f2', '#3a62b8', 'LAVA RACE', '#e2562b'); house(p, 6.0, -4.6, -0.12, 5.2, 5.6, '#f79ac0', '#8a4be0', 'PET CLUB', '#2fae7a');
  tree(p, -3.2, -2.9, 0.72); tree(p, 3.7, -2.9, 0.82); tree(p, -8.8, -2.6, 1); tree(p, 9.2, -2.6, 1);
  cloud(p, -14, 21, -46, 1.7); cloud(p, 5, 20, -52, 1.5); cloud(p, 22, 17, -44, 1.4);
}
const arch = (p, x, y, z, w) => { for (const s of [-1, 1]) p.add(box(0.35, 4.4, 0.35, '#e23d3d', [x + s * w / 2, y + 2.2, z], 0.06));
  const m = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 1.1, 0.25), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTexture(512, 96, (g) => { for (let i = 0; i < 48; i++) { g.fillStyle = (i % 16 + Math.floor(i / 16)) % 2 ? '#17141f' : '#ffffff'; g.fillRect(i % 16 * 32, Math.floor(i / 16) * 32, 32, 32); } }) })); m.position.set(x, y + 4.4, z); m.castShadow = true; p.add(m); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function lavaRun(p) {
  const lava = lavaMaterial(), floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), lava); floor.rotation.x = -Math.PI / 2; p.add(floor); sky(p, '#2f86e6', '#a9d8f5', '#ffb27a');
  const plat = (x, y, z0, z1, w, c, edge) => { const d = z1 - z0, z = (z0 + z1) / 2; p.add(box(w, 0.5, d, c, [x, y - 0.25, z], 0.07), box(w + 0.06, 0.14, d + 0.06, edge, [x, y - 0.47, z], 0.03), box(w * 0.55, y, Math.min(d * 0.55, 5), '#4a4458', [x, y / 2 - 0.5, z], 0.08)); for (let k = z0 + 1; k < z1 - 0.5; k += 2) p.add(box(w * 0.5, 0.02, 0.22, edge, [x, y + 0.004, k], 0.008)); };
  plat(0, TOP, -9, 7, 4, '#38c6d9', '#1f8fa8'); plat(0, TOP, 9.2, EDGE, 4, '#ff6fa8', '#d1457f'); plat(0, TOP, 19.4, 25, 4, '#ffd23c', '#e09a1f');
  plat(-0.8, TOP + 0.8, 27, 31, 3.4, '#7bd957', '#4aa836'); plat(0.8, TOP + 1.6, 33, 37, 3.4, '#a678f0', '#7848cc'); plat(0, TOP + 2.4, 39, 47, 7, '#f4f5fa', '#c3c8d6'); arch(p, 0, TOP + 2.4, 41, 5.4);
  for (const side of [-1, 1]) for (let i = 0; i < 24; i++) { const h = 3 + rnd() * 6, w = 3 + rnd() * 2; p.add(box(w, h, 3.2, ['#5a4a66', '#4d3f59', '#66536f'][i % 3], [side * (9.4 + rnd() * 2.6), h / 2 - 0.4, -12 + i * 2.9], 0.14)); if (i % 7 === 3) p.add(box(1.3, h + 1, 0.5, '#ff6a00', [side * 8.2, h / 2, -12 + i * 2.9], 0.1, { emissive: '#ff3a00', emissiveIntensity: 0.4 })); }
  cloud(p, -18, 24, 90, 2, '#ffe3c4'); cloud(p, 16, 32, 100, 2.4, '#ffe3c4');
  const embers = Array.from({ length: 46 }, () => { const k = 0.05 + rnd() * 0.08, m = box(k, k, k, '#ff8a00', [0, 0, 0], 0.02, { emissive: '#ff5a00', emissiveIntensity: 0.9 }); m.castShadow = false; p.add(m); return { m, x: (rnd() - 0.5) * 14, z: -8 + rnd() * 40, o: rnd() * 6, v: 0.7 + rnd() * 0.9 }; });
  return (t) => { lava.uniforms.time.value = 4 + t * 1.6; for (const e of embers) { const u = (t * e.v + e.o) % 6; e.m.position.set(e.x + Math.sin(u * 2 + e.o) * 0.3, u * 1.1, e.z); e.m.rotation.set(u, u * 2, 0); e.m.scale.setScalar(Math.max(0.01, 1 - u / 6)); } };
}
export function finish(p) {
  sky(p, '#6a6fd0', '#ffb08a', '#ffb08a'); p.add(checker(160, 160, '#7fbf62', '#76b45b', 1.5), box(9, 0.16, 9, '#eef0f6', [0, 0, 0], 0.05)); arch(p, 0, 0.08, -2.2, 4.6);
  for (const [x, z, s] of [[-5.4, -6, 1], [5.2, -7, 1.15], [-9, -10, 1.3], [9.5, -11, 1.3], [0.6, -14, 1.2], [-3.6, -16, 1.4]]) tree(p, x, z, s, ['#4a9a52', '#5cb05c', '#79c76c']);
  cloud(p, -13, 15, -44, 1.6, '#ffd9cf'); cloud(p, 11, 21, -50, 1.8, '#ffd9cf');
  const bits = Array.from({ length: 90 }, (_, i) => { const m = box(0.09, 0.09, 0.03, ['#ffd23c', '#38c6d9', '#ff6fa8', '#7bd957', '#ff7a3c'][i % 5], [0, 0, 0], 0.01); m.castShadow = false; p.add(m); return { m, x: (rnd() - 0.5) * 6, z: -2.4 + rnd() * 4, o: rnd() * 5.5, v: 1.1 + rnd() * 0.7 }; });
  return (t) => { for (const b of bits) { const y = 5.5 - (t * b.v + b.o) % 5.5; b.m.position.set(b.x + Math.sin(y * 2 + b.o) * 0.25, y, b.z); b.m.rotation.set(y * 3 + b.o, y * 2, y); } };
}
