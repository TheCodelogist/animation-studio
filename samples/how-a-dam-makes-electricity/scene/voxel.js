// Voxel helpers: a sparse cube set and a mesher that emits only visible faces with baked per-vertex corner AO
// (0-3 occluding neighbours -> 1 / 0.8 / 0.6 / 0.45) and +-5 % brightness jitter per cube, into one BufferGeometry.
import * as THREE from 'three';

export const V = 0.2;                                              // one voxel = 0.2 m
const key = (i, j, k) => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);

export class Vox {
  constructor() { this.m = new Map(); }
  set(i, j, k, hex) { this.m.set(key(i, j, k), hex); return this; }
  get(i, j, k) { return this.m.get(key(i, j, k)); }
  has(i, j, k) { return this.m.has(key(i, j, k)); }
  del(i, j, k) { this.m.delete(key(i, j, k)); }
  *cells() { for (const [q, hex] of this.m) { const k = q % 1024 - 512, j = Math.floor(q / 1024) % 1024 - 512, i = Math.floor(q / 1048576) - 512; yield [i, j, k, hex]; } }
}

// seeded hash -> [0, 1)
export function hash(i, j = 0, k = 0, s = 0) {
  let h = Math.imul((i * 73856093) ^ (j * 19349663) ^ (k * 83492791) ^ (s * 40503 + 7), 0x5bd1e995);
  h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2d); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// u x v = n, so corners (0,0) (1,0) (1,1) (0,1) run counter-clockwise seen from outside
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
// AO levels are on-screen (sRGB) brightness; vertex colours are linear, so ^2.2 (applied linearly they read far too weak)
const AO = [1, 0.8, 0.6, 0.45].map((b) => b ** 2.2), CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

// occ(i, j, k): is the neighbour solid (its shared face is skipped); shade: what darkens corners (default occ)
export function voxGeometry(vox, { occ = (i, j, k) => vox.has(i, j, k), shade = occ, jitter = 0.05, seed = 0 } = {}) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  for (const [i, j, k, hex] of vox.cells()) {
    c.setHex(hex); const jit = 1 + (hash(i, j, k, seed) * 2 - 1) * jitter;
    for (const f of FACES) {
      const [nx, ny, nz] = f.n, qi = i + nx, qj = j + ny, qk = k + nz;
      if (occ(qi, qj, qk)) continue;
      const o = [i + Math.max(nx, 0), j + Math.max(ny, 0), k + Math.max(nz, 0)], b = [], base = pos.length / 3;
      for (const [cu, cv] of CORNERS) {
        const du = cu ? 1 : -1, dv = cv ? 1 : -1;
        const s1 = shade(qi + f.u[0] * du, qj + f.u[1] * du, qk + f.u[2] * du) ? 1 : 0;
        const s2 = shade(qi + f.v[0] * dv, qj + f.v[1] * dv, qk + f.v[2] * dv) ? 1 : 0;
        const cr = shade(qi + f.u[0] * du + f.v[0] * dv, qj + f.u[1] * du + f.v[1] * dv, qk + f.u[2] * du + f.v[2] * dv) ? 1 : 0;
        const br = AO[s1 && s2 ? 3 : s1 + s2 + cr] * jit; b.push(br);
        pos.push((o[0] + f.u[0] * cu + f.v[0] * cv) * V, (o[1] + f.u[1] * cu + f.v[1] * cv) * V, (o[2] + f.u[2] * cu + f.v[2] * cv) * V);
        nor.push(nx, ny, nz); col.push(c.r * br, c.g * br, c.b * br);
      }
      // flip the diagonal so it runs through the darker pair: the AO gradient then interpolates without a crease
      if (b[0] + b[2] > b[1] + b[3]) idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
