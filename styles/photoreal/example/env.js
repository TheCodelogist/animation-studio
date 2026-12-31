// The set: one car interior at dusk (car frame: +X forward, +Y up, +Z = driver's right = the open cutaway side, metres),
// procedural PBR maps, the dusk test-track exterior, the lights and the post chain (DOF, bloom, ACES, grain, vignette).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------- seeded noise (everything is a pure function of its inputs) ----------
function hash(x, y, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const mx = (v) => ((v % px) + px) % px, my = (v) => ((v % py) + py) % py;
  const a = hash(mx(xi), my(yi), s), b = hash(mx(xi + 1), my(yi), s), c = hash(mx(xi), my(yi + 1), s), d = hash(mx(xi + 1), my(yi + 1), s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
// tileable fbm on u, v in [0, 1): fu, fv = integer base frequencies
export function fbm(u, v, fu, fv, s, oct = 4) { let sum = 0, amp = 0.5, n = 0; for (let i = 0; i < oct; i++) { const k = 1 << i; sum += amp * vnoise(u * fu * k, v * fv * k, fu * k, fv * k, s + i * 17); n += amp; amp *= 0.5; } return sum / n; }
export const rnd = (i, s = 0) => hash(i, s, 7);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const canvasTex = (size, fill, srgb = false) => {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const p = fill(i % size, (i / size) | 0); img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = p[3] ?? 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
// fn(u, v) -> [height 0..1, roughness 0..1]  =>  { normalMap, roughnessMap } (material.roughness stays 1: the map IS the roughness)
function pbrMaps(size, fn, strength = 3) {
  const Hh = new Float32Array(size * size), R = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = fn(x / size, y / size); Hh[y * size + x] = o[0]; R[y * size + x] = o[1]; }
  const at = (x, y) => Hh[((y + size) % size) * size + ((x + size) % size)];
  const normalMap = canvasTex(size, (x, y) => { const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1);
    return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; });
  const roughnessMap = canvasTex(size, (x, y) => { const r = Math.min(1, Math.max(0, R[y * size + x])) * 255; return [r, r, r]; });
  return { normalMap, roughnessMap };
}
const rep = (m, u, v) => { for (const k of ['normalMap', 'roughnessMap', 'map']) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(u, v); m[k].needsUpdate = true; } return m; };

// ---------- materials ----------
export function makeMaterials() {
  const leather = pbrMaps(256, (u, v) => { const g = fbm(u, v, 40, 40, 1, 3), wear = fbm(u, v, 3, 3, 9, 3); return [Math.pow(g, 1.6), 0.5 + 0.28 * g - 0.18 * sstep(0.55, 0.75, wear)]; }, 5);
  const brushed = pbrMaps(512, (u, v) => { const s = 0.6 * fbm(u, v, 4, 360, 3, 2) + 0.4 * fbm(u, v, 8, 900, 5, 2), dust = fbm(u, v, 6, 6, 11, 4);
    const scratch = Math.max(0, 1 - Math.abs(((u * 7 + v * 2.3) % 1) - 0.5) * 300) * (fbm(u, v, 3, 3, 13, 2) > 0.6 ? 1 : 0);
    return [s * 0.5 + scratch * 0.4, 0.2 + 0.2 * s + 0.16 * sstep(0.5, 0.8, dust) + 0.15 * scratch]; }, 2);
  const weave = pbrMaps(256, (u, v) => { const n = 64, wu = Math.abs(Math.sin(u * Math.PI * n)), wv = Math.abs(Math.sin(v * Math.PI * n)), ch = (Math.floor(u * n) + Math.floor(v * n)) & 1;
    const h = ch ? wu * 0.8 : wv * 0.8; return [h, 0.48 + 0.12 * h + 0.12 * fbm(u, v, 5, 5, 21, 3)]; }, 2.5);
  const fine = pbrMaps(256, (u, v) => { const d = fbm(u, v, 96, 96, 41, 2); return [d, 0.78 + 0.2 * d]; }, 3);
  const scuff = pbrMaps(256, (u, v) => { const d = fbm(u, v, 5, 5, 51, 4), p = fbm(u, v, 48, 48, 53, 2);
    return [p * 0.25, 0.38 + 0.12 * p + 0.25 * sstep(0.6, 0.78, d)]; }, 2);
  const concrete = pbrMaps(256, (u, v) => { const d = fbm(u, v, 16, 16, 61, 5), pit = hash(Math.floor(u * 256), Math.floor(v * 256), 63) > 0.985 ? -0.4 : 0; return [d + pit, 0.82 + 0.15 * d]; }, 4);
  const asphalt = pbrMaps(256, (u, v) => { const d = fbm(u, v, 128, 128, 71, 2), w = fbm(u, v, 4, 4, 73, 3); return [d, 0.7 + 0.2 * d - 0.15 * sstep(0.6, 0.8, w)]; }, 4);
  // airbag nylon: fine plain weave (128 threads per tile) + thin ridged fold creases
  const nylon = pbrMaps(512, (u, v) => { const n = 128, wu = Math.abs(Math.sin(u * Math.PI * n)), wv = Math.abs(Math.sin(v * Math.PI * n)), ch = (Math.floor(u * n) + Math.floor(v * n)) & 1;
    const crease = Math.pow(1 - Math.abs(2 * fbm(u, v, 3, 5, 101, 3) - 1), 6), w = ch ? wu : wv;
    return [0.3 * w - 0.7 * crease, 0.46 + 0.12 * w + 0.14 * fbm(u, v, 4, 4, 103, 3) + 0.1 * crease]; }, 3);
  // soft-touch dash / cover: fine pebble grain with wipe marks and dust
  const soft = pbrMaps(256, (u, v) => { const g = fbm(u, v, 64, 64, 111, 2), wipe = fbm(u, v, 2, 6, 113, 3), dust = hash(Math.floor(u * 256), Math.floor(v * 256), 115) > 0.993 ? 1 : 0;
    return [g, 0.62 + 0.14 * g - 0.12 * sstep(0.55, 0.75, wipe) + 0.2 * dust]; }, 3);
  // satin dummy paint: orange-peel, scuff patches, fine scratches
  const satin = pbrMaps(256, (u, v) => { const p = fbm(u, v, 40, 40, 121, 2), sc = fbm(u, v, 5, 5, 123, 4), line = Math.max(0, 1 - Math.abs(((u * 11 - v * 3.7) % 1) - 0.5) * 220) * (fbm(u, v, 4, 4, 125, 2) > 0.58 ? 1 : 0);
    return [p * 0.2 - line * 0.5, 0.42 + 0.08 * p + 0.22 * sstep(0.58, 0.76, sc) + 0.2 * line]; }, 2.5);
  const dust = pbrMaps(256, (u, v) => { const d = fbm(u, v, 8, 8, 131, 4), sp = hash(Math.floor(u * 256), Math.floor(v * 256), 133) > 0.99 ? 1 : 0; return [d * 0.05, 0.02 + 0.08 * sstep(0.5, 0.8, d) + 0.15 * sp]; }, 0.5);
  const peel = pbrMaps(256, (u, v) => { const d = fbm(u, v, 32, 32, 81, 3); return [d * 0.15, 0.32 + 0.12 * fbm(u, v, 4, 4, 83, 3)]; }, 1.5);
  const P = (o, maps, nScale = 0.5) => new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, ...(maps ?? {}), normalScale: new THREE.Vector2(nScale, nScale), ...o });

  // barrier face: concrete with worn, muted yellow / black paint bands
  const stripe = canvasTex(256, (x, y) => { const u = x / 256, v = y / 256, band = Math.floor((u + v) * 6) & 1, wear = fbm(u, v, 8, 8, 91, 4);
    const c = band && wear < 0.62 ? [150, 128, 64] : [70, 68, 64], k = 0.85 + 0.3 * fbm(u, v, 32, 32, 93, 3); return c.map((q) => q * k); }, true);
  // crash-test target decal: yellow / black quadrants in a black ring
  const target = canvasTex(128, (x, y) => { const dx = x - 63.5, dy = y - 63.5, r = Math.hypot(dx, dy);
    if (r > 62) return [0, 0, 0, 0]; if (r > 55) return [18, 18, 18]; return (dx > 0) === (dy > 0) ? [20, 20, 18] : [178, 150, 62]; }, true);

  const M = {
    leather: rep(P({ color: '#2b2522', sheen: 0.25, sheenColor: new THREE.Color('#5a4a40'), sheenRoughness: 0.6 }, leather, 1.0), 12, 1),
    seat: rep(P({ color: '#3a3430', sheen: 0.3, sheenColor: new THREE.Color('#6a5a4c'), sheenRoughness: 0.6 }, leather, 0.7), 3, 3),
    steel: P({ color: '#c9c7c2', metalness: 1, anisotropy: 0.5 }, brushed, 0.25),
    // dummy joint caps / neck rings / D-ring / logo: plain brushed steel. Roughness 0.4 flat (a roughness map MULTIPLIES it and made
    // 0.08-0.2 mirror spots that bloomed white); brushing stays in the normal map; dim env so the room-env lamps do not flare
    joint: new THREE.MeshPhysicalMaterial({ color: '#8f8d89', metalness: 1, roughness: 0.4, emissive: new THREE.Color(0, 0, 0), emissiveIntensity: 0,
      normalMap: brushed.normalMap, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 0.35 }),
    darkMetal: P({ color: '#34363a', metalness: 1, clearcoat: 0.3, clearcoatRoughness: 0.3 }, brushed, 0.25),
    brass: P({ color: '#b89a5e', metalness: 1 }, brushed, 0.3),
    nylon: rep(P({ color: '#cfcbc2', sheen: 0.7, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4, side: THREE.DoubleSide }, nylon, 0.9), 5, 4),
    belt: rep(P({ color: '#2a2c2f', sheen: 0.5, sheenColor: new THREE.Color('#8890a0'), sheenRoughness: 0.5, side: THREE.DoubleSide }, weave, 0.6), 1, 24),
    dash: rep(P({ color: '#1f2022' }, soft, 0.6), 4, 4),
    cover: rep(P({ color: '#262523', clearcoat: 0.15, clearcoatRoughness: 0.5 }, soft, 0.6), 0.6, 0.6),
    glass: P({ color: '#e4eef2', transmission: 1, ior: 1.5, thickness: 0.006, side: THREE.DoubleSide }, dust, 0.2),
    paint: rep(P({ color: '#3a3f46', metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06 }, peel, 0.3), 4, 4),
    headliner: rep(P({ color: '#6b6761', sheen: 0.4, sheenColor: new THREE.Color('#8a857e') }, fine, 0.3), 4, 4),
    carpet: rep(P({ color: '#19191b' }, fine, 0.8), 6, 6),
    rubber: rep(P({ color: '#151515' }, fine, 0.4), 2, 2),
    dummy: rep(P({ color: '#a68b4a', clearcoat: 0.3, clearcoatRoughness: 0.45 }, satin, 0.5), 2, 2),
    suit: rep(P({ color: '#2f3337', sheen: 0.3, sheenColor: new THREE.Color('#556070') }, fine, 0.3), 3, 3),
    pcb: P({ color: '#1d3027', clearcoat: 0.6, clearcoatRoughness: 0.2 }, scuff, 0.3),
    chip: P({ color: '#121212' }, scuff, 0.2),
    gold: P({ color: '#d8b26a', metalness: 1 }, brushed, 0.2),
    wire: P({ color: '#6e2a22', clearcoat: 0.3 }, scuff, 0.3),
    pellet: P({ color: '#6d6a60', emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0 }, concrete, 0.6),
    burn: new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color('#ff8a3a'), emissiveIntensity: 0 }),
    concrete: rep(P({ color: '#8b8883' }, concrete, 0.8), 2, 2),
    barrier: P({ map: stripe, ...concrete, normalScale: new THREE.Vector2(0.8, 0.8) }),
    asphalt: rep(P({ color: '#2b2b2d' }, asphalt, 1), 80, 80),
    gauge: new THREE.MeshStandardMaterial({ color: '#0a0a0a', emissive: new THREE.Color('#ff9a40'), emissiveIntensity: 0.6, roughness: 0.3 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color('#ffb36b'), emissiveIntensity: 8 }),
    target: P({ map: target, transparent: true, clearcoat: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }, satin, 0.4),
    trees: P({ color: '#0d1014' }, fine, 0.5),
  };
  M.barrier.color = new THREE.Color('#ffffff');
  return M;
}

// ---------- geometry helpers ----------
export const box = (w, h, d, m, r = 0) => new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 4, r) : new THREE.BoxGeometry(w, h, d), m);
export const at = (o, x, y, z, rz = 0) => { o.position.set(x, y, z); o.rotation.z = rz; return o; };
const span = (x0, x1, y0, y1, z0, z1, m, r = 0) => at(box(x1 - x0, y1 - y0, z1 - z0, m, r), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// a box along the segment (ax, ay) -> (bx, by) in the XY plane, thickness t, depth d, at z
const strut = (ax, ay, bx, by, t, d, z, m) => { const L = Math.hypot(bx - ax, by - ay); return at(box(L, t, d, m), (ax + bx) / 2, (ay + by) / 2, z, Math.atan2(by - ay, bx - ax)); };

// windshield line: bottom (1.15, 1.0) -> top (0.42, 1.45)
export function buildCabin(car, M) {
  const add = (o) => { car.add(o); return o; };
  add(span(-1.1, 1.45, -0.05, 0, -0.78, 0.78, M.carpet));                                   // floor
  add(span(-1.1, 1.1, -0.32, -0.05, -0.8, 0.8, M.darkMetal));                               // floor pan / sills
  add(span(-1.1, 1.1, -0.3, 0.06, 0.74, 0.82, M.paint));                                     // near sill (cut edge)
  add(span(1.08, 1.16, 0, 0.75, -0.78, 0.78, M.dash));                                      // firewall
  add(strut(0.86, 0.0, 1.1, 0.34, 0.04, 1.5, 0, M.carpet));                                 // toe board
  add(at(box(0.5, 0.32, 1.52, M.dash, 0.06), 1.08, 0.86, 0));                               // dashboard
  add(at(box(0.18, 0.3, 1.4, M.dash, 0.04), 0.98, 0.56, 0));                                // knee bolster / lower dash
  add(at(box(0.14, 0.1, 0.36, M.dash, 0.035), 0.88, 1.02, 0, 0.25));                        // instrument binnacle
  for (const z of [-0.08, 0.08]) { const g = add(new THREE.Mesh(new THREE.CircleGeometry(0.045, 40), M.gauge)); g.position.set(0.85, 1.0, z); g.rotation.y = -Math.PI / 2; g.rotation.x = 0; g.rotateX(-0.25); }
  add(span(1.2, 2.7, 0.72, 0.8, -0.85, 0.85, M.paint));                                     // hood
  add(strut(1.25, 0.98, 1.1, 1.02, 0.05, 1.5, 0, M.dash));                                  // cowl
  const ws = add(strut(1.15, 1.0, 0.42, 1.45, 0.006, 1.42, 0, M.glass)); ws.userData.noSolid = true; ws.castShadow = false;   // windshield
  add(span(-1.1, 0.44, 1.45, 1.52, -0.8, 0.8, M.headliner));                               // roof
  add(strut(1.18, 0.99, 0.4, 1.47, 0.07, 0.08, -0.72, M.paint));                           // far A-pillar
  // far (driver's) door wall at z = -0.75
  add(span(-1.1, 1.08, 0.0, 0.95, -0.8, -0.75, M.paint));
  add(span(-1.0, 1.0, 0.1, 0.93, -0.755, -0.73, M.dash));                                   // door card
  add(at(box(0.5, 0.06, 0.08, M.seat, 0.02), 0.1, 0.62, -0.7));                            // armrest
  add(span(-1.1, 0.44, 1.38, 1.47, -0.8, -0.75, M.paint));                                  // window header
  add(span(-0.78, -0.62, 0.95, 1.38, -0.8, -0.73, M.paint));                                // B-pillar
  add(span(-1.1, -0.78, 0.95, 1.38, -0.8, -0.75, M.paint));                                 // rear quarter
  const wshape = new THREE.Shape([new THREE.Vector2(-0.62, 0.95), new THREE.Vector2(1.12, 0.95), new THREE.Vector2(0.53, 1.38), new THREE.Vector2(-0.62, 1.38)]);
  const win = add(new THREE.Mesh(new THREE.ShapeGeometry(wshape), M.glass)); win.position.z = -0.765; win.userData.noSolid = true; win.castShadow = false;
  // pedals
  for (const [z, h] of [[-0.12, 0.2], [0.02, 0.2], [0.14, 0.16]]) add(at(box(0.03, 0.1, 0.07, M.rubber, 0.008), 0.8, h, z, 0.5));
  // seat: base, cushion, backrest, headrest
  add(span(-0.25, 0.25, 0.04, 0.24, -0.21, 0.21, M.darkMetal));
  for (const z of [-0.2, 0.2]) add(span(-0.45, 0.45, 0.0, 0.04, z - 0.02, z + 0.02, M.steel));
  add(at(box(0.52, 0.12, 0.5, M.seat, 0.04), 0.03, 0.32, 0, 0.08));
  add(at(box(0.12, 0.66, 0.5, M.seat, 0.045), -0.235, 0.8, 0, 0.2));
  add(at(box(0.1, 0.2, 0.28, M.seat, 0.04), -0.31, 1.19, 0, 0.2));
  for (const z of [-0.07, 0.07]) add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 12), M.steel), -0.29, 1.08, z, 0.2));
}

export function buildExterior(ext, M) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M.asphalt); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.32; ground.receiveShadow = true; ground.userData.noSolid = true; ext.add(ground);
  const barrier = at(box(0.8, 1.8, 3.2, [M.barrier, M.barrier, M.concrete, M.concrete, M.concrete, M.concrete]), 3.1, 0.58, 0); barrier.name = 'barrier'; ext.add(barrier);
  for (const z of [-2.2, 2.2]) ext.add(at(box(1.2, 0.9, 0.5, M.concrete), 3.3, 0.13, z));
  // lamp poles along the far side, warm heads (the only true highlights outside: bloom)
  for (let i = -6; i <= 6; i++) { const x = i * 12 + 4;
    ext.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 7, 12), M.darkMetal), x, 3.2, -9));
    ext.add(at(box(0.6, 0.12, 0.25, M.darkMetal), x + 0.3, 6.7, -9));
    ext.add(at(box(0.4, 0.03, 0.18, M.lamp), x + 0.35, 6.63, -9)); }
  // dark tree line on the horizon
  const trees = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), M.trees, 90);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) { const s = 3 + 4 * rnd(i, 1); m4.compose(new THREE.Vector3(-120 + i * 2.8, -0.3 + s * 0.4, -55 - 10 * rnd(i, 2)), new THREE.Quaternion(), new THREE.Vector3(s, s * (1 + rnd(i, 3)), s)); trees.setMatrixAt(i, m4); }
  ext.add(trees);
}

export function buildSky(scene) {
  const stops = [[0, '#0e1729'], [0.4, '#2a3c5a'], [0.48, '#5e6070'], [0.5, '#a8704a'], [0.52, '#3a2c28'], [1, '#121110']];
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.material.color.setScalar(1.6); sky.userData.noSolid = true; sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog('#2a3346', 25, 140);
  return sky;
}

export function buildLights(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
  const key = new THREE.DirectionalLight('#b4c4dc', 3.2);                 // soft dusk window key from front-left-above
  key.position.set(0.5 + 3, 0.8 + 2.6, -1.4); key.target.position.set(0.5, 0.8, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 10 }); key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#6a8cc8', 0.6);                // cooler fill from the open side fill.position.set(-0.5, 1.6, 3); fill.target.position.set(0.4, 0.8, 0); scene.add(fill, fill.target);
  scene.add(new THREE.HemisphereLight('#4a5a78', '#1a1512', 0.55));
  pmrem.dispose();
}

// ---------- post: render -> DOF -> bloom -> ACES + sRGB -> grain + vignette ----------
const Grain = {
  uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, res: { value: new THREE.Vector2(1080, 1920) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
    void main() { vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; d.x *= res.x / res.y;
      c.rgb *= mix(0.7, 1.0, smoothstep(0.62, 0.22, length(d)));
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114)); c.rgb += (h(floor(vUv * res)) - 0.5) * 0.04 * (1.0 - 0.6 * l);
      gl_FragColor = vec4(c.rgb, 1.0); }`,
};
export function buildPost(renderer, scene, camera, hideForDepth) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  // contact shadows / AO in the crevices: bag on the wheel, dummy in the seat (radius in metres)
  const gtao = new GTAOPass(scene, camera, size.x, size.y); gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.5, thickness: 1, scale: 1.2 }); gtao.blendIntensity = 1;
  const bokeh = new BokehPass(scene, camera, { focus: 1, aperture: 0.004, maxblur: 0.008 });
  for (const p of [gtao, bokeh]) { const render = p.render.bind(p);   // sprites and glass stay out of the normal / depth passes
    p.render = (...a) => { const off = hideForDepth.filter((o) => o.visible); off.forEach((o) => { o.visible = false; }); render(...a); off.forEach((o) => { o.visible = true; }); }; }
  composer.addPass(gtao); composer.addPass(bokeh);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.2, 0.4, 1.3));   // only true highlights
  composer.addPass(new OutputPass());
  const grain = new ShaderPass(Grain); grain.uniforms.res.value.set(size.x, size.y); composer.addPass(grain);
  return { composer, bokeh, grain };
}
