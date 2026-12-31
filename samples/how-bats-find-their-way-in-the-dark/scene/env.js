// Ink silhouette set: a porch at dusk seen side-on. Flat black shapes in xy planes at different depths, a gradient sky with a low sun.
// Layers (z): porch, woman, lamp, bat, moths 0..0.4 (pure black) | tree -1.52 | fence -4 | near hills -25 | mid hills -60 | far hills -120 | sky -160.
import * as THREE from 'three';

export const INK = '#0a0a0f';
const HAZE = '#f2a06b';                                   // sky colour at the horizon: far layers fade toward it
export const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const mixHex = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(255 * (v + (B[i] - v) * k)).toString(16).padStart(2, '0')).join(''); };
export const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- flat shape helpers ----------
export const poly = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath(); return s; };
export const circle = (x, y, r, holes = []) => { const s = new THREE.Shape(); s.absarc(x, y, r, 0, Math.PI * 2, false);
  for (const [hx, hy, hr] of holes) { const p = new THREE.Path(); p.absarc(hx, hy, hr, 0, Math.PI * 2, true); s.holes.push(p); } return s; };
// capsule from a to b, width w at a and w2 at b
export const limb = (a, b, w, w2 = w) => { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), pts = [];
  for (let i = 0; i <= 8; i++) { const t = ang - Math.PI / 2 + Math.PI * i / 8; pts.push([b[0] + Math.cos(t) * w2 / 2, b[1] + Math.sin(t) * w2 / 2]); }
  for (let i = 0; i <= 8; i++) { const t = ang + Math.PI / 2 + Math.PI * i / 8; pts.push([a[0] + Math.cos(t) * w / 2, a[1] + Math.sin(t) * w / 2]); }
  return poly(pts); };
// pointed leaf from its stalk at (x, y) along angle ang, length L, half width w
export const leaf = (x, y, ang, L, w) => { const pts = [], c = Math.cos(ang), s = Math.sin(ang);
  for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push([u * L, w * Math.sin(Math.PI * u) * (1 - 0.3 * u)]); }
  for (let i = 5; i >= 1; i--) { const u = i / 6; pts.push([u * L, -w * Math.sin(Math.PI * u) * (1 - 0.3 * u)]); }
  return poly(pts.map(([px, py]) => [x + px * c - py * s, y + px * s + py * c])); };
export const flat = (shapes, color = INK) => new THREE.Mesh(new THREE.ShapeGeometry(shapes, 8), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));

// ---------- sky: vertical gradient indigo -> magenta -> gold, low sun with bloom (raw sRGB out) ----------
function buildSky() {
  const m = new THREE.ShaderMaterial({ depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP;
      vec3 C(float r, float g, float b){ return vec3(r, g, b) / 255.; }
      void main(){ float y = vP.y;
        vec3 c = C(255., 214., 140.);
        c = mix(c, C(255., 164., 92.), smoothstep(1., 11., y));
        c = mix(c, C(232., 93., 122.), smoothstep(11., 26., y));
        c = mix(c, C(162., 55., 138.), smoothstep(26., 44., y));
        c = mix(c, C(75., 36., 112.), smoothstep(44., 64., y));
        c = mix(c, C(28., 22., 72.), smoothstep(64., 88., y));
        c = mix(c, C(14., 12., 42.), smoothstep(88., 120., y));
        float d = length(vP - vec2(1.5, 7.5));
        c += vec3(1., .78, .45) * (0.5 * exp(-d / 16.) + 0.25 * exp(-d / 5.));
        c = mix(c, vec3(1., .95, .8), smoothstep(5.2, 4.6, d));
        gl_FragColor = vec4(min(c, vec3(1.)), 1.); }` });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(420, 340), m); sky.position.set(0, 40, -160); sky.renderOrder = -10; return sky;
}

function hills(z, x0, x1, fn, k, extra = []) {
  const pts = [[x0, -80]]; for (let i = 0; i <= 300; i++) { const x = x0 + (x1 - x0) * i / 300; pts.push([x, fn(x)]); } pts.push([x1, -80]);
  const m = flat([poly(pts), ...extra], mixHex(INK, HAZE, k)); m.position.z = z; return m;
}

// ---------- porch, lamp ----------
export const LAMP = [0.55, 1.77, 0];
function buildPorch() {
  const S = [];
  S.push(poly([[-6, -5], [8, -5], [8, 0], [-6, 0]]));                                          // floor (runs past the right frame edge)
  S.push(poly([[-6, 0.0], [8, 0.0], [8, 0.05], [-6, 0.05]]));
  S.push(poly([[-1.32, 0], [-1.2, 0], [-1.2, 2.62], [-1.32, 2.62]]));                          // posts
  S.push(poly([[1.62, 0], [1.72, 0], [1.72, 2.62], [1.62, 2.62]]));
  S.push(poly([[-6, 2.58], [1.95, 2.58], [1.95, 2.72], [-6, 3.7]]));                           // roof
  S.push(poly([[1.62, 2.6], [1.62, 2.36], [1.66, 2.36], [1.66, 2.5], [1.4, 2.6]]));            // bracket
  S.push(poly([[-1.2, 2.6], [-1.2, 2.36], [-1.16, 2.36], [-1.16, 2.5], [-0.94, 2.6]]));
  S.push(limb([0.75, 0.86], [1.67, 0.86], 0.045));                                             // railing
  S.push(limb([0.75, 0.12], [1.67, 0.12], 0.03));
  for (let x = 0.8; x < 1.62; x += 0.105) S.push(limb([x, 0.12], [x, 0.86], 0.022));
  S.push(limb([0.75, 0], [0.75, 0.9], 0.05));
  // lamp: chain, cap, frame bars, bottom
  S.push(limb([0.55, 2.6], [0.55, 1.98], 0.012));
  for (let y = 2.55; y > 2.0; y -= 0.045) S.push(circle(0.55, y, 0.011, [[0.55, y, 0.005]]));
  S.push(poly([[0.42, 1.91], [0.68, 1.91], [0.61, 1.99], [0.49, 1.99]]));
  S.push(circle(0.55, 2.0, 0.018));
  S.push(limb([0.47, 1.63], [0.44, 1.91], 0.014)); S.push(limb([0.63, 1.63], [0.66, 1.91], 0.014)); S.push(limb([0.55, 1.63], [0.55, 1.91], 0.008));
  S.push(poly([[0.45, 1.6], [0.65, 1.6], [0.59, 1.55], [0.51, 1.55]])); S.push(poly([[0.53, 1.555], [0.57, 1.555], [0.55, 1.51]]));
  const porch = flat(S);
  const glass = flat([poly([[0.47, 1.6], [0.63, 1.6], [0.66, 1.92], [0.44, 1.92]])], '#ffd98a'); glass.position.z = -0.002;
  const glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uI: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uI; varying vec2 vU; void main(){ float d = length(vU); float a = pow(max(0., 1. - d), 2.4) * uI; gl_FragColor = vec4(vec3(1., .78, .42), a * .85); }' });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), glowMat); glow.position.set(LAMP[0], LAMP[1], -0.3); glow.userData.noSolid = true;
  return { porch, glass, glow };
}

// ---------- the woman, seated in profile facing +x, reading ----------
export const WOMAN_X = -0.5;
export function buildWoman() {
  const g = new THREE.Group(); g.position.x = WOMAN_X;
  const S = [];
  // chair (gap between its back and her back)
  S.push(limb([-0.42, 0], [-0.47, 1.08], 0.04)); S.push(limb([-0.47, 0.45], [0.12, 0.45], 0.05));
  S.push(limb([0.08, 0.45], [0.08, 0], 0.035)); S.push(limb([-0.3, 0.45], [-0.32, 0], 0.035));
  S.push(limb([-0.47, 0.98], [-0.44, 0.7], 0.03));
  // body
  S.push(poly([[-0.27, 0.47], [0.02, 0.47], [0.03, 0.62], [0.0, 0.8], [-0.04, 0.92], [-0.08, 0.99], [-0.2, 1.0], [-0.26, 0.88], [-0.29, 0.66]]));
  S.push(limb([-0.05, 0.52], [0.28, 0.55], 0.13, 0.1)); S.push(limb([0.28, 0.55], [0.3, 0.07], 0.09, 0.06));
  S.push(poly([[0.26, 0.0], [0.43, 0.0], [0.41, 0.05], [0.3, 0.09]]));
  S.push(limb([-0.12, 0.93], [-0.04, 0.68], 0.065)); S.push(limb([-0.04, 0.68], [0.2, 0.8], 0.055, 0.045)); S.push(circle(0.2, 0.8, 0.03));
  // book: open V toward her face, spine in the hand
  const SP = [0.23, 0.82], pg = (deg) => limb(SP, [SP[0] + 0.15 * Math.cos(deg * Math.PI / 180), SP[1] + 0.15 * Math.sin(deg * Math.PI / 180)], 0.014, 0.01);
  S.push(pg(95)); S.push(pg(175));
  g.add(flat(S));
  const page = new THREE.Group(); page.position.set(SP[0], SP[1], 0.001); page.add(flat([limb([0, 0], [0.15, 0], 0.012, 0.008)])); page.rotation.z = 95 * Math.PI / 180; g.add(page);
  // head on a neck pivot: profile with nose and chin, hair bun
  const head = new THREE.Group(); head.position.set(-0.1, 1.04, 0);
  head.add(flat([circle(0.02, 0.12, 0.1), poly([[0.1, 0.14], [0.145, 0.09], [0.105, 0.08]]), poly([[0.04, 0.03], [0.11, 0.055], [0.115, 0.1], [0.05, 0.1]]),
    circle(-0.09, 0.17, 0.055), poly([[-0.1, 0.2], [-0.14, 0.1], [-0.05, 0.06]]), limb([-0.03, -0.07], [0.0, 0.06], 0.075)]));
  head.rotation.z = -0.18; g.add(head);
  return { group: g, head, page };
}
export const HEAD = [WOMAN_X - 0.06, 1.15, 0];

// ---------- bat (faces +x; flip with scale.x), lacy wings on shoulder pivots ----------
export function buildBat() {
  const g = new THREE.Group();
  g.add(flat([
    (() => { const s = new THREE.Shape(); s.absellipse(0, 0, 0.075, 0.034, 0, Math.PI * 2, false, 0); return s; })(),
    circle(0.07, 0.012, 0.032, [[0.082, 0.02, 0.0065]]),                                                    // head with a cut-out eye
    poly([[0.052, 0.03], [0.064, 0.088], [0.078, 0.036]]), poly([[0.074, 0.036], [0.094, 0.082], [0.099, 0.026]]),   // ears
    poly([[0.095, -0.006], [0.132, 0.006], [0.098, 0.03]]),                                                 // snout
    poly([[-0.065, -0.012], [-0.115, -0.035], [-0.075, 0.012]]),                                            // feet / tail
  ]));
  const wing = () => { const s = new THREE.Shape();
    s.moveTo(0.02, -0.01); s.lineTo(0.06, 0.13); s.lineTo(0.035, 0.25);
    s.quadraticCurveTo(-0.005, 0.19, -0.04, 0.21); s.quadraticCurveTo(-0.06, 0.15, -0.11, 0.15);
    s.quadraticCurveTo(-0.09, 0.08, -0.14, 0.05); s.quadraticCurveTo(-0.08, 0.02, -0.07, -0.015); s.closePath();
    for (const [hx, hy, hr] of [[-0.03, 0.13, 0.007], [-0.075, 0.1, 0.006], [0.0, 0.08, 0.006]]) { const p = new THREE.Path(); p.absarc(hx, hy, hr, 0, Math.PI * 2, true); s.holes.push(p); }
    return s; };
  const near = new THREE.Group(), far = new THREE.Group();
  near.position.set(0.02, 0.015, 0.004); far.position.set(0.01, 0.018, -0.004); far.scale.setScalar(0.88);
  near.add(flat([wing()])); far.add(flat([wing()]));
  g.add(near, far);
  return { group: g, near, far };
}

// ---------- moth (faces +x) ----------
export function buildMoth() {
  const g = new THREE.Group();
  g.add(flat([limb([-0.035, 0], [0.03, 0.004], 0.02, 0.016), limb([0.03, 0.008], [0.055, 0.035], 0.005), limb([0.028, 0.008], [0.05, 0.04], 0.005)]));
  const up = new THREE.Group(), lo = new THREE.Group();
  up.add(flat([poly([[0.0, 0.0], [0.03, 0.075], [-0.035, 0.08], [-0.04, 0.02]])]));
  lo.add(flat([poly([[-0.005, 0.0], [-0.05, -0.04], [-0.035, -0.06], [0.01, -0.02]])]));
  g.add(up, lo); g.scale.setScalar(1.25);
  return { group: g, up, lo };
}

// ---------- tree with lace leaves (z -1.52); hanging sprays end at y 3.3 at x 1.8 / 3.0 / 4.2, rising sprays end at y 3.3 at x 2.4 / 3.6 ----------
export const SPRAYS = { hang: [1.8, 3.0, 4.2], rise: [2.4, 3.6], tip: 3.3 };
function buildTree() {
  const S = [], r = rng(7);
  S.push(limb([4.8, -1.2], [4.62, 4.9], 0.34, 0.16));
  S.push(limb([4.62, 4.45], [1.05, 4.62], 0.12, 0.035));
  S.push(limb([4.65, 2.2], [1.85, 2.02], 0.1, 0.035));
  S.push(limb([4.62, 3.7], [5.8, 4.7], 0.1, 0.04));
  const spray = (x0, y0, x1, y1, down) => { S.push(limb([x0, y0], [x1, y1], 0.024, 0.012));
    for (let i = 1; i <= 10; i++) { const u = i / 10.6, side = i % 2 ? 1 : -1;
      S.push(leaf(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, (down ? -Math.PI / 2 : Math.PI / 2) + side * (0.75 + 0.25 * r()), 0.1 + 0.03 * r(), 0.024)); }
    S.push(leaf(x1, y1, down ? -Math.PI / 2 : Math.PI / 2, 0.09, 0.022)); };
  for (const x of SPRAYS.hang) spray(x + 0.06, 4.52, x, SPRAYS.tip, true);
  for (const x of SPRAYS.rise) spray(x - 0.05, 2.08, x, SPRAYS.tip, false);
  for (let i = 0; i < 110; i++) { const x = 1.1 + 4.6 * r(); S.push(leaf(x, 4.5 + 0.12 * Math.sin(x * 3) + 0.05, Math.PI / 2 + (r() - 0.5) * 2.4, 0.11 + 0.05 * r(), 0.026)); }
  for (let i = 0; i < 70; i++) { const x = 1.4 + 4.2 * r(); S.push(leaf(x, 4.75 + 0.55 * r(), r() * Math.PI * 2, 0.1 + 0.04 * r(), 0.024)); }
  for (let i = 0; i < 22; i++) { const x = 1.95 + 2.6 * r(); S.push(leaf(x, 2.08 - 0.02 * (x - 1.9), -Math.PI / 2 + (r() - 0.5) * 1.8, 0.1 + 0.03 * r(), 0.024)); }
  const m = flat(S, mixHex(INK, HAZE, 0.1)); m.position.z = -1.52; return m;
}

function buildFence() {
  const S = [], r = rng(11);
  S.push(poly([[-8, -8], [12, -8], [12, -0.55], [-8, -0.55]]));
  for (let x = -8; x < 12; x += 0.17) S.push(poly([[x, -0.6], [x + 0.08, -0.6], [x + 0.08, 0.6], [x + 0.04, 0.68], [x, 0.6]]));
  S.push(limb([-8, 0.42], [12, 0.42], 0.05)); S.push(limb([-8, -0.2], [12, -0.2], 0.05));
  for (let x = -8; x < 12; x += 0.045) { const h = 0.08 + 0.16 * r(), lean = (r() - 0.5) * 0.06; S.push(poly([[x, -0.58], [x + 0.022, -0.58], [x + 0.011 + lean, -0.58 + h]])); }   // grass tips
  const m = flat(S, mixHex(INK, HAZE, 0.22)); m.position.z = -4; return m;
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildWorld(scene) {
  scene.background = new THREE.Color(INK);
  scene.add(buildSky());
  scene.add(hills(-120, -110, 110, (x) => 7 + 3.5 * Math.sin(x * 0.05 + 1) + 2 * Math.sin(x * 0.13 + 2) + Math.sin(x * 0.31), 0.8));
  scene.add(hills(-60, -50, 50, (x) => 2.4 + 1.8 * Math.sin(x * 0.09 + 0.5) + 0.8 * Math.sin(x * 0.23 + 1.3), 0.62));
  const nearH = (x) => 0.3 + 0.9 * Math.sin(x * 0.16 + 2.1) + 0.4 * Math.sin(x * 0.41);
  const trees = [-9, -6, -3.2, 5, 8.5, 12, 15].flatMap((x, i) => { const y = nearH(x), h = 1.2 + 0.4 * (i % 3);
    return [limb([x, y - 0.2], [x, y + h], 0.18, 0.1), circle(x, y + h + 0.5, 0.6), circle(x - 0.4, y + h + 0.2, 0.42), circle(x + 0.42, y + h + 0.25, 0.45)]; });
  scene.add(hills(-25, -26, 26, nearH, 0.42, trees));
  scene.add(buildFence());
  scene.add(buildTree());
  const { porch, glass, glow } = buildPorch(); scene.add(porch, glass, glow);
  const tex = dotTexture(), r = rng(3);
  // stars in the upper sky, two sets twinkling against each other
  const stars = [0, 1].map(() => { const p = []; for (let i = 0; i < 70; i++) p.push(-60 + 120 * r(), 30 + 70 * r(), -150);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff4dc', size: 5, sizeAttenuation: false, map: tex, transparent: true, depthWrite: false })); scene.add(pts); return pts; });
  // glowing specks drifting in the air around the porch
  const N = 60, base = []; for (let i = 0; i < N; i++) base.push([-1.6 + 6.4 * r(), 0.2 + 4.6 * r(), -1.2 + 2 * r(), 0.5 + r(), 6.28 * r()]);
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  const specks = new THREE.Points(sgeo, new THREE.PointsMaterial({ color: '#ffd98a', size: 0.022, map: tex, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  specks.frustumCulled = false; scene.add(specks);
  const updateAir = (f) => {
    stars.forEach((s, i) => { s.material.opacity = 0.65 + 0.3 * Math.sin(f * 0.05 + i * 3.1); });
    const a = sgeo.attributes.position;
    base.forEach(([x, y, z, s, ph], i) => { const xx = -1.6 + ((((x + 1.6 + 0.0035 * f * s) % 6.4) + 6.4) % 6.4);
      a.setXYZ(i, xx + 0.04 * Math.sin(0.03 * f + ph), y + 0.08 * Math.sin(0.02 * f + ph), z); });
    a.needsUpdate = true;
    glow.material.uniforms.uI.value = 1 + 0.04 * Math.sin(f * 0.7) + 0.03 * Math.sin(f * 1.9);
  };
  return { updateAir };
}
