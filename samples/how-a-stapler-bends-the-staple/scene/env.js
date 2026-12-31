// X-ray cutaway set: one desk stapler on a navy scanner-grid desk. Units: the stapler is 2 long (x = its length, front at +x,
// y up, the staple's crown runs along z). Shell = additive fresnel ghost; internals = solid warm MeshStandard + emissive.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const sm = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
export const up = (f, a, n) => sm((f - a) / n);
export const lerp = (a, b, k) => a + (b - a) * k;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const BG = '#061430', CYAN = '#bff2ff', ORANGE = '#ffb15c', CORAL = '#ff9a86';
export const SCAN = { x: { value: -2 }, amp: { value: 0 } };   // scan line, shared by every shader
export const HEAD = V(0.7, 0.12, 0);                          // where the staple goes in: x of the blade, y of the paper bottom

// ---- ghost (shell, paper, hand): almost clear face-on, pale rim at the silhouette, brighter where the scan line passes
const GHOST_V = `varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GHOST_F = `uniform vec3 uColor; uniform float uAmt, uPow, uFill, uRim, uScanX, uScanAmp; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main() { float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPow);
  float scan = uScanAmp * exp(-pow((vW.x - uScanX) / 0.06, 2.0));
  float a = min(uAmt * (uFill + uRim * fr + scan * (0.1 + 0.6 * fr)), 0.4);   // capped: an edge-on sheet never flares white
  gl_FragColor = vec4(uColor * a, 1.0); }`;
export function ghostMat(color, { rim = 0.8, fill = 0.03, pow = 2.5 } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: 1 }, uPow: { value: pow }, uFill: { value: fill }, uRim: { value: rim },
    uScanX: SCAN.x, uScanAmp: SCAN.amp }, vertexShader: GHOST_V, fragmentShader: GHOST_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}

// ---- internals: solid, warm, soft glow; the scan band adds to the emissive
export function partMat(color, { metal = 0.25, rough = 0.4, glow = 0.35 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, metalness: metal, roughness: rough, side: THREE.DoubleSide });
  m.userData.glow = glow;
  m.onBeforeCompile = (s) => {
    s.uniforms.uScanX = SCAN.x; s.uniforms.uScanAmp = SCAN.amp;
    s.vertexShader = 'varying vec3 vScanW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vScanW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform float uScanX; uniform float uScanAmp; varying vec3 vScanW;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.3 * uScanAmp * exp(-pow((vScanW.x - uScanX) / 0.06, 2.0));');
  };
  return m;
}
export const glowTo = (m, hl) => { m.emissiveIntensity = Math.min(0.7, m.userData.glow + 0.6 * hl); };   // cap: no part goes pure white

// ---- desk: navy with a faint scanner grid, fading into the background
export function makeDesk() {
  const m = new THREE.ShaderMaterial({ uniforms: { uBase: { value: new THREE.Color('#0b1d40') }, uBg: { value: new THREE.Color(BG) }, uLine: { value: new THREE.Color('#3f86c8') }, uScanX: SCAN.x, uScanAmp: SCAN.amp },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uBase, uBg, uLine; uniform float uScanX, uScanAmp; varying vec3 vW;
float grid(vec2 p, float s, float w) { vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q); return 1.0 - min(min(g.x, g.y) / w, 1.0); }
void main() { float near = exp(-length(vW.xz - vec2(0.3, 0.2)) * 0.22);
  float l = 0.3 * grid(vW.xz, 0.1, 1.0) + 0.7 * grid(vW.xz, 0.5, 1.4);
  float scan = uScanAmp * exp(-pow((vW.x - uScanX) / 0.03, 2.0));
  gl_FragColor = vec4(mix(uBg, uBase, near) + uLine * (0.45 * l * near + 0.6 * scan * near), 1.0); }` });
  const d = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), m); d.rotation.x = -Math.PI / 2; d.userData.noSolid = true; return d;
}

// ---- scan line: a faint vertical sheet that sweeps along the stapler
export function makeScanSheet() {
  const g = new THREE.PlaneGeometry(1.0, 0.62), sheet = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#4fd2ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: '#8fe6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sheet.add(edge); sheet.rotation.y = Math.PI / 2; sheet.position.y = 0.31; sheet.userData.noSolid = true;
  return { mesh: sheet, set(x, amp) { sheet.position.x = x; sheet.material.opacity = 0.06 * amp; edge.material.opacity = 0.45 * amp; sheet.visible = amp > 0.01; } };
}

// ---- a ghost sheet of paper: faint fill, pale edges
export function makeSheet(w, h, d, color, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d), mat = ghostMat(color, { rim: 0.25, fill: 0.02, pow: 4 }), mesh = new THREE.Mesh(g, mat);
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false }));
  mesh.add(lines); mesh.position.set(x, y, z); mesh.userData.noSolid = true; mesh.renderOrder = 3;
  return { mesh, fade(a) { mat.uniforms.uAmt.value = a; lines.material.opacity = 0.75 * a; mesh.visible = a > 0.001; } };
}
// a paper pack: report (x -0.25..0.75, z -0.5..0.5, 0.012 thick) and optionally the slip on top; origin = where the staple goes
export function makePack(slip) {
  const g = new THREE.Group(), report = makeSheet(1.0, 0.012, 1.0, '#d8eefc', 0.25, 0.006, 0); g.add(report.mesh);
  const s = slip ? makeSheet(0.6, 0.006, 0.55, '#ffe6a8', 0.1, 0.015, -0.025) : null; if (s) g.add(s.mesh);
  return { group: g, slip: s, fade(a) { report.fade(a); s?.fade(a); } };
}

// ---- the staple: crown along z at height c (pack frame: paper bottom = 0), legs at z = +-w. A leg runs straight down until it
// reaches the plate, then follows the groove: a quarter bend, then flat in direction psi (0 = outward, PI = inward).
export const ST = { w: 0.11, rc: 0.008, L: 0.1, Yb: -0.006, r: 0.01, wire: 0.005, qh: 0.065, rh: 0.03 };   // qh/rh: where the tip hook starts, its radius
export const C_HEAD = 0.17, C_TOUCH = ST.rc + ST.L + ST.Yb + ST.r, C_REST = 0.023;   // in the head / tips reach the plate / driven home
export function staplePoint(c, psi, s, u, out = new THREE.Vector3()) {
  const top = c - ST.rc, bendY = ST.Yb + ST.r, a = top - bendY, hx = Math.sin(psi), hz = s * Math.cos(psi);
  if (u <= a) return out.set(0, top - u, s * ST.w);
  const th = (u - a) / ST.r;
  if (th <= Math.PI / 2) { const k = ST.r * (1 - Math.cos(th)); return out.set(hx * k, bendY - ST.r * Math.sin(th), s * ST.w + hz * k); }
  const q = ST.r + (u - a - ST.r * Math.PI / 2);
  if (q <= ST.qh) return out.set(hx * q, ST.Yb, s * ST.w + hz * q);
  const ph = (q - ST.qh) / ST.rh, d = ST.qh + ST.rh * Math.sin(ph);                       // tip hooks up toward the paper
  return out.set(hx * d, ST.Yb + ST.rh * (1 - Math.cos(ph)), s * ST.w + hz * d);
}
export function stapleGeometry(c, psi) {
  const pts = [], n = 36, w = ST.w - ST.rc, cy = c - ST.rc;
  for (let i = n; i >= 0; i--) pts.push(staplePoint(c, psi, 1, ST.L * i / n));
  for (let i = 1; i < 6; i++) { const t = i / 6 * Math.PI / 2; pts.push(V(0, cy + ST.rc * Math.sin(t), w + ST.rc * Math.cos(t))); }
  for (let i = 0; i <= 8; i++) pts.push(V(0, c, w - 2 * w * i / 8));
  for (let i = 5; i >= 1; i--) { const t = i / 6 * Math.PI / 2; pts.push(V(0, cy + ST.rc * Math.sin(t), -w - ST.rc * Math.cos(t))); }
  for (let i = 0; i <= n; i++) pts.push(staplePoint(c, psi, -1, ST.L * i / n));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 160, ST.wire, 8, false);
}
export function makeStaple(mat) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); let key = '';
  return { mesh, set(c, psi) { const k = c.toFixed(5) + '|' + psi.toFixed(4); if (k === key) return; key = k; mesh.geometry.dispose(); mesh.geometry = stapleGeometry(c, psi); } };
}

// flat arrow painted on the plate, pointing along (dx, dz)
function arrow(mat, x, y, z, dx, dz) {
  const s = new THREE.Shape([new THREE.Vector2(0.026, 0), new THREE.Vector2(-0.016, 0.016), new THREE.Vector2(-0.016, -0.016)]);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); m.rotation.x = -Math.PI / 2;
  const g = new THREE.Group(); g.add(m); g.position.set(x, y, z); g.rotation.y = Math.atan2(-dz, dx); return g;
}

// curved groove profile (u = along the groove from the leg line, y = world height): its top is the underside of the curling leg
function cupGeometry() {
  const p = [];
  for (let i = 0; i <= 8; i++) { const t = 0.27 + (Math.PI / 2 - 0.27) * i / 8; p.push([0.01 - 0.015 * Math.cos(t), 0.124 - 0.015 * Math.sin(t)]); }
  p.push([ST.qh, 0.109]);
  for (let i = 1; i <= 6; i++) { const a = 0.6 * i / 6; p.push([ST.qh + 0.035 * Math.sin(a), 0.144 - 0.035 * Math.cos(a)]); }
  p.push([p.at(-1)[0], 0.104], [p[0][0], 0.104]);
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([u, y]) => new THREE.Vector2(u, y))), { depth: 0.02, bevelEnabled: false }); g.translate(0, 0, -0.01); return g;
}
// cut section: the side close-up hides the plate's front half (x > CUT.constant) so the groove profile shows
export const CUT = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100);

// ---- the stapler: ghost shell parts + solid internals
export function makeStapler(scene) {
  const parts = [];
  const shell = (geo, color, x, y, z) => {
    const solid = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.42, transparent: true }));
    const ghost = new THREE.Mesh(geo, ghostMat('#9fe6ff')); ghost.renderOrder = 2; ghost.userData.noSolid = true;
    for (const m of [solid, ghost]) { m.position.set(x, y, z); scene.add(m); }
    parts.push((xr) => { solid.material.opacity = 1 - xr; solid.material.depthWrite = xr < 0.4; solid.visible = xr < 0.995;
      ghost.material.uniforms.uAmt.value = xr; ghost.visible = xr > 0.005; });
  };
  shell(new RoundedBoxGeometry(2.0, 0.12, 0.56, 4, 0.04), '#3d4658', 0, 0.06, 0);        // base, top at y 0.12
  shell(new RoundedBoxGeometry(1.86, 0.24, 0.34, 4, 0.08), '#b8c2d4', -0.05, 0.30, 0);   // head, y 0.18..0.42, front x 0.88
  shell(new RoundedBoxGeometry(0.22, 0.08, 0.3, 2, 0.02), '#5a6275', -0.86, 0.15, 0);   // hinge block

  const M = { staple: partMat('#ff5a2a', { glow: 0.4 }), stapleB: partMat('#ff5a2a', { glow: 0.4 }), strip: partMat('#ff5a2a', { glow: 0.3 }),
    blade: partMat('#f0b860', { metal: 0.5, rough: 0.3 }), spring: partMat('#ff8a1f', { glow: 0.45 }), follower: partMat('#d9a441'),
    // plate: matte amber (the old glossy yellow + the paper's additive fill read as a white ellipse on the anvil)
    plate: partMat('#c98d16', { metal: 0.1, rough: 0.8, glow: 0.08 }), grooveIn: partMat('#b05a14', { glow: 0.2 }), grooveOut: partMat('#b05a14', { glow: 0.2 }),
    arrowIn: partMat('#ff7a1a', { glow: 0.6 }), arrowOut: partMat('#ff7a1a', { glow: 0.6 }), cup: partMat('#e8a030', { metal: 0.2, rough: 0.6, glow: 0.2 }) };
  for (const k of ['plate', 'grooveIn', 'grooveOut', 'arrowIn', 'arrowOut', 'cup']) M[k].clippingPlanes = [CUT];
  const box = (w, h, d, mat, x, y, z, parent = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };

  // staple strip behind the front staple (U profile), follower and the spring that pushes it forward
  const sy = HEAD.y + C_HEAD, sx = (0.69 - 0.2) / 2, sl = 0.69 + 0.2;
  box(sl, 0.01, 0.23, M.strip, sx, sy, 0); for (const s of [1, -1]) box(sl, ST.L, 0.01, M.strip, sx, sy - ST.L / 2, s * ST.w);
  box(0.08, 0.1, 0.2, M.follower, -0.24, sy + 0.01, 0);
  class Helix extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 9; return o.set(-0.8 + 0.52 * t, sy + 0.01 + 0.05 * Math.cos(a), 0.05 * Math.sin(a)); } }
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new Helix(), 360, 0.009, 8, false), M.spring));
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 16), M.follower); pin.rotation.x = Math.PI / 2; pin.position.set(-0.88, 0.16, 0); scene.add(pin);

  // driver blade: a thin wide steel plate, crown-wide at the bottom edge, a flange on top; rests on the front staple's crown
  // thin vertical plate in the x-y plane, one wire (0.01) thick across z: from the side close-up it reads as a narrow strip on the crown;
  // x 0.69..0.79 = just ahead of the strip, so it sits on the front staple's crown without cutting the strip
  const bs = new THREE.Shape([[-0.05, 0], [0.05, 0], [0.05, 0.09], [0.06, 0.1], [0.06, 0.12], [-0.06, 0.12], [-0.06, 0.1], [-0.05, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.01, bevelEnabled: false }); bg.translate(0, 0, -0.005);
  const blade = new THREE.Mesh(bg, M.blade); blade.position.set(HEAD.x + 0.04, 0, 0); scene.add(blade);
  const setBlade = (d) => { blade.position.y = HEAD.y + C_HEAD + ST.wire - d; };

  // the round plate under the paper, recessed in the base (top y 0.108): inward grooves along local z, outward along local x
  const plate = new THREE.Group(); plate.position.set(HEAD.x, 0, 0); scene.add(plate);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 64), M.plate); disc.position.y = 0.098; plate.add(disc);
  for (const s of [1, -1]) {
    box(0.026, 0.0012, 0.1, M.grooveIn, 0, 0.1085, s * 0.075, plate); plate.add(arrow(M.arrowIn, 0.045, 0.109, s * 0.075, 0, -s));
    box(0.1, 0.0012, 0.026, M.grooveOut, s * 0.155, 0.1085, 0, plate); plate.add(arrow(M.arrowOut, s * 0.155, 0.109, 0.045, s, 0));
    for (const r of [1, -1]) {   // solid groove walls (y 0.108..0.116): the leg (centre 0.114) runs between them
      box(0.006, 0.008, 0.1, M.grooveIn, r * 0.018, 0.112, s * 0.075, plate);
      box(0.1, 0.008, 0.006, M.grooveOut, s * 0.155, 0.112, r * 0.018, plate);
    }
    for (const [x, z, dx, dz] of [[s * ST.w, 0, -s, 0], [0, s * ST.w, 0, -s]]) {   // curved cups, both curling the leg toward the centre (user: normal inward clinch)
      const g = new THREE.Group(), m = new THREE.Mesh(cupGeometry(), M.cup); g.add(m); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-dz, dx); plate.add(g);
    }
  }
  return { M, plate, setBlade, setShell: (xr) => parts.forEach((p) => p(xr)) };
}

// ---- the parent's ghost hand: index fingertip at the origin, fingers pointing -x, palm down
export function makeHand() {
  const mat = ghostMat('#c6f0ff', { rim: 0.7, fill: 0.03, pow: 2.2 }), g = new THREE.Group();
  const cap = (r, len, tip, y, z, yaw = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat); m.rotation.order = 'YZX';
    m.rotation.set(0, yaw, Math.PI / 2); m.position.set(tip + r + len / 2, y, z); g.add(m); };
  cap(0.075, 0.5, 0, 0, 0); cap(0.08, 0.56, 0.05, 0, 0.17); cap(0.075, 0.5, 0.11, 0, 0.33); cap(0.065, 0.38, 0.24, 0, 0.47);
  cap(0.085, 0.42, 0.42, -0.03, -0.2, 0.6); cap(0.26, 1.4, 1.35, 0.05, 0.22);
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.17, 0.66, 3, 0.07), mat); palm.position.set(1.05, 0, 0.23); g.add(palm);
  g.rotation.order = 'YZX'; g.traverse((o) => { o.userData.noSolid = true; o.renderOrder = 4; });
  return { group: g, set(tip, yaw, tilt, a) { g.position.copy(tip); g.rotation.set(0, yaw, tilt); mat.uniforms.uAmt.value = a; g.visible = a > 0.005; } };
}

// ---- small technical label: dot on the part, leader line, monospace text on a dark tab (kept clear of the caption band)
export function tag(g, cam, p, text, dx, dy, a, col = CYAN) {
  if (!(a > 0.01)) return;
  const v = p.clone().project(cam); if (v.z > 1) return;
  const W = 1080, H = 1920, x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
  g.save(); g.font = '700 32px "Courier New", Courier, monospace'; const tw = g.measureText(text).width;
  let side = Math.sign(dx) || 1, ex = x + dx;
  if (side > 0 && ex + 56 + tw > W - 24) { side = -1; ex = x - Math.abs(dx); }
  if (side < 0 && ex - 56 - tw < 24) { side = 1; ex = x + Math.abs(dx); }
  ex = Math.min(W - 70 - (side > 0 ? tw : 0), Math.max(70 + (side < 0 ? tw : 0), ex));
  const ey = Math.min(1230, Math.max(150, y + dy)), tx = ex + side * 52;
  g.globalAlpha = a; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.5;
  g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.lineTo(ex + side * 40, ey); g.stroke();
  g.fillStyle = 'rgba(4, 14, 36, 0.72)'; g.fillRect(side > 0 ? tx - 8 : tx - tw - 8, ey - 24, tw + 16, 48);
  g.strokeRect(side > 0 ? tx - 8 : tx - tw - 8, ey - 24, tw + 16, 48);
  g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = side > 0 ? 'left' : 'right'; g.fillText(text, tx, ey + 1);
  g.restore();
}
