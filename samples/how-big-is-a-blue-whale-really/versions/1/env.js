// True-to-scale ocean set, all sizes in metres: open water seen from above, a 3.2 m paddleboard with a 1.8 m paddler,
// a 33.5 m blue whale below and a 28 x 15 m basketball court outline on the surface. Painted world: own shaders, no lights.
import * as THREE from 'three';
import { pchip } from 'kit/camera.js';

export const L = 33.5;                       // biggest blue whales (Antarctic), nose to fluke notch
export const DEEP = new THREE.Color(0.035, 0.2, 0.25);   // water column colour (raw sRGB): floor and sinking whale fade into it

// seeded value noise (fixed hash, no Math.random)
const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= .5; } return s; }
`;

// ---------- water: deep teal to navy, swell from noise, sun glints; partly see-through so the whale reads below ----------
export function buildWater(scene) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: DEEP.clone().convertSRGBToLinear() }));
  floor.position.y = -30; scene.add(floor);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, clear: { value: 0 } },
    vertexShader: `varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float time, clear; varying vec3 wp; ${NOISE}
      float H(vec2 p){
        float h = .30 * sin(dot(p, vec2(.11, .16)) + time * .8) + .18 * sin(dot(p, vec2(-.21, .07)) + time * 1.1);
        h += .55 * fbm(p * .10 + vec2(time * .04, time * .025));
        h += .10 * fbm(p * .85 + vec2(-time * .22, time * .17));
        h += .035 * noise(p * 3.3 + vec2(time * .7, -time * .5));
        return h; }
      void main(){
        vec2 p = wp.xz; float e = .06, h = H(p), hx = H(p + vec2(e, 0.)), hz = H(p + vec2(0., e));
        vec3 n = normalize(vec3(-(hx - h) / e, 1., -(hz - h) / e));
        float m = fbm(p * .018 + vec2(3.1, 7.7));
        vec3 col = mix(vec3(.05, .37, .43), vec3(.04, .15, .30), smoothstep(.32, .72, m));
        col *= .92 + 1.6 * (n.x * .45 + n.z * .55);
        vec3 sun = normalize(vec3(.25, 1., .35)), v = normalize(cameraPosition - wp), r = reflect(-v, n);
        float sp = pow(max(dot(r, sun), 0.), 900.) * 0.3;   // sparse, soft glints at every height
        float a = mix(.64, .40, clear);
        gl_FragColor = vec4(col + vec3(sp), clamp(a + sp, 0., 1.)); }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), mat);
  water.renderOrder = 1; scene.add(water);
  return { update(t, clear) { mat.uniforms.time.value = t; mat.uniforms.clear.value = clear; } };
}

// ---------- blue whale: head at local z = 0, tail toward +z; slate blue-grey with pale mottling ----------
export function buildWhale(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, reveal: { value: 0 }, sink: { value: 0.18 }, deep: { value: DEEP } },
    vertexShader: `uniform float time; varying vec3 vP, vN;
      void main(){ vec3 p = position; float s = clamp(p.z / ${L.toFixed(1)}, 0., 1.), a = s * s, ph = time * 1.3 - s * 4.;
        p.y += sin(ph) * .6 * a; p.x += sin(ph * .5 + 1.) * .35 * a;      // slow fluke strokes, a little sway
        vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float reveal, sink; uniform vec3 deep; varying vec3 vP, vN; ${NOISE}
      void main(){
        float n = fbm(vP.xz * .55 + 3.), spots = smoothstep(.6, .72, noise(vP.xz * 1.9 + 11.));
        vec3 base = mix(vec3(.30, .39, .48), vec3(.40, .50, .59), n);
        base = mix(base, vec3(.70, .78, .84), spots * .65);
        vec2 bh = vec2(abs(vP.x) - .17, vP.z - 4.1);                                   // blowholes
        base *= 1. - .6 * (1. - smoothstep(.08, .14, length(bh))) * step(0., vP.y);
        vec3 N = normalize(vN);                                                        // explicit outward normals (seen from above only)
        float lam = .5 + .5 * max(dot(N, normalize(vec3(.35, 1., -.25))), 0.);
        vec3 col = mix(vec3(.02, .07, .10), base * lam, reveal);
        gl_FragColor = vec4(mix(col, deep, sink), 1.); }`,
  });
  const g = new THREE.Group(); g.name = 'blue whale';
  // body: rings along the length, elliptic cross-section, half-widths in metres (top view: broad U head, long tail stock)
  const Wd = pchip([0, .012, .035, .08, .16, .3, .45, .6, .74, .86, .94, 1], [0, .8, 1.25, 1.65, 2.0, 2.25, 2.15, 1.8, 1.25, .75, .45, .32]);
  const LB = L - 0.67, nS = 96, nU = 28, pos = [], nor = [], idx = [];   // body ends 0.67 m before the fluke notch: nose to notch = L
  for (let i = 0; i <= nS; i++) { const s = i / nS, w = Math.max(Wd(s), 0.002), h = w * 0.72;
    for (let j = 0; j <= nU; j++) { const u = j / nU * Math.PI * 2, c = Math.cos(u), sn = Math.sin(u);
      pos.push(w * c, h * sn * (sn < 0 ? 0.85 : 1), s * LB);
      const v = new THREE.Vector3(c / w, sn / h, 0).normalize(); nor.push(v.x, v.y, v.z); } }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nU; j++) { const a = i * (nU + 1) + j, b = a + nU + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); body.setIndex(idx);
  g.add(new THREE.Mesh(body, mat));
  // pectoral fins: thin leaves, ~4 m, swept back
  const leaf = (base, dir, len, wid) => { const p = [], n = [], ix = [], perp = [dir[2], 0, -dir[0]], N = 16;
    for (let i = 0; i <= N; i++) { const t = i / N, hw = wid * Math.pow(Math.sin(Math.PI * Math.min(t * 1.15, 1)), 0.7) * (1 - 0.45 * t) + 0.01;
      for (const sg of [-1, 1]) { p.push(base[0] + dir[0] * len * t + perp[0] * hw * sg, base[1], base[2] + dir[2] * len * t + perp[2] * hw * sg); n.push(0, 1, 0); } }
    for (let i = 0; i < N; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setIndex(ix); return geo; };
  const zf = 0.24 * L, xf = Wd(0.24) * 0.8, a = 50 * Math.PI / 180;
  for (const sg of [-1, 1]) g.add(new THREE.Mesh(leaf([sg * xf, -0.35, zf], [sg * Math.sin(a), 0, Math.cos(a)], 4.0, 0.33), mat));
  // flukes: ~7.6 m span, notch in the middle
  const half = [[1.2, 0.0], [2.6, 0.45], [3.8, 1.15], [3.65, 1.45], [2.6, 1.25], [1.4, 1.05], [0.35, 1.15]];
  const z0 = LB - 0.25, sh = new THREE.Shape(); sh.moveTo(0, -(z0 - 0.25));
  for (const [x, dz] of half) sh.lineTo(x, -(z0 + dz));
  sh.lineTo(0, -(z0 + 0.92));
  for (const [x, dz] of half.slice().reverse()) sh.lineTo(-x, -(z0 + dz));
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), mat));
  scene.add(g);
  return { group: g, mat };
}

// ---------- paddleboard 3.2 m (nose toward local -z) with a standing 1.8 m paddler ----------
export function buildBoard(scene) {
  const flat = (hex, opts = {}) => new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, ...opts });
  const g = new THREE.Group(); g.name = 'paddleboard';
  const outline = (k) => { const s = new THREE.Shape(); s.moveTo(0, 1.6 * k); s.quadraticCurveTo(0.42 * k, 1.2 * k, 0.4 * k, 0.2 * k); s.quadraticCurveTo(0.38 * k, -1.4 * k, 0.24 * k, -1.6 * k);
    s.lineTo(-0.24 * k, -1.6 * k); s.quadraticCurveTo(-0.38 * k, -1.4 * k, -0.4 * k, 0.2 * k); s.quadraticCurveTo(-0.42 * k, 1.2 * k, 0, 1.6 * k); return new THREE.ShapeGeometry(s, 16).rotateX(-Math.PI / 2); };
  const at = (mesh, y) => { mesh.position.y = y; g.add(mesh); return mesh; };
  at(new THREE.Mesh(outline(1.04), flat(0xb8480a)), 0.0);                       // rail
  at(new THREE.Mesh(outline(1.0), flat(0xff7a1a)), 0.02);                        // deck, bright orange
  const stripe = at(new THREE.Mesh(new THREE.PlaneGeometry(0.07, 1.0).rotateX(-Math.PI / 2), flat(0xffffff)), 0.03); stripe.position.z = -1.0;
  const pad = at(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.05).rotateX(-Math.PI / 2), flat(0x3b4148)), 0.03); pad.position.z = 0.25;
  const shadow = at(new THREE.Mesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2), flat(0x000000, { transparent: true, opacity: 0.28, depthWrite: false })), 0.035); shadow.scale.set(1, 1, 0.75); shadow.position.z = 0.1;
  for (const sg of [-1, 1]) { const f = at(new THREE.Mesh(new THREE.CircleGeometry(0.06, 12).rotateX(-Math.PI / 2), flat(0x1c1f24)), 0.05); f.scale.set(0.8, 1, 1.9); f.position.set(sg * 0.15, 0.05, 0.12); }
  const shoulders = at(new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), flat(0x22426b)), 1.45); shoulders.scale.set(0.24, 1, 0.14); shoulders.position.z = 0.12;
  const head = at(new THREE.Mesh(new THREE.CircleGeometry(0.11, 24).rotateX(-Math.PI / 2), flat(0x3b2618)), 1.74); head.position.z = 0.1;
  const cyl = (r, hex) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), flat(hex)); g.add(m); return m; };
  const armL = cyl(0.045, 0xc98d6a), armR = cyl(0.045, 0xc98d6a), shaft = cyl(0.018, 0x15181c);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.45), flat(0x15181c)); g.add(blade);
  const up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
  const place = (m, a, b) => { A.fromArray(a); B.fromArray(b); m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.set(1, A.distanceTo(B), 1); m.quaternion.setFromUnitVectors(up, B.sub(A).normalize()); };
  scene.add(g);
  return {
    group: g,
    // the board drifts and turns a little on the swell; the paddler holds the paddle in a slow, resting stroke
    update(t) {
      g.position.set(0.05 * Math.sin(t * 0.37), 0.06, 0.08 * Math.sin(t * 0.29 + 1));
      g.rotation.y = 0.26 + 0.05 * Math.sin(t * 0.21);
      const s = Math.sin(t * 2 * Math.PI / 3.4), top = [0.08, 1.62, -0.25 + 0.12 * s], low = [0.5, 0.1, -0.75 + 0.45 * s];
      const mid = [top[0] + (low[0] - top[0]) * 0.38, top[1] + (low[1] - top[1]) * 0.38, top[2] + (low[2] - top[2]) * 0.38];
      place(shaft, top, low); place(armL, [-0.2, 1.42, 0.1], top); place(armR, [0.21, 1.42, 0.1], mid);
      blade.position.set(low[0] + 0.02, 0.02, low[2]); blade.rotation.y = 0.15;
    },
  };
}

// ---------- FIBA court outline (28 x 15 m) on the surface; it traces outward from the board ----------
export function buildCourt(scene, z0, z1) {          // z0 = near baseline, z1 = far baseline (z1 = z0 - 28)
  const lines = [], zc = (z0 + z1) / 2, arc = (cx, cz, r, a0, a1, n = 40) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.sin(a), cz + r * Math.cos(a)]; });
  lines.push([[-7.5, z0], [7.5, z0], [7.5, z1], [-7.5, z1], [-7.5, z0]]);   // boundary
  lines.push([[-7.5, zc], [7.5, zc]]); lines.push(arc(0, zc, 1.8, 0, Math.PI * 2, 48));
  for (const [zb, dir] of [[z0, -1], [z1, 1]]) {                             // each half: basket, three-point line, key, free-throw circle
    const bz = zb + dir * 1.575, tz = bz + dir * Math.sqrt(6.75 ** 2 - 6.6 ** 2), a = Math.asin(6.6 / 6.75);
    lines.push([[6.6, zb], [6.6, tz]], [[-6.6, zb], [-6.6, tz]]);
    lines.push(dir < 0 ? arc(0, bz, 6.75, Math.PI - a, Math.PI + a) : arc(0, bz, 6.75, -a, a));
    const fz = zb + dir * 5.8; lines.push([[-2.45, zb], [-2.45, fz], [2.45, fz], [2.45, zb]]);
    lines.push(arc(0, fz, 1.8, 0, Math.PI * 2, 40)); lines.push(arc(0, bz, 0.23, 0, Math.PI * 2, 16));
  }
  const p = [], w = 0.065;
  for (const ln of lines) for (let i = 0; i + 1 < ln.length; i++) { const [ax, az] = ln[i], [bx, bz] = ln[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w, nz = (bx - ax) / l * w;
    p.push(ax + nx, 0, az + nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz, ax + nx, 0, az + nz, bx - nx, 0, bz - nz, ax - nx, 0, az - nz); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { R: { value: 0 }, op: { value: 0 } },
    vertexShader: `varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float R, op; varying vec2 q; void main(){ float d = length(q); if (d > R) discard; gl_FragColor = vec4(1., 1., 1., op * .95); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'basketball court'; mesh.position.y = 0.03; mesh.renderOrder = 3; scene.add(mesh);
  return { mesh, set(R, op) { mat.uniforms.R.value = R; mat.uniforms.op.value = op; mesh.visible = op > 0.001 && R > 0; } };
}
