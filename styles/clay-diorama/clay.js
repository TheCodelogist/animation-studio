// Clay stop-motion diorama look in three.js (calibrated example: styles/clay-diorama/example).
//   import { PAL, clay, lumpy, lightDiorama, backdrop, tiltShift, stepped } from 'styles/clay-diorama/clay.js';
// - clay(color, { rough, dents }) : plasticine. Matte, soft sheen, thumb dents and tool marks in a normal map made in code.
// - lumpy(geometry, amount, seed)  : hand-shaped, slightly uneven forms (use on every rounded part).
// - lightDiorama(ctx, { key, fill }): warm soft key light with real soft shadows, cool fill, a rim light; turns shadows on.
// - backdrop(scene, color)         : a curved paper sweep behind the set, like a tabletop studio.
// - tiltShift(ctx, { focus, amount }): miniature-model blur above and below a sharp band. Pass it as plan.render.
// - stepped(t, fps = 12)           : stop-motion time. Animate characters and props with stepped(t); keep the camera smooth.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';

// warm, slightly dusty plasticine colours (never pure white or black)
export const PAL = {
  cream: '#f2e3c6', butter: '#f4c95d', tomato: '#e4573d', coral: '#ef8a6b', mint: '#8fd1b5', teal: '#3f9c9a',
  sky: '#9cc9e8', navy: '#2f4a7a', plum: '#7d4f8c', wood: '#b9824f', choco: '#6b4433', grey: '#9a9aa3', skin: '#f0b48f', ink: '#2b2230',
};

// ---- the plasticine normal map: soft noise + thumb dents + a few tool strokes, made once per seed
const maps = new Map();
function clayNormal(seed = 1, dents = 1) {
  const key = `${seed}:${dents}`; if (maps.has(key)) return maps.get(key);
  const N = 256, h = new Float32Array(N * N);
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = 0.08 * Math.sin(x * 0.07 + y * 0.05) + 0.06 * Math.sin(x * 0.19 - y * 0.13 + seed);
  for (let k = 0; k < 18 * dents; k++) {   // thumb dents: shallow round pits
    const cx = rnd() * N, cy = rnd() * N, r = 10 + rnd() * 22, d = 0.5 + rnd() * 0.6;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const q = Math.hypot(x, y) / r; if (q > 1) continue;
      const X = (Math.round(cx + x) + N) % N, Y = (Math.round(cy + y) + N) % N; h[Y * N + X] -= d * (1 - q * q) ** 2; }
  }
  for (let k = 0; k < 6 * dents; k++) {    // tool strokes: short shallow grooves
    let x = rnd() * N, y = rnd() * N; const a = rnd() * Math.PI, L = 20 + rnd() * 40;
    for (let i = 0; i < L; i++) { x += Math.cos(a); y += Math.sin(a); for (let w = -1; w <= 1; w++) { const X = (Math.round(x) + N) % N, Y = (Math.round(y + w) + N) % N; h[Y * N + X] -= 0.25; } }
  }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const H = (xx, yy) => h[((yy + N) % N) * N + ((xx + N) % N)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * 1.6, dy = (H(x, y + 1) - H(x, y - 1)) * 1.6, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    data[i] = (-dx / l * 0.5 + 0.5) * 255; data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; data[i + 2] = (1 / l * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  maps.set(key, t); return t;
}

export function clay(color, { rough = 0.82, dents = 1, repeat = 1.5, seed = 1, strength = 0.55 } = {}) {
  const n = clayNormal(seed, dents).clone(); n.repeat.set(repeat, repeat); n.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(strength, strength) });
}

export function lumpy(geometry, amount = 0.05, seed = 1) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(), p = g.attributes.position, v = new THREE.Vector3();
  const n = (x, y, z) => Math.sin(x * 2.7 + seed) * Math.sin(y * 3.1 + seed * 1.3) * Math.sin(z * 2.3 + seed * 0.7) + 0.4 * Math.sin(x * 6.1 + z * 4.3 + seed);
  g.computeBoundingSphere(); const R = g.boundingSphere.radius || 1;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + amount * n(v.x / R, v.y / R, v.z / R); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.deleteAttribute('normal');
  // weld so shading stays smooth across the seams
  const map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) { const kk = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let j = map.get(kk); if (j === undefined) { j = pos.length / 3; map.set(kk, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals();
  // a planar uv so the dent map lands on the surface
  const uv = new Float32Array((pos.length / 3) * 2); for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3] + pos[i * 3 + 2] * 0.7; uv[i * 2 + 1] = pos[i * 3 + 1]; }
  o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return o;
}

export function lightDiorama({ scene, renderer }, { key = '#ffe2bd', fill = '#a9c6ff', keyDir = [-4, 7, 5], size = 8 } = {}) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const k = new THREE.DirectionalLight(key, 2.6); k.position.set(...keyDir); k.castShadow = true;
  k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 6; k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02;
  Object.assign(k.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 40 });
  const hemi = new THREE.HemisphereLight(fill, '#e8c9a0', 1.1);
  const rim = new THREE.DirectionalLight('#ffffff', 0.7); rim.position.set(3, 4, -6);
  scene.add(k, hemi, rim);
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { key: k, hemi, rim };
}

export function backdrop(scene, color = PAL.cream, { w = 30, h = 14, depth = 10, back = -1.4 } = {}) {
  // floor that curves up into a wall (a paper sweep), so there is no horizon line
  const shape = new THREE.Shape(); shape.moveTo(-depth, 0); shape.lineTo(0, 0); shape.quadraticCurveTo(3, 0, 3, 3); shape.lineTo(3, h);
  const pts = shape.getPoints(24).map((p) => new THREE.Vector2(p.x, p.y));
  const g = new THREE.BufferGeometry(), verts = [], ix = [];
  pts.forEach((p, i) => { verts.push(-w / 2, p.y, -p.x, w / 2, p.y, -p.x); if (i) { const a = (i - 1) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }));
  // the floor runs toward the camera (+z), the curve and the wall stand behind the set (-z)
  m.receiveShadow = true; m.userData.noSolid = true; m.position.z = back;
  scene.add(m); return m;
}

// plan.render = tiltShift(ctx): renders the scene, blurs above and below the focus band (0 = bottom, 1 = top of frame)
export function tiltShift({ renderer, scene, camera }, { focus = 0.45, amount = 2.2 } = {}) {
  const size = renderer.getSize(new THREE.Vector2()), composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  const hp = new ShaderPass(HorizontalTiltShiftShader), vp = new ShaderPass(VerticalTiltShiftShader);
  hp.uniforms.h.value = amount / size.x; vp.uniforms.v.value = amount / size.y; hp.uniforms.r.value = vp.uniforms.r.value = focus;
  composer.addPass(hp); composer.addPass(vp); composer.addPass(new OutputPass());
  return () => composer.render();
}

// stop-motion: time held for 1/fps seconds, then a jump (characters and props; the camera stays smooth)
export const stepped = (t, fps = 12) => Math.floor(t * fps) / fps;
