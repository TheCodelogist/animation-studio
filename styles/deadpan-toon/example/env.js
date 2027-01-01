import * as THREE from 'three';
import { group, box, ball, tree, tiles, oval, rect, path, line, ink, grad } from 'styles/deadpan-toon/toon.js';

export const crew = [
  { top: '#ff5526', trim: '#e13419', skin: '#ffffff' },
  { cut: 'wool', hair: '#382742', top: '#dc455b', trim: '#fff4b3', skin: '#b2725b', stripe: true, size: .89, seed: 3 },
  { cut: 'wave', hair: '#a9a6ba', top: '#168c97', trim: '#c2ffee', skin: '#ffe0bd', glasses: true, size: 1.12, bold: true, seed: 6 },
  { cut: 'bob', hair: '#341e47', top: '#ad55bc', trim: '#ffd761', skin: '#f4bc98', size: .97, lash: true, seed: 8 }
];
export function pier(scene) {
  const p = group(scene);
  tiles(p, '#f8bc78', '#fabf84', 1.3);
  for (let i = -15; i <= 15; i++) {
    const x = i * 2;
    box(p, x, .73, -3.4, .16, 1.46, .16, '#fef7df', .04);
    ball(p, x, 1.49, -3.4, .16, .16, .16, '#fff6df');
    for (let j = 0; j < 4; j++) box(p, x + j * .5, .62, -3.4, .06, 1.18, .06, '#538aa7');
    box(p, x, .012, -2.55, .16, .012, 1.85, '#c68962').rotation.y = .47;
  }
  for (const y of [.18, 1.23]) box(p, 0, y, -3.4, 64, .13, .2, '#faf3d9', .05);
  box(p, 0, .014, -1.87, 63, .015, .13, '#ce916d');
  box(p, 0, .035, -25, 90, .05, 42, '#21bfea');
  for (let i = 0; i < 86; i++) box(p, 18 * Math.sin(i * 73), .07, -5 - i * .27, 1 + Math.cos(i), .01, .09, '#a3f3ff');
  for (let i = -6; i < 7; i++) ball(p, i * 5, .2, -28, 6, 2 + (i * i % 5), 4, '#68bf96');
  for (let i = -5; i <= 5; i++) {
    const t = group(p, i * 6, 5 + Math.cos(i * 6.9) * 2, -21);
    for (let j = -1; j <= 1; j++) ball(t, 1.4 * j, 0, 0, 1.8, j ? .6 : 1.3, 1, '#fffdf2');
  }
  const boats = [];
  for (let i = 0; i < 5; i++) {
    const boat = group(p, i * 6 - 11, 0, -10 - i % 2 * 6);
    boats.push(boat);
    box(boat, .1, .31, 0, 2.5, .48, 1, '#e14734', .23);
    box(boat, 0, 1.7, 0, .055, 3, .055, '#6c547b');
    const sail = new THREE.BufferGeometry().setFromPoints([[.06, .57], [1.49, .57], [.06, 2.96]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    boat.add(new THREE.Mesh(sail, new THREE.MeshBasicMaterial({ color: '#fff9e9', side: THREE.DoubleSide })));
    box(boat, .61, .94, .03, 1.13, .16, .02, '#ffbe31');
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = group(p, s * (6 + i * 2.9), 0, -7);
      const c = ['#ff6f54', '#ffb733', '#2d9be0', '#44b99c'][i];
      box(t, 0, 1.68, 0, 2.83, 3.36, 3, c, .12);
      box(t, 0, 1.1, 1.52, 1.28, 2.2, .1, '#fff7dd');
      box(t, 0, 1, 1.59, 1.05, 2, .08, '#619eb4');
      for (let j = -4; j <= 4; j++) box(t, j * .32, 2.66, 1.99, .32, .22, 1.2, j % 2 ? c : '#fff9ef', .04).rotation.x = .36;
      box(t, 0, 3.4, 0, 3, .23, 3.3, '#fcf9dc', .1);
    }
    tree(p, s * 5, -2.8, 1.2); tree(p, s * 8, -2.5, 1.5);
    const lamp = group(p, s * 3.9, 0, -3);
    box(lamp, 0, 1.8, 0, .11, 3.6, .11, '#345484', .04);
    ball(lamp, 0, 3.65, 0, .32, .38, .32, '#fffedf');
    box(lamp, 0, 4, 0, .72, .13, .62, '#345484', .06);
  }
  const flags = group(p, 0, 4.1, -3.2);
  for (let i = -18; i <= 18; i++) {
    let h = .6 * Math.cos(i * .19);
    box(flags, i * .56, -h, 0, .59, .035, .035, '#83574a').rotation.z = .2 * Math.sin(i * .19);
    const triangle = new THREE.BufferGeometry().setFromPoints([[-.26, 0], [0, -.49], [.26, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const flag = new THREE.Mesh(triangle, new THREE.MeshBasicMaterial({ color: ['#ff554b', '#fff6da', '#168bdb', '#ffbf24'][(i + 20) % 4], side: THREE.DoubleSide }));
    flag.position.set(i * .56, -h, .01); flag.rotation.z = .2 * Math.sin(i * .19); flags.add(flag);
  }
  return t => {
    flags.rotation.x = .15 * Math.sin(t * 3);
    boats.forEach((boat, i) => {
      boat.position.y = .043 * Math.sin(t * 3 + i);
      boat.rotation.z = .059 * Math.cos(t * 2 + i);
    });
  };
}
export function cameraBody(g, w, press, lit) {
  rect(g, -34, -21, 68, 42, 7, '#fff9dc', w);
  rect(g, -29, -26 + press * 4, 14, 5, 2, '#ff5d34', w);
  rect(g, -34, -12, 68, 27, 3, grad(g, 0, -12, 0, 15, '#ffca45', '#fa9230'), w);
  rect(g, 13, -19, 14, 6, 2, '#fff', w * .72);
  for (let x = 15; x < 27; x += 2) line(g, [[x, -18], [x, -14]], .65, '#cabed5');
  for (const [r, c] of [[19, '#fffce9'], [15, '#435287'], [11, ink], [7, '#3854b4']]) oval(g, 0, 1, r, r, c, w * .72);
  path(g, 'M-13 4 L2 -12 L8 -10 L-10 9Z', '#ffffff34');
  oval(g, -5, -4, 3, 3, 'white'); oval(g, 4, 5, 1, 1, 'white');
  if (lit) oval(g, 24, 1, 7, 7, '#fff8c569');
  oval(g, 24, 1, 3, 3, lit ? '#fff692' : '#d73343', w);
}
export function gull(g, w, f, spread, tuck = 1) {
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1); g.rotate(spread * (.36 * tuck * Math.sin(f * .66) - .52) + (1 - tuck) * 1.49);
    path(g, 'M10 7 Q27 -12 72 2 Q56 6 51 11 Q53 18 39 16 Q27 29 10 17Z', '#e6e7ff', w);
    path(g, 'M51 1 Q60 0 72 2 Q56 6 51 11Z', '#494675', w * .7); g.restore();
  }
  oval(g, 0, 16, 23, 25, grad(g, 0, 4, 0, 40, '#fff', '#dfdffb'), w);
  oval(g, 0, -8, 28, 25, '#fffdf7', w);
  for (const s of [-1, 1]) {
    oval(g, s * 12, -7.4, 4, 3.8, ink);
    line(g, [[s * 8, -16], [s * 16, -16 + s * 2]], 2.1);
    line(g, [[s * 7, -10], [s * 17, -10]], 2);
  }
  path(g, 'M-11 1 Q0 -9 11 1 L3 11 Q0 14 -3 11Z', '#ffad22', w);
  line(g, [[-3, 1], [2, 1]], 1.5, '#fff2a5');
}
