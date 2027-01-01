import * as THREE from 'three';
import { group, box, ball, tree, tiles, grad, path, oval, line, rect, sparkle, ink } from 'styles/deadpan-toon/toon.js';

export const looks = [
  { cut: 'curl', hair: '#612741', top: '#f69920', trim: '#fff6ca', skin: '#e19e70', stripe: true, size: 0.92 },
  { cut: 'wave', hair: '#573740', top: '#00877e', trim: '#ffda60', skin: '#ffc59a', glasses: true, bold: true, size: 1.1 },
  { cut: 'wool', hair: '#181645', top: '#a155bc', trim: '#ffce86', skin: '#ffd9bf', zip: true },
  { cut: 'puffs', hair: '#331c3b', top: '#fd5853', trim: '#fff8bd', skin: '#ac674f', stripe: true, lash: true, size: 0.91 },
  { cut: 'curl', hair: '#cdc8c5', top: '#5169b7', skin: '#ffeacf', glasses: true, size: 1.05 },
  { cut: 'wave', hair: '#e56e26', top: '#b51d51', trim: '#ffda7e', skin: '#ffe9de', zip: true, bold: true },
  { cut: 'bob', hair: '#191438', top: '#5cc4b1', trim: '#fff799', skin: '#dd9469', bib: '#8c4191', size: 0.93 },
  { cut: 'crop', hair: '#9a543c', top: '#3969ac', trim: '#cdffca', skin: '#ffebc6', stripe: true, size: 1.08 },
  { cut: 'wool', hair: '#2a1c39', top: '#de5524', trim: '#ffc332', skin: '#ffdfbe', bib: '#3e377b', size: 0.88 },
  { cut: 'puffs', hair: '#963446', top: '#1786b6', skin: '#f6b289', stripe: true, freckles: true },
  { cut: 'curl', hair: '#361c36', top: '#b7c74f', trim: '#fdffe0', skin: '#da8e67', size: 0.97 },
  { cut: 'crop', hair: '#858097', top: '#dc7086', skin: '#fff1e2', glasses: true, zip: true },
];

function panel(p, x, y, z, w, h, bg, text, fg = '#fff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);
  g.font = '900 178px Arial';
  g.textAlign = 'center';
  g.fillStyle = fg;
  g.fillText(text, 256, 190, 452);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
const cream = '#fff4d9',
  sea = '#097e91',
  red = '#e34835';
function shelves(p, x, z, i) {
  const t = group(p, x, 0, z),
    colors = ['#df5341', '#fdc933', '#78b852', '#fe965e', '#7967b5', '#55acc6'];
  box(t, 0, 1.63, 0, 4.1, 3.26, 0.25, '#b28575');
  for (let j = 0; j < 4; j++) {
    const y = 0.26 + j * 0.74;
    box(t, 0, y, 0.39, 4.2, 0.12, 0.94, cream, 0.035);
    box(t, 0, y - 0.08, 0.86, 4.18, 0.055, 0.04, sea);
    for (let k = 0; k < 10; k++) {
      const a = (k - 4.5) * 0.4,
        c = colors[(Math.floor(k / 3) + j * 2 + i) % 6],
        h = 0.46 + (j % 2) * 0.14;
      box(t, a, y + 0.06 + h / 2, 0.54, 0.35, h, 0.45, c, 0.05);
      box(t, a, y + 0.34, 0.766, 0.36, 0.13, 0.02, cream);
      if (k % 3 === 1) box(t, a, y, 0.88, 0.27, 0.13, 0.03, '#fff5ac');
    }
  }
  box(t, 0, 3.23, 0.41, 4.24, 0.49, 0.98, sea, 0.08);
  panel(t, 0, 3.22, 0.91, 2.35, 0.46, sea, ['PASTA', 'CEREAL', 'SNACKS', 'TEA'][i % 4]);
}
function checkout(p, x, z, i) {
  const t = group(p, x, 0, z);
  t.name = 'Till ' + i;
  box(t, 0, 0.64, 0, 1.39, 1.28, 1.72, sea, 0.12);
  box(t, 0, 0.7, 0.84, 1.09, 0.8, 0.08, '#14aab0', 0.08);
  box(t, 0, 1.27, 0, 1.55, 0.19, 1.89, cream, 0.08);
  box(t, 0, 1.37, 0.12, 1.36, 0.05, 1.5, '#55536a', 0.025);
  box(t, -0.46, 1.63, -0.41, 0.12, 0.66, 0.12, '#4e4c65');
  box(t, -0.46, 2.02, -0.41, 0.99, 0.73, 0.18, '#39344c', 0.08);
  box(t, -0.46, 2.02, -0.304, 0.86, 0.59, 0.04, '#95e3da', 0.02);
  for (let j = 0; j < 3; j++) box(t, -0.59, 2.18 - j * 0.13, -0.279, 0.46, 0.055, 0.014, '#269493');
  box(t, 0.43, 1.62, 0.46, 0.26, 0.5, 0.26, '#393854', 0.06);
  box(t, 0.43, 1.86, 0.46, 0.36, 0.17, 0.37, red, 0.04).rotation.x = 0.4;
  box(t, -0.55, 1.68, -0.76, 0.07, 3.36, 0.07, sea);
  box(t, -0.55, 3.18, -0.74, 0.98, 0.81, 0.18, red, 0.09);
  const open = panel(t, -0.55, 3.18, -0.644, 0.84, 0.71, red, String(i));
  const go = panel(t, -0.55, 3.18, -0.644, 0.84, 0.71, '#009e56', String(i));
  const border = box(t, -0.55, 3.18, -0.742, 1.07, 0.93, 0.17, new THREE.MeshBasicMaterial({ color: '#a5ff74' }), 0.06);
  const stock = group(t);
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < 3 - j; k++) {
      const x = -0.49 + 0.28 * k + j * 0.14,
        y = 1.555 + j * 0.32;
      box(stock, x, y, 0.45, 0.27, 0.32, 0.31, j % 2 ? '#ffac12' : '#dd593c', 0.04);
      box(stock, x, y, 0.61, 0.26, 0.105, 0.03, cream);
    }
  const lamp = box(t, -0.55, 3.68, -0.74, 0.49, 0.17, 0.15, '#5c7a70', 0.06);
  const on = new THREE.MeshBasicMaterial({ color: '#92ff52' }),
    off = lamp.material;
  return (active, slow) => {
    lamp.material = active ? on : off;
    go.visible = border.visible = active;
    open.visible = !active;
    stock.visible = slow === i;
  };
}
export function supermarket(root) {
  const scene = group(root),
    street = group(root),
    home = group(root);
  block(street);
  kitchen(home);
  tiles(scene, '#f1dac8', '#e7c8bc', 1.35);
  const roof = group(scene);
  box(roof, 0, 6.04, -2, 52, 0.13, 28, '#fff0da');
  for (let i = -6; i <= 6; i++) {
    const x = i * 3.25;
    box(roof, x, 5.92, 0, 0.11, 0.15, 25, '#b87247');
    for (let j = -1; j <= 1; j++)
      box(roof, x + 1.6, 5.91, j * 6, 0.38, 0.13, 4.2, new THREE.MeshBasicMaterial({ color: '#fffef1' }), 0.06);
    box(scene, x, 3, -10, 0.19, 6, 0.28, cream);
    box(scene, x, 1.72, -10, 3.25, 0.08, 0.22, cream);
    box(scene, x, 4.37, -10, 3.25, 0.12, 0.22, cream);
    tree(scene, x, -13 - (i % 2) * 2, 0.8 + (i % 3) * 0.13);
    box(scene, x, 2, -18, 3.16, 4.3, 3, i % 2 ? '#fab678' : '#ef8480');
    for (let j = -1; j <= 1; j++) box(scene, x + j * 0.9, 3, -16.43, 0.63, 0.87, 0.16, '#72afce');
    if (Math.abs(i) > 1) shelves(scene, i * 4.3, -6.9, i + 6);
  }
  box(scene, 0, 0.57, -10, 52, 1.14, 0.4, '#ffd088');
  box(scene, 0, 5.51, -9.91, 52, 1, 0.36, '#ffb652');
  for (const s of [-1, 1]) {
    const a = group(scene, s * 6.45, 0, -5.2);
    a.rotation.y = -s * 0.61;
    shelves(a, 0, 0, s + 1);
    for (let i = -1; i <= 1; i++) {
      const x = s * 3.54 + i * 1.12;
      box(scene, x, 0.53, -7.61, 1.12, 1.06, 1.5, '#ce7946', 0.05);
      for (let j = 0; j < 9; j++)
        ball(
          scene,
          x + ((j % 3) - 1) * 0.33,
          1.13 + (j === 4 ? 0.2 : 0),
          -7.52 + Math.floor(j / 3) * 0.28,
          0.18,
          0.19,
          0.18,
          ['#f44020', '#99c53f', '#ffad1b'][i + 1],
        );
    }
    for (let i = -4; i <= 4; i++) {
      const h = group(scene, s * 3.54 + i * 0.39, 3.72, -7.5),
        c = i % 2 ? cream : red;
      box(h, 0, 0, 0, 0.39, 0.14, 1.7, c, 0.04).rotation.x = 0.24;
      box(h, 0, -0.31, 0.8, 0.39, 0.32, 0.14, c, 0.07);
    }
    for (const x of [-1.69, 1.69]) box(scene, s * 3.54 + x, 1.77, -7.97, 0.08, 3.54, 0.08, '#88473d');
  }
  const sun = new THREE.MeshBasicMaterial({ color: '#fffad5', transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = -7; i <= 7; i++) {
    const m = box(scene, i * 3.45, 0.006, -1, 2.85, 0.006, 14, sun);
    m.rotation.y = 0.45;
    m.userData.noSolid = true;
  }
  for (let j = -1; j < 5; j++) {
    const unit = group(scene, -10.5, 0, -4 + j * 4.24);
    unit.rotation.y = Math.PI / 2;
    shelves(unit, 0, 0, j + 2);
  }
  box(scene, -11.1, 3, 0, 0.4, 6, 24, '#ffb35f');
  const registers = group(scene),
    lights = [-3.55, 0, 3.55].map((x, i) => checkout(registers, x - 0.86, -1.32, i + 1));
  const queue = group(scene);
  queue.name = 'Queue barrier';

  const lanes = group(scene);
  for (let j = -1; j <= 1; j++) {
    const x = j * 3.55;
    for (const s of [-1, 1]) box(lanes, x + s * 0.97, 0.016, 3.07, 0.055, 0.01, 7.4, sea);
    for (let k = 0; k < 4; k++) arrow(lanes, x, 1 + k * 1.95);
  }
  function arrow(p, x, z) {
    for (const s of [-1, 1]) box(p, x + s * 0.145, 0.02, z, 0.39, 0.012, 0.13, sea).rotation.y = -s * 0.65;
  }
  for (let j = 0; j < 5; j++) {
    const z = 2 + j * 2.1;
    arrow(queue, 0, z + 0.98);
    for (const x of [-1.12, 1.12]) {
      box(queue, x, 0.05, z, 0.46, 0.1, 0.46, '#354a64', 0.05);
      box(queue, x, 0.59, z, 0.092, 1.1, 0.092, sea);
      ball(queue, x, 1.18, z, 0.13, 0.13, 0.13, cream);
      if (j < 4 && x < 0) box(queue, x, 1.08, z + 1.05, 0.07, 0.14, 2.1, red);
    }
  }
  return (n, active) => {
    street.visible = n >= 8 && n <= 10;
    home.visible = n >= 16;
    scene.visible = !street.visible && !home.visible;
    registers.visible = n !== 7;
    queue.visible = n >= 11 && n <= 14;
    lanes.visible = n === 1 || n === 2;
    roof.visible = !lanes.visible && !queue.visible;
    lights.forEach((light, i) => light(active === i, n >= 11 ? 1 : lanes.visible ? 2 : 0));
  };
}

export function label(s, at, num, scale, fast = false, unit = 'min', shine = 0) {
  if (scale <= 0) return;
  s.cel(at, scale, (g, w) => {
    const c = fast ? '#008664' : '#b12b4b',
      rim = fast ? '#4bffb7' : '#ff9470';
    path(g, 'M-13 23 L0 38 L13 23Z', c, w);
    rect(g, -62, -26, 124, 54, 13, rim, w);
    rect(g, -58, -22, 116, 45, 10, grad(g, 0, -24, 0, 20, c, fast ? '#006969' : '#891b51'));
    path(g, 'M-50 -19 H-12 L-48 19 H-54 V-13Z', '#ffffff1f');
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = '#fffde8';
    g.font = '900 42px Arial';
    g.fillText(String(num), -18, 3, 56);
    g.font = 'bold 21px Arial';
    g.fillText(unit, 32, 7, 42);
    if (shine) sparkle(g, 52, -19, 13 * shine);
  });
}
export function bag(g, w) {
  g.save();
  g.translate(0, 10);
  path(g, 'M-16 17 Q-16 -15 0 -9 Q15 -7 16 17', null, 6, ink);
  path(g, 'M-16 17 Q-16 -15 0 -9 Q15 -7 16 17', null, 3, '#d37041');
  oval(g, 12, 10, 10, 10, '#ff5734', w);
  line(
    g,
    [
      [12, 2],
      [14, -3],
    ],
    2,
    '#387052',
  );
  rect(g, -25, 12, 50, 40, 3, grad(g, 0, 12, 4, 52, '#ffda83', '#dd884c'), w);
  rect(g, -27, 10, 54, 7, 2, '#ffc263', w);
  line(
    g,
    [
      [-14, 19],
      [-14, 47],
    ],
    1.4,
    '#d08c45',
  );
  g.restore();
}
export function streak(g, x, y, r) {
  for (let j = 0; j < 3; j++)
    line(
      g,
      [
        [x - r * (1 - j * 0.21), y + j * 7],
        [x, y + j * 7],
      ],
      3.5 - j * 0.6,
      '#fffffbea',
    );
}

function block(p) {
  tiles(p, '#db9c82', '#e9b89a', 1.8);
  const lit = new THREE.MeshBasicMaterial({ color: '#ffe9ac' });
  for (let i = -5; i <= 5; i++) {
    if (i === 2 || i === 1 || i === 0 || i === -1) continue;
    const x = i * 6,
      c = ['#317c98', '#d3484b', '#f3aa34', '#608f84'][(i + 8) % 4],
      h = 8 + Math.cos(i * 5) * 2;
    box(p, x, h / 2, -13, 5.95, h, 6, c, 0.11);
    box(p, x, h, -13, 6, 0.33, 6.3, cream, 0.08);
    for (let j = -1; j <= 1; j++) {
      for (let y = 4.7; y < h - 0.5; y += 2.1) {
        box(p, x + j * 1.8, y, -9.98, 1.41, 1.64, 0.18, cream, 0.03);
        box(p, x + j * 1.8, y, -9.86, 1.16, 1.45, 0.14, (i + j + Math.floor(y)) % 3 ? '#374967' : lit);
        box(p, x + j * 1.8, y, -9.75, 0.06, 1.45, 0.12, cream);
      }
      box(p, x + j * 1.75, 1.6, -9.85, 1.66, 3.2, 0.36, '#27456c', 0.08);
      box(p, x + j * 1.75, 1.78, -9.63, 1.42, 2.53, 0.1, '#62a3a4');
      box(p, x + j * 1.75, 1.38, -9.56, 1.3, 0.08, 0.06, cream);
    }
    for (let j = -5; j <= 5; j++) box(p, x + j * 0.53, 3.4, -9.15, 0.53, 0.22, 1.92, j % 2 ? cream : c, 0.045).rotation.x = 0.33;
    if (i % 2) tree(p, x, -8, 1.36);
    else {
      box(p, x + 2, 2.32, -7.8, 0.13, 4.64, 0.13, '#382d58');
      ball(p, x + 2, 4.75, -7.8, 0.41, 0.54, 0.41, lit);
      box(p, x + 2, 5.24, -7.8, 0.84, 0.12, 0.84, '#51445c', 0.06);
    }
  }

  const facade = group(p);
  box(facade, 0, 3, -5.74, 16, 6, 6.78, '#e86745', 0.12);
  box(facade, 0, 6, -5.74, 16.36, 0.28, 7.11, cream, 0.06);
  for (const side of [false, true]) {
    const wall = group(facade, side ? 8 : 0, 0, side ? -5.74 : -2.35);
    if (side) wall.rotation.y = Math.PI / 2;
    for (let i = 0; i < (side ? 4 : 9); i++) {
      const x = (i - (side ? 1.5 : 4)) * (side ? 1.61 : 1.76);
      box(wall, x, 1.52, 0.05, 1.54, 2.98, 0.1, sea);
      box(wall, x, 1.6, 0.14, 1.34, 2.68, 0.09, '#4d8ea5');
      box(wall, x, 1.07, 0.2, 1.38, 0.13, 0.06, cream);
      box(wall, x, 4.72, 0.04, 1.2, 1.37, 0.12, cream);
      box(wall, x, 4.72, 0.14, 1, 1.21, 0.11, '#513765');
      for (const j of [-1, 1]) {
        const c = j === 1 ? cream : '#128678';
        box(wall, x + j * 0.41, 3.41, 0.53, 0.82, 0.15, 1.15, c, 0.05).rotation.x = 0.28;
        box(wall, x + j * 0.41, 3.06, 1.07, 0.82, 0.44, 0.12, c, 0.04);
      }
    }
  }
  for (const x of [-11, -8, 13]) tree(p, x, 8.6, 0.8);
  for (const x of [-5, 0, 5]) {
    box(p, x, 0.27, -1.63, 3.3, 0.54, 0.77, sea, 0.08);
    for (let k = -3; k <= 3; k++) {
      ball(p, x + 0.46 * k, 0.59, -1.63, 0.34, 0.33, 0.35, k % 2 ? '#76ab46' : '#478448');
      ball(p, x + 0.46 * k, 0.86, -1.51, 0.1, 0.1, 0.1, k % 2 ? '#f9484e' : '#ffcb35');
    }
  }
  for (const x of [-4, 1, 5]) {
    box(p, x, 6.28, -6, 2, 0.6, 1.5, '#8399ac', 0.1);
    for (let k = -2; k <= 2; k++) box(p, x + k * 0.32, 6.63, -6, 0.15, 0.11, 1.23, '#485877', 0.02);
  }
  for (const x of [22, 27, 32]) {
    box(p, x, 4, -7, 4.88, 8, 9, '#ac5a77', 0.1);
    box(p, x, 8, -7, 5, 0.21, 9.2, cream);
  }
  for (let i = -9; i <= 9; i++) {
    const m = box(p, i * 2.9, 0.008, 0, 0.45, 0.012, 24, '#bd816b');
    m.rotation.y = 0.79;
    m.userData.noSolid = true;
  }
}
function kitchen(p) {
  const glow = new THREE.MeshBasicMaterial({ color: '#ffe39a' });
  tiles(p, '#976546', '#a06e4b');
  box(p, 0, 3, -6.5, 21, 6, 0.16, '#46a7a5');
  box(p, 0, 2.6, -6.28, 4, 3.5, 0.26, cream, 0.1);
  box(p, 0, 2.6, -6.11, 3.7, 3.2, 0.12, '#16224b');
  for (let j = -4; j <= 4; j++) {
    const h = 1.2 + 0.53 * Math.sin(j * 4);
    box(p, j * 0.4, 1 + h / 2, -6, 0.39, h, 0.08, '#273873');
    for (let i = 0; i < 3; i++) box(p, j * 0.4, 1 + h - i * 0.31, -5.94, 0.15, 0.13, 0.05, glow);
  }
  ball(p, 1.03, 3.48, -5.99, 0.41, 0.41, 0.06, glow);
  for (const x of [-0.75, 0.75]) box(p, x, 2.6, -5.88, 0.1, 3.25, 0.1, cream);
  box(p, 0, 2.5, -5.87, 3.72, 0.12, 0.09, cream);
  for (let j = -5; j <= 5; j++) {
    let x = j * 1.56;
    box(p, x, 0.72, -4.9, 1.55, 1.44, 1.51, '#dd8352', 0.08);
    box(p, x, 1.19, -4.1, 0.38, 0.075, 0.13, '#833554', 0.036);
    if (Math.abs(j) >= 2) {
      box(p, x, 3.67, -5.53, 1.55, 2.07, 1.24, '#faa744', 0.09);
      ball(p, x - 0.49, 3.15, -4.86, 0.094, 0.094, 0.12, cream);
      for (let i = -1; i <= 1; i++) {
        box(p, x + i * 0.46, 1.8, -4.82, 0.41, 0.59, 0.42, [cream, '#fb5640', '#efab1b'][i + 1], 0.1);
        box(p, x + i * 0.46, 2.12, -4.82, 0.38, 0.11, 0.38, '#39365c', 0.04);
      }
    }
  }
  box(p, 0, 1.47, -4.9, 17, 0.13, 1.68, cream, 0.05);
  for (const x of [-2.74, 2.74]) {
    box(p, x, 4.88, -3, 0.045, 3, 0.045, '#362e55');
    ball(p, x, 3.44, -3, 0.57, 0.4, 0.57, '#e84731');
    ball(p, x, 3.23, -3, 0.48, 0.22, 0.48, glow);
    const light = new THREE.PointLight('#ff8635', 16, 5);
    light.position.set(x, 3.02, -3.4);
    p.add(light);
  }
}

export function sundae(g, w, melt, straw = 0) {
  g.save();
  g.scale(0.81, 1);
  path(g, 'M-21 -12 L-16 15 Q0 22 16 15 L21 -12Z', grad(g, -21, 0, 21, 0, '#009195', '#50efd6', '#078c9f'), w);
  path(g, 'M-18 -3 Q0 2 18 -3 L17 4 Q0 10 -17 4Z', cream);
  oval(g, 0, -12, 21, 6, cream, w);
  oval(g, 0, -12, 19, 4, '#fb5f89');
  g.save();
  g.translate(0, -13);
  g.scale(1, 1 - 0.97 * melt);
  if (melt < 0.995) {
    path(
      g,
      'M-19 0 Q-24 -8 -16 -13 Q-17 -20 -11 -22 C-8 -37 14 -35 14 -19 Q22 -16 18 -9 Q25 1 14 2 Q6 5 -19 0Z',
      grad(g, -9, -27, 5, 6, '#fff0ba', '#ff9fab', '#ee4775'),
      w,
    );
    path(g, 'M-15 -13 Q-4 -9 10 -14 M-8 -22 Q-2 -19 5 -22', null, 2, '#d34368');
    oval(g, 3, -32, 6, 6, '#ec2446', w * 0.72);
    oval(g, 1, -34, 1.7, 1.7, '#fff');
    path(g, 'M5 -37 Q8 -44 15 -43', null, 2, '#295453');
  }
  g.restore();
  if (melt > 0.2) rect(g, 12, -12, 4, 15 * melt, 2, '#ff6992');
  if (straw) tube(g, 6, -13, -0.28);
  g.restore();
}
export function tube(g, x, y, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const p = [
    [0, 0],
    [0, -42],
    [13, -49],
  ];
  line(g, p, 7);
  line(g, p, 4, '#ffdf47');
  for (let j = 0; j < 5; j++)
    line(
      g,
      [
        [-1, -7 - j * 7],
        [1, -9 - j * 7],
      ],
      1.75,
      '#ee4a40',
    );
  g.restore();
}
