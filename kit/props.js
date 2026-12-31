// Ready props and interior pieces for the lit world: geometry + lit materials only (surfaces.js wood / stone, shiny.js metal). Nothing here moves: no update().
//   const P = createProps(lit, S, shiny);      // S = createSurfaces(lit), shiny = createShiny(lit); make it per set, after ctx.set()
//   scene.add(P.crate({ size: 0.6 }));          // every builder returns a THREE.Group that stands on y = 0, centred on its origin (wheel: centred on its axle)
//   crate({ size: s | [w, h, d], lit })                 barrel({ r, h, hoops, lit })              table({ w, d, h, lit })
//   wheel({ r, spokes, width, lit })                    ropeCoil({ r, turns, thick, lit })        coinStack({ n, r, lean, seed })
//   sign({ text, w, h, post, lit, ink })                paper({ w, h, curl, lines, lit })         lampPost(pos, { h, arm, side, ...shiny.lantern opts }) -> { group, lantern } (adds itself to lit.scene)
//   sack({ h, r, lying })   bucket({ r, h, water })   ladder({ h, w, lean })   fence({ length, h, rails })   cart({ w, l, wheel, sides })   tool('hammer' | 'tongs' | 'horseshoe')
//   shelf({ w, h, d, shelves, tools })   awning({ w, d, h, rise, color, stripe })   stall({ w, d, h, color, goods })   doorway({ w, h, depth, open })   (scene density - all cheap lit geometry)
//   HERO props (each returns a Group with .grip / .grips / .parts): sword({ hilt })  hammer({ kind })  anvil()  lever() .set(k)  handwheel()  lantern() .lamp.set(k)  book({ open })  pencil()  coins({ stacks })
//     slips({ numbers })  chalkboard({ lines }) .write(lines)  tableLamp() .lamp.set(k)  terminal({ text }) .print(text)  telephone({ kind: 'desk' | 'pay' })  kenoBoard({ lit: [..] }) .set([..]) .cell(n)  balls({ numbers })
//     chips({ stacks })  cash({ bundles })  safe() .setOpen(k)  desk()
//   room({ size: [w, h, d], wall, floor, windows: [{ wall: 'back' | 'left' | 'right', x, y, w, h, bars }], door }) -> Group: an interior (see below)
// Colours (`lit`) are on-screen hexes in day sun, like everywhere in surfaces.js: build in the day look.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rng = (seed = 1) => () => { let t = (seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const WOOD = ['#b9946a', '#c29d72', '#ad8960', '#b48c68'], DARKWOOD = ['#8f7358'];

export function createProps(lit, S, shiny) {
  const iron = shiny.metal('iron');
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const group = (...ms) => { const g = new THREE.Group(); g.add(...ms); return g; };
  // ring with a rectangular, chamfered cross-section round the z axis (tyre, felloe, hoop): r = outer radius, t = radial thickness, w = width along z
  const band = (r, t, w, mat, c = Math.min(t, w) * 0.25, seg = 64) => {
    const p = [[r - t, -w / 2], [r - c, -w / 2], [r, -w / 2 + c], [r, w / 2 - c], [r - c, w / 2], [r - t, w / 2], [r - t, -w / 2]].map((q) => new THREE.Vector2(q[0], q[1]));
    return mesh(new THREE.LatheGeometry(p, seg).rotateX(Math.PI / 2), mat); };
  // code-drawn label (the one texture kind in the kit: a canvas the code draws on): alpha-tested, so it stays an opaque lit material
  const label = (draw, w, h, color, px = 512) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.max(8, Math.round(px * h / w)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; draw(g, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit.material({ lit: color, normal: [0, 1, 0], map: t, alphaTest: 0.5, side: THREE.DoubleSide })); m.receiveShadow = true; return m; }, label_ = label;
  // ---- helpers: bevelled solids with smooth bevel normals (they carry the worn edge and the metal's highlight band), colour canvases, cached materials ----
  const V2 = (p) => p.map(([x, y]) => new THREE.Vector2(x, y)), lerp = (a, b, k) => a + (b - a) * k, sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const smooth = (geo, angle = 0.6) => { geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); return toCreasedNormals(mergeVertices(geo, 1e-5), angle); };
  const rbox = (w, h, d, r, mat, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, 0.49 * Math.min(w, h, d))), mat, x, y, z);
  const lathe = (pts, mat, seg = 28, crease = 0.7) => mesh(smooth(new THREE.LatheGeometry(V2(pts), seg), crease), mat);
  const cyl = (r0, r1, h, mat, seg = 20, x = 0, y = 0, z = 0) => mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
  // outline [[x, y], ...] (or a THREE.Shape) extruded to `depth` along z, centred on z = 0, with a rounded bevel INSIDE the outline
  const slab = (pts, depth, bevel, mat, curve = 10) => { const geo = smooth(new THREE.ExtrudeGeometry(pts instanceof THREE.Shape ? pts : new THREE.Shape(V2(pts)), { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: curve }).translate(0, 0, -(depth - 2 * bevel) / 2), 0.7);
    const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) > depth / 2 - 1e-5) n.setXYZ(i, 0, 0, Math.sign(p.getZ(i)));   // the two flat faces stay flat (their big triangles would show a smoothed normal as streaks)
    return mesh(geo, mat); };
  const tube = (pts, r, mat, seg = 40, rs = 8, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed), mat);
  const flat = (m) => lit.flatMaterial(m);
  // PAPER is not a flat colour - cloudy formation (7 mm, +-3.5 %), a finer fibre octave (+-2 %), a slow tone drift over a large sheet (+-3 %) and a slightly darker,
  // handled rim (5 % within 4 % of the sheet's size from its edge). Object space (moves with the sheet), faded out where a pixel covers more than half a period. paper: false = off.
  const PAPER = /* glsl */`
    float pH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float pN(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(pH(i), pH(i + vec2(1, 0)), u.x), mix(pH(i + vec2(0, 1)), pH(i + vec2(1, 1)), u.x), u.y) - 0.5; }
    float pK(float fq, float fw) { return clamp(0.6 / (fq * fw) - 0.2, 0.0, 1.0); }
`;
  const paperize = (m, o = {}) => { if (o === false || m.userData.paper) return m; m.userData.paper = true; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r);
      sh.vertexShader = 'varying vec3 vPaP; varying vec2 vPaU;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPaP = position; vPaU = uv;');
      sh.fragmentShader = 'varying vec3 vPaP; varying vec2 vPaU;\n' + PAPER + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = vec2(vPaP.x + 0.7 * vPaP.y, vPaP.z + 0.3 * vPaP.y); float fw = max(length(fwidth(q)), 1e-6), e = min(min(vPaU.x, 1.0 - vPaU.x), min(vPaU.y, 1.0 - vPaU.y));
          float t = 1.0 + 0.07 * pN(q * 140.0 + 3.1) * pK(140.0, fw) + 0.04 * pN(q * 520.0 + 7.7) * pK(520.0, fw) + 0.06 * pN(q * 5.0 + 1.3) - 0.05 * (1.0 - smoothstep(0.0, 0.04, e));
          diffuseColor.rgb *= t; }`); };
    m.customProgramCacheKey = () => 'paper|' + (prev ? prev.toString() : ''); return m; };
  const canvasTex = (draw, W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); draw(g, W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { g, W, H }; return t; };
  // face(draw, w, h, { px, glow, geo, ...material }): a w x h m plane (or `geo`) carrying a FULL-COLOUR canvas drawn by code. glow: true = self-lit (a screen, a lit number: flat and hex-exact, it ignores sun and shade),
  //   else a lit surface whose albedo is the canvas. -> Mesh with .redraw((g, W, H) => ...) = draw again (new text, new numbers); deterministic as long as the draw function is
  const face = (draw, w, h, { px = 512, glow = false, geo = null, ...mo } = {}) => { const W = px, H = Math.max(8, Math.round(px * h / w)), t = canvasTex(draw, W, H);
    const m = new THREE.Mesh(geo ?? new THREE.PlaneGeometry(w, h), glow ? flat(new THREE.MeshBasicMaterial({ map: t })) : lit.material({ color: '#ffffff', map: t, ...mo })); m.receiveShadow = !glow;
    m.redraw = (d) => { const { g } = t.userData; g.clearRect(0, 0, W, H); d(g, W, H); t.needsUpdate = true; return m; }; return m; };
  const txt = (g, s, x, y, px, { color = '#000', align = 'center', font = 'bold', family = 'Arial, Helvetica, sans-serif', maxW = 0 } = {}) => { g.font = `${font} ${px}px ${family}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y); };
  const MC = {}, mat = (k, f) => (MC[k] ??= f());
  const M = { get steel() { return mat('steel', () => shiny.metal('steel')); }, get brass() { return mat('brass', () => shiny.metal('brass')); },
    get tool() { return mat('tool', () => shiny.metal('steel', { color: '#7d7686', forged: 0.7, band: 0.25, scratch: 0 })); },                     // a forged tool head: darker than a ground blade, no brushed streaks
    get dark() { return mat('dark', () => lit.material({ color: '#0c0a0e' })); } };
  const col = (hex, o = {}) => mat('c' + hex + JSON.stringify(o), () => lit.material({ lit: hex, ...o }));                                         // matte colour (paper, cloth, leather, felt)
  const plastic = (hex, rough = 0.45, o = {}) => mat('p' + hex + rough + JSON.stringify(o), () => shiny.std({ lit: hex, roughness: rough, envMapIntensity: 0.4, ...o }));   // moulded plastic / bakelite / lacquer: a soft sky sheen
  const enamel = (hex, o = {}) => mat('e' + hex + JSON.stringify(o), () => shiny.metal('painted', { lit: hex, roughness: 0.42, wear: 0.55, wearColor: '#a39eac', wearPatch: 0.75, knee: [0.5, 0.85], ...o }));   // painted steel, the paint chipped to bare metal in patches along its edges
  // .grip = [x, y, z] group-local point a hand closes on (carry() / grab), .grips = { name: point }, .parts = { name: Object3D } for emphasis and animation
  const hero = (g, grip, parts = {}, grips = {}) => { g.grip = grip; g.grips = { main: grip, ...grips }; g.parts = parts; for (const [k, o] of Object.entries(parts)) if (o && o.isObject3D && !o.name) o.name = k; return g; };

  const P = {
    // plank box with batten frames on its four sides and a diagonal brace front and back
    crate({ size = 0.6, lit: hexes = WOOD, frame = DARKWOOD } = {}) {
      const [w, h, d] = Array.isArray(size) ? size : [size, size, size], t = 0.02, bw = 0.075 * Math.min(w, h, d) / 0.6, g = new THREE.Group(), o = { lit: hexes, planks: true, course: [0.12, 0.12] }, f = { lit: frame, chamfer: 0.005 };
      g.add(at(S.beam(w - 2 * t, h - 2 * t, d - 2 * t, { ...o, chamfer: 0.002, grainAxis: 'x' }), 0, h / 2, 0), at(S.beam(w - 0.01, t, d - 0.01, o), 0, h - t / 2, 0));
      for (const s of [-1, 1]) {
        for (const y of [bw / 2, h - bw / 2]) g.add(at(S.beam(w, bw, t, f), 0, y, s * (d / 2 - t / 2)), at(S.beam(t, bw, d - 2 * t, f), s * (w / 2 - t / 2), y, 0));
        for (const x of [-1, 1]) g.add(at(S.beam(bw, h - 2 * bw, t, f), x * (w / 2 - bw / 2), h / 2, s * (d / 2 - t / 2)), at(S.beam(t, h - 2 * bw, bw, f), s * (w / 2 - t / 2), h / 2, x * (d / 2 - bw / 2)));
        const L = Math.hypot(w - 2 * bw, h - 2 * bw); g.add(at(S.beam(L, bw * 0.8, t * 0.8, f), 0, h / 2, s * (d / 2 - t * 0.6), 0, 0, s * Math.atan2(h - 2 * bw, w - 2 * bw)));
      }
      return g;
    },
    // bulged stave barrel with iron hoops and a recessed lid
    barrel({ r = 0.28, h = 0.8, hoops = [0.08, 0.3, 0.7, 0.92], lit: hexes = ['#a9794a', '#b3824f', '#9d6f44'] } = {}) {
      const R = (u) => r * (0.84 + 0.16 * Math.sin(Math.PI * (0.08 + 0.84 * u))), pts = []; for (let i = 0; i <= 14; i++) pts.push(new THREE.Vector2(R(i / 14), h * i / 14)); pts.push(new THREE.Vector2(R(1) - 0.025, h), new THREE.Vector2(R(1) - 0.025, h - 0.04));
      const wood = S.planks({ lit: hexes, grainAxis: 'y', course: [0.085, 0.085], length: 6, jitter: 0, three: { side: THREE.DoubleSide } }), g = group(mesh(new THREE.LatheGeometry(pts, 36), wood));
      g.add(at(mesh(new THREE.CircleGeometry(R(1) - 0.02, 28), S.planks({ lit: hexes, grainAxis: 'x', course: [0.1, 0.1], length: 6 })), 0, h - 0.04, 0, -Math.PI / 2));
      for (const u of hoops) { const a = R(u - 0.025) + 0.006, b = R(u + 0.025) + 0.006; g.add(mesh(new THREE.CylinderGeometry(b, a, 0.05 * h / 0.8, 36, 1, true), iron, 0, u * h, 0)); }
      return g;
    },
    // plank top, four square legs, aprons
    table({ w = 1.4, d = 0.75, h = 0.75, lit: hexes = WOOD, frame = DARKWOOD } = {}) {
      const g = group(at(S.beam(w, 0.045, d, { lit: hexes, planks: true, chamfer: 0.008 }), 0, h - 0.0225, 0)), f = { lit: frame }, lx = w / 2 - 0.09, lz = d / 2 - 0.08;
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(S.beam(0.065, h - 0.045, 0.065, f), x * lx, (h - 0.045) / 2, z * lz));
      for (const z of [-1, 1]) g.add(at(S.beam(2 * lx, 0.08, 0.025, f), 0, h - 0.1, z * lz)); for (const x of [-1, 1]) g.add(at(S.beam(0.025, 0.08, 2 * lz, f), x * lx, h - 0.1, 0));
      return g;
    },
    // spoked cart wheel in the XY plane (axle = z), centred on the axle: wooden felloe, flat iron tyre, tapered spokes, hub with an iron band and cap
    wheel({ r = 0.6, spokes = 12, width = 0.07, lit: hexes = DARKWOOD, tyre = iron } = {}) {
      const wood = S.timber({ lit: hexes, grainAxis: 'y', edge: 0.25 }), g = group(band(r, 0.014, width + 0.008, tyre), band(r - 0.013, 0.085, width, S.timber({ lit: hexes, grainAxis: 'x', edge: 0.25 }), 0.008)), len = r - 0.1 - 0.06;
      for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2, s = mesh(new THREE.CylinderGeometry(0.017, 0.024, len, 8), wood); s.position.set(Math.sin(a) * (0.06 + len / 2), Math.cos(a) * (0.06 + len / 2), 0); s.rotation.z = -a; g.add(s); }
      g.add(at(mesh(new THREE.CylinderGeometry(0.085, 0.1, width * 2.2, 20), wood), 0, 0, 0, Math.PI / 2), band(0.106, 0.012, 0.03, tyre, 0.004, 24), at(mesh(new THREE.CylinderGeometry(0.035, 0.045, width * 2.6, 14), tyre), 0, 0, 0, Math.PI / 2));
      const nails = []; for (let i = 0; i < spokes * 2; i++) { const a = (i + 0.5) / (spokes * 2) * Math.PI * 2; for (const z of [-1, 1]) nails.push(new THREE.SphereGeometry(0.0065, 8, 6).translate(Math.sin(a) * (r - 0.05), Math.cos(a) * (r - 0.05), z * (width / 2 - 0.001))); }   // the strake nails on both faces of the felloe
      g.add(mesh(mergeGeometries(nails), tyre));
      return hero(g, [0, r, 0], {}, { top: [0, r, 0], hub: [0, 0, width * 1.3] });
    },
    // coil of three-strand rope lying on the ground (real twisted strands: the tube's cross-section has three lobes that turn along it)
    ropeCoil({ r = 0.3, turns = 4, thick = 0.035, tail = 0.5, lit: hex = '#bfa06a', seed = 1 } = {}) {
      const rn = rng(seed), pts = [], n = Math.ceil(turns * 20), a0 = rn() * 6.28;
      for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + u * turns * Math.PI * 2, lay = Math.floor(u * turns / 2.2), rr = r * (1 - 0.13 * ((u * turns) % 2.2)) + 0.012 * Math.sin(a * 2.3 + seed); pts.push(new THREE.Vector3(Math.cos(a) * rr, thick * (0.5 + 0.85 * lay) + 0.003 * Math.sin(a * 1.7), Math.sin(a) * rr)); }
      if (tail > 0) { const e = pts[pts.length - 1], d = new THREE.Vector3(-e.z, 0, e.x).normalize(); for (let i = 1; i <= 6; i++) pts.push(new THREE.Vector3(e.x + d.x * tail * i / 6 + 0.06 * Math.sin(i * 1.3), thick * 0.5 * Math.max(0, 1 - i / 3) + thick * 0.5, e.z + d.z * tail * i / 6 + 0.05 * Math.cos(i * 1.1))); }
      const path = new THREE.CatmullRomCurve3(pts), ts = pts.length * 6, rs = 12, geo = new THREE.TubeGeometry(path, ts, thick / 2, rs), p = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(), len = path.getLength();
      for (let i = 0; i <= ts; i++) { path.getPointAt(i / ts, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(1 + 0.2 * Math.cos(3 * (j / rs * Math.PI * 2) + i / ts * len / thick * 2.2)).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
      geo.computeVertexNormals(); return hero(group(mesh(geo, lit.material({ lit: hex }))), [r, thick, 0]);
    },
    // stack of brass coins, each a little off-centre (lean = metres of drift per coin)
    coinStack({ n = 8, r = 0.045, t = 0.009, lean = 0.004, seed = 1, metal = shiny.metal('brass') } = {}) {
      const rn = rng(seed * 7 + 1), gs = []; let x = 0, z = 0;
      for (let i = 0; i < n; i++) { x += (rn() - 0.5) * 2 * lean; z += (rn() - 0.5) * 2 * lean; gs.push(new THREE.CylinderGeometry(r * 0.94, r, t * 0.86, 20).translate(x, t * (i + 0.5), z)); }
      return hero(group(mesh(mergeGeometries(gs), metal)), [0, t * n, 0]);
    },
    // board on a post with code-drawn text (one or more lines, split on \n)
    sign({ text = 'SIGN', w = 0.9, h = 0.45, post = 1.5, lit: hexes = WOOD, frame = DARKWOOD, ink = '#3a2c28' } = {}) {
      const g = group(at(S.beam(0.08, post, 0.08, { lit: frame }), 0, post / 2, -0.05), at(S.beam(w, h, 0.03, { lit: hexes, planks: true, course: [h / 3, h / 3] }), 0, post - h / 2 - 0.05, 0.005)), lines = String(text).split('\n');
      g.add(at(label((c, W, H) => { c.textAlign = 'center'; c.textBaseline = 'middle'; let px = H / lines.length * 0.72; c.font = `bold ${px}px Arial, Helvetica, sans-serif`;
        const wide = Math.max(...lines.map((l) => c.measureText(l).width)); if (wide > W * 0.9) { px *= W * 0.9 / wide; c.font = `bold ${px}px Arial, Helvetica, sans-serif`; }
        lines.forEach((l, i) => c.fillText(l, W / 2, H * (i + 0.5) / lines.length)); }, w * 0.92, h * 0.86, ink), 0, post - h / 2 - 0.05, 0.022));
      return g;
    },
    // sheet of paper lying on a surface, one end curling up, with ruled "writing" (lines = 0: blank)
    // bend = the long edges lift that share of the width (a sheet is never dead flat: the sun shades it across), paper = the fibre / rim material (false = the old flat colour)
    paper({ w = 0.3, h = 0.42, curl = 0.12, bend = 0.025, lines = 9, lit: hex = '#efe6cf', ink = '#5a4a44', seed = 1, paper: po } = {}) {
      const geo = new THREE.PlaneGeometry(w, h, bend ? 8 : 1, 14).rotateX(-Math.PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.max(0, -p.getZ(i) / h + 0.5), v = 2 * p.getX(i) / w; p.setY(i, 0.003 + curl * h * u ** 3 + bend * w * v * v * (0.8 + 0.2 * Math.sin(3 * u + seed))); } geo.computeVertexNormals();
      const sheet = mesh(geo, paperize(lit.material({ lit: hex, side: THREE.DoubleSide }), po)), g = group(sheet), rn = rng(seed * 3 + 2);
      if (lines > 0) { const wr = label((c, W, H) => { for (let i = 0; i < lines; i++) { const y = H * (0.1 + 0.8 * i / lines); let x = W * 0.1; while (x < W * (0.55 + 0.35 * rn())) { const l = W * (0.04 + 0.1 * rn()); c.fillRect(x, y, l, H * 0.018); x += l + W * 0.03; } } }, w, h, ink, 256);
        wr.geometry = geo.clone().translate(0, 0.0015, 0); g.add(wr); }
      return g;
    },
    // wooden post with an arm and a hanging lantern: lampPost([x, y, z], { h, arm, side: +1 | -1 (arm along +x / -x), ...shiny.lantern opts }) -> { group, lantern }; adds itself to lit.scene
    lampPost(pos = [0, 0, 0], { h = 2.5, arm = 0.5, side = 1, frame = DARKWOOD, ...o } = {}) {
      const g = group(at(S.beam(0.11, h, 0.11, { lit: frame }), 0, h / 2, 0), at(S.beam(arm + 0.15, 0.07, 0.07, { lit: frame }), side * arm / 2, h - 0.1, 0), mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), iron, side * arm, h - 0.21, 0));
      g.position.set(...pos); lit.scene.add(g);
      return { group: g, lantern: shiny.lantern([pos[0] + side * arm, pos[1] + h - 0.46, pos[2]], { lightOffset: [0, -0.15, 0.1], ...o }) };
    },
    // lantern on an iron wall bracket: wallLantern([x, y, z] = where the bracket meets the wall, { arm = 0.4 (m out of the wall, along +z; rotate the returned group for other walls), drop = 0.3, ...shiny.lantern opts }) -> { group, lantern }.
    //   The light sits 0.15 m out from the lantern, so the wall behind gets the warm POOL a lantern paints; adds itself to lit.scene
    wallLantern(pos = [0, 2, 0], { arm = 0.4, drop = 0.3, ...o } = {}) {
      const g = group(mesh(new THREE.BoxGeometry(0.03, 0.03, arm + 0.04), iron, 0, 0, arm / 2), mesh(new THREE.BoxGeometry(0.022, 0.022, arm * 0.8).rotateX(0.7), iron, 0, -arm * 0.3, arm * 0.36), mesh(new THREE.BoxGeometry(0.1, 0.16, 0.02), iron, 0, -0.03, 0.01),
        mesh(new THREE.BoxGeometry(0.012, drop - 0.17, 0.012), iron, 0, -(drop - 0.17) / 2, arm));
      g.position.set(...pos); lit.scene.add(g);
      return { group: g, lantern: shiny.lantern([pos[0], pos[1] - drop, pos[2] + arm], { lightOffset: [0, -0.05, 0.15], ...o }) };
    },
    // heraldic banner hanging on a wall from a rod (blue field, gold trim, pale emblem, gold chevron, fringe): banner({ w, h, color, trim, emblem: 'hammer' | 'ring' | 'star' | (g, W, H) => draw in white | null,
    //   pale = emblem colour, fold = depth of the cloth's folds (m), seed }) -> Group: top centre of the cloth = origin, the cloth hangs down along -y and faces +z; put it 4 cm in front of the wall. Lit cloth: it takes the wall's shade and the sun's shadows.
    banner({ w = 0.62, h = 1.5, color = '#2b4dbd', trim = '#d8aa3a', pale = '#dfe5f1', emblem = 'hammer', fold = 0.012, seed = 1 } = {}) {
      const rn = rng(seed * 11 + 5), ph = rn() * 6.28, geo = new THREE.PlaneGeometry(w, h, 10, 14).translate(0, -h / 2, 0), p = geo.attributes.position, wave = (x, y) => fold * Math.sin(x / w * 9 + ph) * Math.min(1, -y / h * 2.5) + 0.4 * fold * Math.sin(y / h * 7 + x * 5 + ph);
      for (let i = 0; i < p.count; i++) p.setZ(i, wave(p.getX(i), p.getY(i))); geo.computeVertexNormals();
      const cloth = mesh(geo, lit.material({ lit: color, side: THREE.DoubleSide })), g = group(cloth), layer = (draw, col, dz) => { const l = label(draw, w, h, col); l.geometry = geo.clone().translate(0, 0, dz); l.castShadow = false; g.add(l); };
      layer((c, W, H) => { c.lineWidth = W * 0.035; c.strokeRect(W * 0.07, W * 0.07, W * 0.86, H - W * 0.14); c.lineWidth = W * 0.012; c.strokeRect(W * 0.13, W * 0.13, W * 0.74, H - W * 0.26);                       // trim: double border, chevron, fringe
        c.lineWidth = W * 0.07; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(W * 0.24, H * 0.9); c.lineTo(W * 0.5, H * 0.82); c.lineTo(W * 0.76, H * 0.9); c.stroke();
        for (let x = 0; x < W; x += W / 28) c.fillRect(x, H - W * 0.045, W / 56, W * 0.045); }, trim, 0.002);
      const EMB = { ring: (c, W, H) => { c.lineWidth = W * 0.09; c.beginPath(); c.arc(W / 2, H * 0.42, W * 0.2, 0, 6.2832); c.stroke(); },
        star: (c, W, H) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.62832 - 1.5708, r = W * (i % 2 ? 0.1 : 0.25); c.lineTo(W / 2 + Math.cos(a) * r, H * 0.42 + Math.sin(a) * r); } c.fill(); },
        hammer: (c, W, H) => { c.save(); c.translate(W / 2, H * 0.42); c.rotate(-0.6); c.fillRect(-W * 0.035, -W * 0.2, W * 0.07, W * 0.5); c.fillRect(-W * 0.19, -W * 0.3, W * 0.38, W * 0.15); c.restore(); } };
      const draw = typeof emblem === 'function' ? emblem : EMB[emblem]; if (emblem && !draw) throw new Error(`banner: unknown emblem "${emblem}" (have: ${Object.keys(EMB).join(', ')}, or a draw function)`);
      if (draw) layer(draw, pale, 0.003);
      g.add(at(mesh(new THREE.CylinderGeometry(0.018, 0.018, w + 0.16, 10).rotateZ(Math.PI / 2), S.timber({ lit: [DARKWOOD[0]] }), 0, 0.012, 0.004), 0, 0.012, 0.004));
      for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.06), iron, sx * (w / 2 + 0.05), 0.012, -0.015));
      return g;
    },
    // ---- props for scene density. Every builder: a Group standing on y = 0, centred on its origin, facing +z; all meshes cast and receive ----
    // tied grain sack (a lumpy lathe: fat foot, tied neck, flared ear); lying: true = on its side along x
    sack({ h = 0.55, r = 0.2, lit: hex = '#b99f73', tie = '#6b5138', lying = false, seed = 1 } = {}) {
      const rn = rng(seed * 5 + 3), ph = [rn() * 6.28, rn() * 6.28, rn() * 6.28], geo = new THREE.LatheGeometry([[0, 0], [0.82, 0], [1, 0.1], [1.04, 0.32], [0.93, 0.56], [0.6, 0.76], [0.24, 0.85], [0.2, 0.88], [0.3, 0.94], [0.38, 1], [0, 0.97]].map(([x, y]) => new THREE.Vector2(x * r, y * h)), 18), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + (y < 0.8 * h ? 0.09 * Math.sin(2 * a + ph[0] + y * 7) + 0.06 * Math.sin(3 * a + ph[1]) : 0.2 * Math.sin(5 * a + ph[2])); p.setXYZ(i, x * k, y, z * k); }
      geo.computeVertexNormals();
      const g = group(mesh(geo, S.plaster({ lit: [hex], space: 'object', speck: 0.08, speckFreq: 420, vary: 0.07, freq: 9, amp: 0.006 })), at(mesh(new THREE.TorusGeometry(0.22 * r, 0.018 * r / 0.2, 6, 14), lit.material({ lit: tie })), 0, 0.865 * h, 0, Math.PI / 2));
      if (!lying) return g; g.rotation.z = Math.PI / 2 - 0.12; g.position.set(0.45 * h, 0.88 * r, 0); return group(g);
    },
    // stave bucket with two iron hoops and a bail handle; water: true = filled (shiny.water)
    bucket({ r = 0.16, h = 0.3, lit: hexes = ['#a9794a', '#b3824f', '#9d6f44'], water = false } = {}) {
      const rb = 0.8 * r, R = (u) => rb + (r - rb) * u, wood = S.planks({ lit: hexes, grainAxis: 'y', course: [0.055, 0.055], length: 6, jitter: 0, knots: 0, three: { side: THREE.DoubleSide } });
      const g = group(mesh(new THREE.LatheGeometry([[0, 0.02], [rb - 0.014, 0.02], [r - 0.014, h], [r, h], [rb, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24), wood));
      for (const u of [0.2, 0.78]) g.add(mesh(new THREE.CylinderGeometry(R(u + 0.05) + 0.004, R(u - 0.05) + 0.004, 0.1 * h, 24, 1, true), iron, 0, u * h, 0));
      g.add(at(mesh(new THREE.TorusGeometry(r * 1.01, 0.006, 6, 20, Math.PI), iron), 0, h - 0.01, 0, -0.9));
      if (water) { const w = mesh(new THREE.CircleGeometry(R(0.86) - 0.014, 24).rotateX(-Math.PI / 2), shiny.water({ color: '#2f86c4', color2: '#62aee0', foam: null, scale: 9, waves: 0.05 }), 0, 0.86 * h, 0); w.castShadow = false; g.add(w); }
      return g;
    },
    // ladder: two rails and rungs every 0.28 m; lean = radians it leans back (toward -z, its top against a wall)
    ladder({ h = 2.4, w = 0.45, lean = 0, lit: hexes = DARKWOOD } = {}) {
      const g = new THREE.Group(), f = { lit: hexes };
      for (const s of [-1, 1]) g.add(at(S.beam(0.05, h, 0.032, f), s * w / 2, h / 2, 0));
      for (let y = 0.26; y < h - 0.12; y += 0.28) g.add(at(mesh(new THREE.CylinderGeometry(0.016, 0.016, w + 0.02, 8).rotateZ(Math.PI / 2), S.timber({ ...f, grainAxis: 'x', knots: 0 })), 0, y, 0));
      g.rotation.x = -lean; return group(g);
    },
    // post-and-rail fence along x: posts every `span` m (a little out of plumb), `rails` split rails that do not line up exactly
    fence({ length = 4, h = 0.95, span = 1.3, rails = 2, lit: hexes = DARKWOOD, seed = 1 } = {}) {
      const g = new THREE.Group(), rn = rng(seed * 13 + 1), n = Math.max(1, Math.round(length / span)), dx = length / n;
      for (let i = 0; i <= n; i++) { const p = at(S.beam(0.085, h * (0.96 + 0.08 * rn()), 0.085, { lit: hexes, seed: seed + i }), -length / 2 + i * dx, h / 2, 0, (rn() - 0.5) * 0.06, rn() * 0.5, (rn() - 0.5) * 0.06); g.add(p); }
      for (let i = 0; i < n; i++) for (let j = 0; j < rails; j++) g.add(at(S.beam(dx + 0.1, 0.07, 0.03, { lit: hexes, seed: seed + i * 7 + j }), -length / 2 + (i + 0.5) * dx, h * (0.82 - 0.42 * j / Math.max(rails - 1, 1)) + (rn() - 0.5) * 0.03, 0.055, 0, 0, (rn() - 0.5) * 0.03));
      return g;
    },
    // two-wheeled hand cart: plank bed along x, low sides, two shafts out of the front (+x), an iron axle with two spoked wheels, two legs it rests on
    cart({ w = 0.95, l = 1.5, wheel: wr = 0.48, sides = 0.22, lit: hexes = WOOD, frame = DARKWOOD } = {}) {
      const y0 = wr + 0.09, g = group(at(S.beam(l, 0.035, w, { lit: hexes, planks: true, course: [0.16, 0.16], grainAxis: 'x' }), 0, y0, 0)), f = { lit: frame }, zs = w / 2 - 0.05;
      for (const s of [-1, 1]) { g.add(at(S.beam(l + 0.95, 0.065, 0.055, f), 0.475, y0 - 0.05, s * zs), at(S.beam(0.05, y0 - 0.08, 0.05, f), l / 2 - 0.12, (y0 - 0.08) / 2, s * zs));
        const wh = P.wheel({ r: wr, lit: frame }); wh.position.set(-0.12 * l, wr, s * (w / 2 + 0.09)); g.add(wh);
        if (sides) g.add(at(S.beam(l, sides, 0.025, { lit: hexes, planks: true, course: [0.11, 0.11] }), 0, y0 + 0.0175 + sides / 2, s * (w / 2 - 0.0125))); }
      for (const x of [-l / 2 + 0.06, 0, l / 2 - 0.06, l / 2 + 0.85]) g.add(at(S.beam(0.055, 0.055, w - 0.1, f), x, y0 - 0.05 - (x > l / 2 ? 0 : 0.058), 0));
      if (sides) g.add(at(S.beam(0.025, sides, w - 0.05, { lit: hexes, planks: true, course: [0.11, 0.11], grainAxis: 'z' }), -l / 2 + 0.0125, y0 + 0.0175 + sides / 2, 0));
      g.add(at(mesh(new THREE.CylinderGeometry(0.022, 0.022, w + 0.3, 10).rotateX(Math.PI / 2), iron), -0.12 * l, wr, 0));
      return g;
    },
    // a smith's hand tool lying along x on y = 0: 'hammer' (wooden handle, iron head) | 'tongs' (two crossed iron bars) | 'horseshoe'
    tool(kind = 'hammer', { size = 1 } = {}) {
      const g = new THREE.Group();
      if (kind === 'hammer') g.add(at(mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.32, 8).rotateZ(Math.PI / 2), S.timber({ lit: DARKWOOD, knots: 0 })), 0, 0.02, 0), at(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), iron), 0.14, 0.025, 0));
      else if (kind === 'tongs') for (const s of [-1, 1]) g.add(at(mesh(new THREE.BoxGeometry(0.42, 0.012, 0.014), iron), 0, 0.008 + (s > 0 ? 0.012 : 0), 0, 0, s * 0.07, 0));
      else if (kind === 'horseshoe') g.add(at(mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 16, Math.PI * 1.35), iron), 0, 0.011, 0, Math.PI / 2, 0, 0));
      else throw new Error(`tool: unknown kind "${kind}" (have: hammer, tongs, horseshoe)`);
      g.scale.setScalar(size); return group(g);
    },
    // tool rack against a wall (its back is z = 0): two uprights, `shelves` plank shelves, a peg rail under the top; tools: true = hammers and tongs hang from the pegs, horseshoes, a bucket and jars stand on the shelves
    shelf({ w = 1.3, h = 1.7, d = 0.28, shelves = 2, tools = true, lit: hexes = WOOD, frame = DARKWOOD, seed = 1 } = {}) {
      const g = new THREE.Group(), f = { lit: frame }, rn = rng(seed * 3 + 11), ys = Array.from({ length: shelves }, (_, i) => h * (0.3 + 0.36 * i / Math.max(shelves - 1, 1)));
      for (const s of [-1, 1]) g.add(at(S.beam(0.05, h, d, f), s * (w / 2 - 0.025), h / 2, d / 2));
      for (const y of ys) g.add(at(S.beam(w - 0.1, 0.03, d - 0.02, { lit: hexes, planks: true, course: [0.14, 0.14] }), 0, y, d / 2));
      g.add(at(S.beam(w - 0.1, 0.09, 0.03, f), 0, h - 0.12, 0.02), at(S.beam(w, 0.035, d + 0.03, f), 0, h - 0.0175, d / 2));
      if (tools) { const n = Math.floor((w - 0.3) / 0.2);
        for (let i = 0; i < n; i++) { const x = -(n - 1) * 0.1 + i * 0.2; g.add(at(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6).rotateX(Math.PI / 2), iron), x, h - 0.12, 0.06));
          const t = P.tool(i % 3 === 1 ? 'tongs' : 'hammer'); t.rotation.set(0, 0, i % 3 === 1 ? -Math.PI / 2 : Math.PI / 2 + (rn() - 0.5) * 0.2); t.position.set(x, h - (i % 3 === 1 ? 0.33 : 0.3), 0.065); g.add(t); }
        const b = P.bucket({ r: 0.11, h: 0.2 }); b.position.set(-w * 0.26, ys[0] + 0.015, d / 2); g.add(b);
        for (let i = 0; i < 3; i++) g.add(at(P.tool('horseshoe'), w * (0.05 + 0.13 * i), ys[0] + 0.015, d / 2 + (rn() - 0.5) * 0.08, 0, rn() * 3, 0));
        if (shelves > 1) for (let i = 0; i < 4; i++) { const jr = 0.035 + 0.02 * rn(), jh = 0.09 + 0.08 * rn(); g.add(mesh(new THREE.CylinderGeometry(jr * 0.8, jr, jh, 12), lit.material({ lit: ['#8a5a44', '#6f7f8f', '#a8875a', '#59483f'][i] }), -w * 0.3 + i * w * 0.19, ys[1] + 0.015 + jh / 2, d / 2 + (rn() - 0.5) * 0.06)); } }
      return g;
    },
    // striped cloth awning: its back edge hangs on a wall at z = 0, y = h + rise; the front edge (z = d, y = h) sags between two poles and ends in a scalloped valance. poles: false = no poles (a shop front)
    awning({ w = 2.2, d = 1.2, h = 2.05, rise = 0.45, color = '#b3362b', stripe = '#e9dcc0', stripes = 7, poles = true, frame = DARKWOOD } = {}) {
      const g = new THREE.Group(), L = Math.hypot(d, rise), sw = w / stripes, parts = [[], []];
      for (let i = 0; i < stripes; i++) { const x = -w / 2 + (i + 0.5) * sw, c = new THREE.PlaneGeometry(sw, L, 2, 6).rotateX(-Math.PI / 2).translate(x, 0, L / 2), p = c.attributes.position;
        for (let k = 0; k < p.count; k++) { const u = p.getZ(k) / L, px = p.getX(k) / (w / 2); p.setXYZ(k, p.getX(k), h + rise * (1 - u) - 0.07 * Math.sin(Math.PI * u) * (1 - px * px) - 0.03 * u * (1 - px * px), u * d); }
        const v = new THREE.PlaneGeometry(sw, 0.16, 2, 1).translate(x, h - 0.08, d), q = v.attributes.position; for (let k = 0; k < q.count; k++) if (q.getY(k) < h - 0.1 && Math.abs(q.getX(k) - x) > 0.1 * sw) q.setY(k, h - 0.1); else if (q.getY(k) < h - 0.1) q.setY(k, h - 0.17);
        c.computeVertexNormals(); parts[i % 2].push(c, v); }
      parts.forEach((gs, i) => g.add(mesh(mergeGeometries(gs), lit.material({ lit: i ? stripe : color, side: THREE.DoubleSide }))));
      g.add(at(S.beam(w + 0.06, 0.045, 0.045, { lit: frame }), 0, h + 0.005, d - 0.02));
      if (poles) for (const s of [-1, 1]) g.add(at(S.beam(0.055, h, 0.055, { lit: frame }), s * (w / 2 - 0.03), h / 2, d - 0.02));
      return g;
    },
    // market stall: a plank counter under a striped awning on four posts; goods: true = a tray of fruit, a sack and a bucket on / by the counter
    stall({ w = 2.0, d = 1.1, h = 2.0, color = '#b3362b', stripe = '#e9dcc0', goods = true, lit: hexes = WOOD, frame = DARKWOOD, seed = 1 } = {}) {
      const g = new THREE.Group(), f = { lit: frame }, rn = rng(seed * 17 + 5), aw = P.awning({ w: w + 0.3, d: d + 0.3, h, rise: 0.35, color, stripe, poles: false, frame }); aw.position.z = -d / 2 - 0.15; g.add(aw);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(S.beam(0.065, h + (z < 0 ? 0.33 : 0), 0.065, f), x * (w / 2 - 0.03), (h + (z < 0 ? 0.33 : 0)) / 2, z * (d / 2 - 0.03)));
      g.add(at(S.beam(w - 0.14, 0.045, d * 0.62, { lit: hexes, planks: true }), 0, 0.88, d * 0.16), at(S.beam(w - 0.14, 0.7, 0.025, { lit: hexes, planks: true, course: [0.175, 0.175] }), 0, 0.5, d * 0.45), at(S.beam(w - 0.1, 0.06, 0.04, f), 0, 0.82, d * 0.47));
      if (goods) { const tray = P.crate({ size: [0.6, 0.14, 0.4] }); tray.position.set(-w * 0.2, 0.9, d * 0.16); g.add(tray);
        const fr = [], cols = ['#c0392b', '#d9a441', '#7a9a3a']; for (let i = 0; i < 26; i++) fr.push(new THREE.SphereGeometry(0.042, 8, 6).translate(-w * 0.2 + (rn() - 0.5) * 0.48, 1.05 + 0.03 * rn(), d * 0.16 + (rn() - 0.5) * 0.28));
        for (let c = 0; c < 3; c++) g.add(mesh(mergeGeometries(fr.filter((_, i) => i % 3 === c)), lit.material({ lit: cols[c] })));
        g.add(at(P.sack({ h: 0.4, r: 0.15, seed }), w * 0.22, 0.9, d * 0.16), at(P.sack({ seed: seed + 1 }), w / 2 + 0.28, 0, d * 0.2), at(P.bucket({}), -w / 2 - 0.25, 0, d * 0.35)); }
      return g;
    },
    // doorway ON a wall face (z = 0 = the wall, nothing is cut: for a real opening use S.archway): stone voussoirs and jambs round an arched plank door with iron straps and a ring; open: 0..1 = the leaf swung inward, a dark passage behind it
    doorway({ w = 1.0, h = 2.0, depth = 0.14, open = 0, lit: hexes = DARKWOOD, seed = 1 } = {}) {
      const r = w / 2, sp = h - r, sh = new THREE.Shape(); sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, sp); sh.absarc(0, sp, r, 0, Math.PI, false); sh.lineTo(-r, 0);
      const g = group(S.archRing({ r, spring: sp, width: 0.2, depth, count: 9, jamb: 0.34, seed }), mesh(new THREE.ShapeGeometry(sh, 16), lit.material({ color: '#07060a' }), 0, 0, 0.004)), leaf = new THREE.Group();
      leaf.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: false, curveSegments: 16 }).translate(r, 0, 0), S.planks({ lit: hexes, grainAxis: 'y', course: [0.17, 0.17], length: 6, jitter: 0 })));
      for (const y of [0.22 * h, 0.66 * h]) { leaf.add(mesh(new THREE.BoxGeometry(w * 0.86, 0.06, 0.012), iron, w * 0.45, y, 0.05)); for (let i = 0; i < 4; i++) leaf.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), iron, w * (0.1 + 0.22 * i), y, 0.056)); }
      leaf.add(at(mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 16), iron), w * 0.82, 0.48 * h, 0.06));
      leaf.position.set(-r, 0, 0.03); leaf.rotation.y = open * 1.3; leaf.scale.z = 1; g.add(leaf); return g;
    },
    // ---- interior: floor + back / left / right walls with real window openings and bars; the lit sun through an opening draws the hard light shapes (real shadows) ----
    // room({ size: [w, h, d], wall: hex, floor: hex (ON-SCREEN colours in the room's fill light, not in the sun), wallKind: S.blockwall | S.plaster | S.planks ..., floorKind: S.slabs | S.planks ...,
    //        windows: [{ wall: 'back' | 'left' | 'right', x (along the wall: world x for 'back', world z for the side walls), y (centre height), w, h, bars: [vertical, horizontal] }],
    //        shafts: 0..0.2 strength of the visible light beams (0 = none), thick: wall thickness, ceiling: hex | false (false: only the invisible sun blocker) }) -> Group centred on the origin, floor on y = 0, open toward +z (the camera side).
    //   An invisible ceiling and front wall keep the sun out, so light enters through the windows only. Use it with the 'interior' look (lit.setLook('interior') or plan.look) and aim the sun
    //   through a window with look.sun.az / el. For crisp bar shadows give the stage a small penumbra and a short shadow range: createStage({ look: 'interior', shadow: { softness: 0.012, distance: 18 } }). Build the room AFTER the look's sun is set if you want shafts: they are laid along the sun direction of that moment.
    room({ size = [8, 4, 6], wall = '#36596c', floor = '#8fa3b0', wallKind = S.blockwall, floorKind = S.slabs, windows = [{ wall: 'right', x: 0, y: 2.3, w: 1.3, h: 1.0, bars: [4, 1] }], shafts = 0.05, thick = 0.25, ceiling = '#2b4858' } = {}) {
      const [w, h, d] = size, g = new THREE.Group(), amb = (hex, normal) => lit.albedoFor(hex, { normal, shadow: true }).hex, hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      const fl = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), floorKind({ lit: [amb(floor, [0, 1, 0])], albedo: true })); fl.castShadow = false; g.add(fl);
      const wm = wallKind({ lit: [amb(wall, [0, 0, 1])], albedo: true }), sun = new THREE.Vector3(...lit.sunDir), beams = [];
      for (const [name, len, ry, px, pz, sx] of [['back', w, 0, 0, -d / 2, 1], ['left', d, Math.PI / 2, -w / 2, 0, -1], ['right', d, -Math.PI / 2, w / 2, 0, 1]]) {
        const s = new THREE.Shape([[-len / 2 - thick, 0], [len / 2 + thick, 0], [len / 2 + thick, h], [-len / 2 - thick, h]].map((q) => new THREE.Vector2(...q))), wg = new THREE.Group(); wg.position.set(px, 0, pz); wg.rotation.y = ry; g.add(wg);
        for (const o of windows.filter((o) => (o.wall ?? 'right') === name)) { const u = sx * (o.x ?? 0), ww = o.w ?? 1.2, wh = o.h ?? 1, y = o.y ?? 2.2, [nv, nh] = o.bars ?? [3, 1], hole = new THREE.Path();
          hole.moveTo(u - ww / 2, y - wh / 2); hole.lineTo(u - ww / 2, y + wh / 2); hole.lineTo(u + ww / 2, y + wh / 2); hole.lineTo(u + ww / 2, y - wh / 2); hole.closePath(); s.holes.push(hole);
          for (let i = 1; i <= nv; i++) wg.add(mesh(new THREE.BoxGeometry(0.045, wh, 0.045), iron, u - ww / 2 + ww * i / (nv + 1), y, -thick / 2));
          for (let i = 1; i <= nh; i++) wg.add(mesh(new THREE.BoxGeometry(ww, 0.045, 0.045), iron, u, y - wh / 2 + wh * i / (nh + 1), -thick / 2));
          wg.updateMatrix(); const inward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
          if (shafts > 0 && inward.dot(sun) < -0.05 && sun.y > 0.05) beams.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(u + a * ww / 2, y + b * wh / 2, 0).applyMatrix4(wg.matrix))); }
        wg.add(mesh(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick), wm));
      }
      const lid = (bw, bh, bd, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), hidden); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
      lid(w + 2 * thick, 0.2, d + 2 * thick, 0, h + 0.1, 0); lid(w + 2 * thick, h, 0.2, 0, h / 2, d / 2 + 0.1);
      if (ceiling) { const c = mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), lit.material({ color: amb(ceiling, [0, -1, 0]) }), 0, h, 0); c.castShadow = false; g.add(c); }
      if (beams.length) { const pos = [], al = [];                                  // light shafts: an additive prism from each window down the sun direction to the floor
        for (const c of beams) for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], a2 = a.clone().addScaledVector(sun, -a.y / sun.y), b2 = b.clone().addScaledVector(sun, -b.y / sun.y);
          for (const [v, k] of [[a, 1], [b, 1], [b2, 0.3], [a, 1], [b2, 0.3], [a2, 0.3]]) { pos.push(v.x, v.y, v.z); al.push(k); } }
        const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('aK', new THREE.Float32BufferAttribute(al, 1));
        const bm = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color('#dff2ff').multiplyScalar(shafts) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
          blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
          vertexShader: 'attribute float aK; varying float vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; varying float vK; void main() { gl_FragColor = vec4(c * vK, 1.0); }' }));
        bm.renderOrder = 19; bm.frustumCulled = false; g.add(bm); }
      return g;
    },
    // ================= HERO props (bevels, wear, real proportions, grip points) =================
    // Every hero builder returns a Group with .grip = [x, y, z] (group-local: where a hand closes on it), .grips = { name: point } and .parts = { name: Object3D } (named pieces for emphasis / animation).
    // sword: origin = the shoulder (where blade meets guard) on the blade's mid-plane, +x = the tip, the flat faces look along +-y. Lay it down at y = prop.rest. hilt: false = a bare blade with its tang (the forging stage).
    //   The blade is ONE solid with a lenticular section: two ground bevels meeting in an edge, flats, and the fuller as a real round groove (parts.fuller = a strip in the groove, for emphasis); it tapers in width
    //   and thickness to a point, and the shoulders are rounded into the tang.
    sword({ length = 0.62, width = 0.05, thick = 0.006, fuller = true, hilt = true, metal = M.steel, fittings = M.brass, leather = '#5b3a29' } = {}) {
      const L = length, tang = hilt ? 0.02 : 0.17, fw = 0.34 * width, fd = fuller ? 0.3 * thick : 0, xs = hilt ? [-tang, -0.001] : [-tang, -tang * 0.66, -tang * 0.33, -0.001];
      for (let i = 0; i <= 4; i++) xs.push(0.003 * i); for (let i = 1; i <= 22; i++) xs.push(0.012 + (0.78 * L - 0.012) * i / 22); for (let i = 1; i <= 12; i++) xs.push(L * (0.78 + 0.22 * (1 - (1 - i / 12) ** 1.5)));
      const wAt = (x) => { const u = x / L, wt = width * lerp(0.24, 0.36, 1 + Math.min(x, 0) / tang); if (x < 0) return wt; const wb = width * (1 - 0.14 * Math.min(u, 0.78)); return u <= 0.78 ? lerp(wt, wb, sstep(0, 0.012, x)) : Math.max(wb * (1 - ((u - 0.78) / 0.22) ** 1.7), 0.0005); };
      const tAt = (x) => thick * (x < 0 ? 0.9 : 1 - 0.5 * x / L), fAt = (x) => fd * sstep(0.03 * L, 0.09 * L, x) * (1 - sstep(0.6 * L, 0.72 * L, x));
      const ringAt = (x) => { const W = wAt(x) / 2, t = tAt(x), f = fAt(x), b = 0.34 * W, F = Math.min(fw / 2, 0.5 * (W - b)), q = [[-W, 0], [-(W - b), t / 2], [-F, t / 2]];
        for (let i = 1; i < 8; i++) { const a = i / 8 * Math.PI; q.push([-F * Math.cos(a), t / 2 - f * Math.sin(a)]); } q.push([F, t / 2], [W - b, t / 2], [W, 0]);
        return [...q, ...q.slice(1, -1).reverse().map(([z, y]) => [z, -y])]; };                                                        // [z, y] round the section: top side -z -> +z, then the bottom back
      const rings = xs.map(ringAt), n = rings[0].length, pos = [], idx = [], fpos = [], fidx = [];
      rings.forEach((r, i) => r.forEach(([z, y]) => pos.push(xs[i], y, z)));
      for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = (i + 1) * n + j, c = (i + 1) * n + (j + 1) % n, d = i * n + (j + 1) % n; idx.push(a, c, b, a, d, c); }
      pos.push(-tang, 0, 0); for (let j = 0; j < n; j++) idx.push(xs.length * n, (j + 1) % n, j);                                       // the tang's end
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx);
      const blade = mesh(toCreasedNormals(bg, 0.22), metal), g = group(blade), parts = { blade };
      if (fuller) { const st = xs.map((x, i) => [x, i]).filter(([x]) => fAt(x) > 0.25 * fd); let k = 0;                                // the strip lies in the groove on both faces, 0.15 mm proud
        for (const s of [1, -1]) { for (const [x, i] of st) for (let j = 4; j <= 8; j++) fpos.push(x, s * (rings[i][j][1] + 0.00015), rings[i][j][0]);
          for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < 4; j++) { const a = k + i * 5 + j, b = a + 5; if (s > 0) fidx.push(a, b + 1, b, a, a + 1, b + 1); else fidx.push(a, b, b + 1, a, b + 1, a + 1); } k += st.length * 5; }
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
        parts.fuller = mesh(fg, mat('fuller', () => shiny.metal('steel', { color: '#7f798d', band: 0.2, wear: 0 }))); parts.fuller.castShadow = false; g.add(parts.fuller); }
      g.rest = thick / 2;
      if (!hilt) return hero(g, [-0.1, 0, 0], parts, { tang: [-0.1, 0, 0], tip: [L, 0, 0] });
      const guard = group(rbox(0.022, 0.028, 0.054, 0.006, fittings, -0.011, 0, 0));
      for (const s of [-1, 1]) guard.add(mesh(new THREE.CylinderGeometry(0.0062, 0.0098, 0.078, 14).rotateX(s * Math.PI / 2), fittings, -0.011, 0, s * 0.062), mesh(new THREE.SphereGeometry(0.0098, 14, 10), fittings, -0.011, 0, s * 0.103));
      const gl = 0.11, gg = new THREE.CylinderGeometry(1, 1, gl, 22, 56, true), p = gg.attributes.position;                             // leather cord wrap: a barrel with a helical ridge, oval in section
      for (let i = 0; i < p.count; i++) { const u = p.getY(i) / gl + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), r = (0.0128 + 0.0032 * Math.sin(Math.PI * u)) * (1 + 0.055 * Math.cos(2 * Math.PI * 15 * u + a)); p.setXYZ(i, Math.cos(a) * r * 0.82, p.getY(i), Math.sin(a) * r); }
      gg.computeVertexNormals(); gg.rotateZ(Math.PI / 2);
      const grip = mesh(gg, col(leather), -0.022 - gl / 2, 0, 0), pommel = lathe([[0, -0.021], [0.009, -0.021], [0.0125, -0.017], [0.0235, -0.007], [0.0255, 0], [0.0235, 0.007], [0.0125, 0.017], [0.009, 0.021], [0.0045, 0.0225], [0.004, 0.026], [0, 0.0265]], fittings, 24, 0.5);
      pommel.geometry.rotateZ(Math.PI / 2); pommel.position.set(-0.022 - gl - 0.02, 0, 0);
      const ferr = [-0.0245, -0.0195 - gl].map((x) => mesh(new THREE.CylinderGeometry(0.0158, 0.0158, 0.005, 20).rotateZ(Math.PI / 2).scale(1, 0.84, 1), fittings, x, 0, 0));
      g.add(guard, grip, pommel, ...ferr); g.rest = 0.0255;
      return hero(g, [-0.022 - gl / 2, 0, 0], { ...parts, guard, grip, pommel }, { hilt: [-0.022 - gl / 2, 0, 0], pommel: [-0.022 - gl - 0.02, 0, 0], tip: [L, 0, 0] });
    },
    // smith's cross-peen hammer lying on y = 0, handle along x (head at +x, its long axis along z): a forged head with a square face, waisted cheeks and a wedge peen, on a turned hickory handle with a swell and a steel wedge.
    //   kind: 'smith' (1 kg) | 'sledge' (long handle, both faces square) | 'gavel' (turned wood: an auction room)
    hammer({ kind = 'smith', length = kind === 'sledge' ? 0.8 : kind === 'gavel' ? 0.26 : 0.34, size = 1, metal = M.tool, wood = ['#b98f5e'] } = {}) {
      const g = new THREE.Group(), hw = kind === 'sledge' ? 0.05 : 0.036, hy = hw / 2, timber = mat('hick' + wood, () => S.timber({ lit: wood, grainAxis: 'x', knots: 0, edge: 0.2 }));
      const r0 = kind === 'sledge' ? 0.017 : 0.0125, handle = lathe([[0, 0], [r0 * 0.75, 0.001], [r0 * 1.18, 0.008], [r0 * 1.3, 0.035], [r0 * 1.02, 0.11], [r0 * 0.9, 0.2 * length / 0.34], [r0 * 0.96, length - 0.05], [r0, length - 0.002], [r0 * 0.8, length], [0, length]], timber, 18, 0.9);
      handle.geometry.rotateZ(-Math.PI / 2).scale(1, 0.86, 1); handle.position.set(-length / 2, hy, 0); g.add(handle);
      let head;
      if (kind === 'gavel') { head = lathe([[0, -0.05], [0.019, -0.05], [0.022, -0.046], [0.022, -0.034], [0.019, -0.03], [0.0165, -0.022], [0.0185, -0.012], [0.0185, 0.012], [0.0165, 0.022], [0.019, 0.03], [0.022, 0.034], [0.022, 0.046], [0.019, 0.05], [0, 0.05]], timber, 24, 0.5); head.geometry.rotateX(Math.PI / 2); }
      else { const a = kind === 'sledge' ? 0.07 : 0.052, pe = kind === 'sledge' ? [[-a, hy], [-a, -hy]] : [[-0.012, hy * 0.92], [-0.05, 0.0075], [-0.0585, 0.0045], [-0.0605, 0], [-0.0585, -0.0045], [-0.05, -0.0075], [-0.012, -hy * 0.92]];
        head = slab([[a, -hy], [a, hy], [0.022, hy * 0.92], ...pe, [0.022, -hy * 0.92]], hw * 0.95, 0.0035, metal); head.geometry.rotateY(Math.PI / 2);
        g.add(mesh(new THREE.BoxGeometry(0.004, 0.0015, 0.014), M.steel, length / 2 - 0.0045, hy, 0)); }
      head.position.set(length / 2 - 0.006 - hw / 2, hy, 0); g.add(head); g.scale.setScalar(size);
      return hero(group(g), [(-length / 2 + Math.min(0.1, 0.3 * length)) * size, hy * size, 0], { head, handle }, { head: [(length / 2 - 0.006 - hw / 2) * size, hy * size, 0] });
    },
    // London-pattern anvil standing on y = 0, horn toward +x: a waisted body on a flared foot, a hard steel face plate with a step (the table) down to a round horn, a heel with hardy and pritchel holes. 0.62 m long, 0.3 m high x size.
    anvil({ size = 1, metal = shiny.metal('iron', { pits: 0.1 }), faceMetal = M.steel } = {}) {
      const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-0.145, 0.04); s.lineTo(0.145, 0.04); s.lineTo(0.15, 0.062); s.quadraticCurveTo(0.062, 0.085, 0.066, 0.135); s.quadraticCurveTo(0.075, 0.185, 0.17, 0.192);
      s.lineTo(0.17, 0.278); s.lineTo(0.128, 0.278); s.lineTo(0.128, 0.29); s.lineTo(-0.27, 0.29); s.lineTo(-0.27, 0.248); s.quadraticCurveTo(-0.13, 0.236, -0.085, 0.19); s.quadraticCurveTo(-0.058, 0.135, -0.15, 0.062); s.closePath();
      const body = slab(s, 0.118, 0.007, metal, 14), foot = rbox(0.34, 0.05, 0.2, 0.012, metal, 0, 0.025, 0);
      const hp = []; for (let i = 0; i <= 16; i++) { const u = i / 16, r = 0.052 * (1 - u ** 1.35) + 0.0065 * Math.sin(Math.PI * Math.min(u * 1.03, 1)) ** 0.5; hp.push([Math.max(r, i === 16 ? 0 : 0.004), 0.235 * u]); }
      const hg = new THREE.LatheGeometry(V2([[0, 0], ...hp.slice(0, 16), [0.004, 0.2375], [0, 0.2385]]), 32).rotateZ(-Math.PI / 2), q = hg.attributes.position;
      for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + 0.052 - Math.hypot(q.getY(i), q.getZ(i)));                                // shear: the horn's top line stays level with the table
      const horn = mesh(smooth(hg, 0.9), metal, 0.165, 0.226, 0);
      const face = rbox(0.4, 0.012, 0.116, 0.004, faceMetal, -0.071, 0.2915, 0), hardy = mesh(new THREE.PlaneGeometry(0.024, 0.024).rotateX(-Math.PI / 2), M.dark, -0.225, 0.2978, 0), pritchel = mesh(new THREE.CircleGeometry(0.0075, 16).rotateX(-Math.PI / 2), M.dark, -0.253, 0.2978, 0.032);
      hardy.castShadow = pritchel.castShadow = false; g.add(foot, body, horn, face, hardy, pritchel); g.scale.setScalar(size);
      return hero(group(g), [0.3 * size, 0.24 * size, 0], { body, face, horn, foot }, { horn: [0.3 * size, 0.24 * size, 0], heel: [-0.25 * size, 0.27 * size, 0], face: [-0.07 * size, 0.2975 * size, 0] });
    },
    // wall-mounted switch box with a throw lever (power plant, lift machine room, airfield lights): back on z = 0, bottom on y = 0, faces +z. Enamelled steel case chipped at its edges, a hinged door with a latch, a brass plate,
    //   ON / OFF legend, conduit up the wall, a pilot lamp. prop.set(k): 0 = off (lever down, lamp dark) .. 1 = on (lever up, lamp lit); prop.grip = the lever's handle in its CURRENT position (read it after set()).
    lever({ w = 0.26, h = 0.36, d = 0.11, color = '#5d6f68', handle = '#b3261e', on = 0, conduit = 0.7, label = ['ON', 'OFF'] } = {}) {
      const paint = enamel(color), g = group(rbox(w, h, d, 0.014, paint, 0, h / 2, d / 2), rbox(w * 0.84, h * 0.82, 0.012, 0.006, paint, 0, h / 2, d + 0.004));
      for (const y of [0.24, 0.76]) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 12), M.steel, -w * 0.42 - 0.004, h * y, d + 0.002));          // door hinges
      g.add(rbox(0.018, 0.05, 0.014, 0.004, M.steel, w * 0.36, h * 0.5, d + 0.012), rbox(w * 0.42, 0.045, 0.004, 0.0015, M.brass, -w * 0.12, h * 0.74, d + 0.011));
      g.add(at(label_((c, W, H) => { c.fillRect(W * 0.06, H * 0.2, W * 0.88, H * 0.14); c.fillRect(W * 0.06, H * 0.5, W * 0.6, H * 0.1); c.fillRect(W * 0.06, H * 0.72, W * 0.74, H * 0.1); }, w * 0.4, 0.04, '#4a3a22', 128), -w * 0.12, h * 0.74, d + 0.0135));
      for (const [x, y] of [[-1, 0.06], [1, 0.06], [-1, 0.94], [1, 0.94]]) g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6).rotateX(Math.PI / 2), M.steel, x * w * 0.44, h * y, d + 0.002));
      if (conduit > 0) g.add(cyl(0.014, 0.014, conduit, M.steel, 12, w * 0.2, h + conduit / 2, d * 0.5), mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 6), M.steel, w * 0.2, h + 0.008, d * 0.5));
      // the lever: a slotted side plate, a steel arm on a pivot and a turned handle
      const px = w / 2 + 0.02, py = h * 0.5, pz = d * 0.55; g.add(rbox(0.012, 0.2, 0.07, 0.004, M.steel, w / 2 + 0.005, py, pz), mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.036, 14).rotateZ(Math.PI / 2), M.steel, px, py, pz));
      const arm = new THREE.Group(); arm.position.set(px + 0.012, py, pz); arm.add(rbox(0.008, 0.2, 0.024, 0.003, M.steel, 0, 0.09, 0));
      const knob = lathe([[0, 0], [0.011, 0], [0.013, 0.004], [0.0165, 0.03], [0.0175, 0.06], [0.015, 0.083], [0.009, 0.092], [0, 0.093]], plastic(handle, 0.3), 18, 0.8); knob.position.set(0, 0.18, 0); arm.add(knob); g.add(arm);
      const lampOn = flat(new THREE.MeshBasicMaterial({ color: '#ff6a3a' })), lamp = mesh(new THREE.SphereGeometry(0.016, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), lampOn, -w * 0.12, h * 0.9, d + 0.009); lamp.castShadow = false;
      g.add(lamp, mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 20), M.steel, -w * 0.12, h * 0.9, d + 0.01));
      for (const [i, s] of label.entries()) g.add(at(label_((c, W, H) => txt(c, s, W / 2, H / 2, H * 0.8, { color: '#fff' }), 0.06, 0.022, '#e8e4d8', 128), w * 0.24, h * (i ? 0.2 : 0.8), d + 0.0105));
      hero(g, [0, 0, 0], { arm, knob, lamp, door: g.children[1] });
      g.set = (k) => { const a = lerp(2.25, 0.9, k); arm.rotation.x = a; lampOn.color.set(k > 0.5 ? '#ff6a3a' : '#3a1512'); g.grip = g.grips.main = [arm.position.x, py + 0.225 * Math.cos(a), pz + 0.225 * Math.sin(a)]; return g; };
      return g.set(on);
    },
    // cast-iron valve handwheel in the XY plane (axle = z), centred on its hub: a round rim, dished tapered spokes, a hub boss with a square nut; enamel chipped at the rim. (A cart wheel: P.wheel.)
    handwheel({ r = 0.16, spokes = 5, color = '#a8322a' } = {}) {
      const paint = enamel(color), g = group(mesh(new THREE.TorusGeometry(r, 0.075 * r + 0.002, 12, 48), paint));
      for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2, s = mesh(new THREE.CylinderGeometry(0.05 * r, 0.075 * r, r * 0.86, 10).scale(1, 1, 0.7), paint); s.position.set(Math.sin(a) * r * 0.55, Math.cos(a) * r * 0.55, 0.035 * r); s.rotation.z = -a; s.rotation.x = 0.16; s.rotation.order = 'ZXY'; g.add(s); }
      const hub = lathe([[0, 0], [0.2 * r, 0], [0.22 * r, 0.02 * r], [0.2 * r, 0.2 * r], [0.13 * r, 0.26 * r], [0, 0.26 * r]], paint, 20); hub.geometry.rotateX(Math.PI / 2); hub.position.z = -0.04 * r; g.add(hub, mesh(new THREE.BoxGeometry(0.14 * r, 0.14 * r, 0.1 * r), M.steel, 0, 0, 0.25 * r));
      return hero(g, [0, r, 0], { rim: g.children[0], hub }, { top: [0, r, 0], right: [r, 0, 0], left: [-r, 0, 0] });
    },
    // hurricane lantern to stand or to CARRY (grip = the top of its wire bail): a pressed font, a glass globe with the measured pane gradient (cream core -> amber), guard wires, two side tubes, a vented cap. Its light and halo
    //   are children / followers of the group, so they travel with a carried lantern. prop.lamp = { light, halo, set(k) } (k 0 = out .. 1 = lit). Needs `shiny` among the stage's modules (the halo).
    lantern({ size = 1, on = 1, color = '#ffc66e', intensity = 0.3, distance = 2.6, metal = null, halo = 0.75 } = {}) {
      const iron = metal ?? enamel('#3d4a5c', { knee: [0.07, 0.26] }), g = new THREE.Group(), pane = new THREE.Color('#f9eee2'), edge = new THREE.Color('#e6aa55'), off = new THREE.Color('#465468');
      g.add(lathe([[0, 0], [0.062, 0], [0.066, 0.006], [0.066, 0.03], [0.058, 0.044], [0.04, 0.056], [0.033, 0.06], [0.033, 0.074], [0, 0.074]], iron, 28), lathe([[0, 0.196], [0.03, 0.196], [0.036, 0.204], [0.036, 0.222], [0.026, 0.236], [0.03, 0.24], [0.03, 0.252], [0.014, 0.262], [0, 0.262]], iron, 24));
      const gp = []; for (let i = 0; i <= 14; i++) { const u = i / 14; gp.push(new THREE.Vector2(0.028 + 0.024 * Math.sin(Math.PI * u) ** 0.8, 0.074 + 0.122 * u)); }
      const gg = new THREE.LatheGeometry(gp, 24), c = new Float32Array(gg.attributes.position.count * 3), gm = flat(new THREE.MeshBasicMaterial({ vertexColors: true })), globe = new THREE.Mesh(gg, gm);
      const paint = (k) => { const P = gg.attributes.position, t = new THREE.Color(); for (let i = 0; i < P.count; i++) { const u = (P.getY(i) - 0.074) / 0.122, d = Math.abs(u - 0.42) / 0.58; t.copy(pane).lerp(edge, sstep(0.25, 0.95, d)).multiplyScalar(1 - 0.2 * sstep(0.8, 1, d)); t.lerpColors(off, t, k); c.set([t.r, t.g, t.b], i * 3); } gg.setAttribute('color', new THREE.BufferAttribute(c, 3)); };
      g.add(globe);
      for (const y of [0.1, 0.165]) g.add(at(mesh(new THREE.TorusGeometry(0.028 + 0.024 * Math.sin(Math.PI * (y - 0.074) / 0.122) ** 0.8 + 0.003, 0.0016, 6, 28), iron), 0, y, 0, Math.PI / 2));
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, w = tube(gp.filter((_, k) => k % 2 === 0).map((p) => [Math.cos(a) * (p.x + 0.003), p.y, Math.sin(a) * (p.x + 0.003)]), 0.0015, iron, 16, 5); g.add(w); }
      for (const s of [-1, 1]) g.add(tube([[s * 0.06, 0.03, 0], [s * 0.076, 0.07, 0], [s * 0.078, 0.14, 0], [s * 0.07, 0.2, 0], [s * 0.034, 0.232, 0]], 0.0062, iron, 24, 8));
      const bail = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; bail.push([0.079 * Math.cos(a), 0.17 + 0.135 * Math.sin(a), 0]); }
      g.add(tube(bail, 0.002, M.steel, 32, 6), mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.05, 10).rotateZ(Math.PI / 2), mat('lgrip', () => S.timber({ lit: ['#8f7358'], knots: 0 })), 0, 0.305, 0));
      globe.castShadow = false; g.scale.setScalar(size);
      const { light } = lit.lamp([0, 0, 0], { color, intensity: 0, distance, glow: 0 }), I = intensity * Math.PI * 2 ** 1.2; light.decay = 1.2; g.add(light); light.position.set(0, 0.135, 0);     // in the flame: the pool is the same whichever way the lantern is turned
      const anchor = new THREE.Object3D(); anchor.position.set(0, 0.135, 0); g.add(anchor);
      const hl = shiny.halo([0, 0, 0], { size: 0.045 * size, tint: '#ffe9cc', follow: anchor }), out = group(g);
      const lamp = { light, halo: hl, set(k) { light.intensity = I * k; hl.set(k * halo); hl.visible = k > 0; paint(k); return lamp; } }; out.lamp = lamp.set(on);
      return hero(out, [0, 0.305 * size, 0], { globe, body: g }, { bail: [0, 0.305 * size, 0], base: [0, 0.02 * size, 0] });
    },
    // book lying on y = 0, spine along z at -x. open: false = a bound volume (boards, a rounded spine with raised bands, a page block with visible leaves, a gilt title and a ribbon); open: true = a ledger lying open,
    //   both leaves arched from the gutter, ruled and written in ink (`columns`: true = a cash / betting ledger with figures). title: text on the cover.
    book({ open = false, w = 0.16, h = 0.23, t = 0.036, color = '#6d2a2a', title = 'LEDGER', columns = true, seed = 1 } = {}) {
      const cover = col(color), g = new THREE.Group(), rn = rng(seed * 9 + 4), leaves = (c, W, H) => { c.fillStyle = '#e9dfc6'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 2) { c.fillStyle = `rgba(120,100,70,${0.1 + 0.25 * rn()})`; c.fillRect(0, y, W, 1); } };
      if (!open) { const pm = mat('leaves', () => lit.material({ color: '#fff', map: canvasTex(leaves, 64, 64) })), pc = col('#e9dfc6');
        g.add(mesh(new THREE.BoxGeometry(w - 0.006, t - 0.007, h - 0.008), [pm, pm, pc, pc, pm, pm], 0.001, t / 2, 0), rbox(w + 0.004, 0.0035, h + 0.006, 0.0015, cover, 0, 0.00175, 0), rbox(w + 0.004, 0.0035, h + 0.006, 0.0015, cover, 0, t - 0.00175, 0));
        g.add(mesh(new THREE.CylinderGeometry(t / 2, t / 2, h + 0.006, 14, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2).scale(0.3, 1, 1), cover, -w / 2 - 0.001, t / 2, 0));
        for (const z of [-0.3, 0, 0.3]) g.add(mesh(new THREE.CylinderGeometry(t / 2 + 0.0012, t / 2 + 0.0012, 0.006, 14, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2).scale(0.3, 1, 1), col('#c9a24a'), -w / 2 - 0.001, t / 2, z * h));
        g.add(at(label_((c, W, H) => { c.lineWidth = W * 0.012; c.strokeRect(W * 0.07, H * 0.05, W * 0.86, H * 0.9); c.strokeRect(W * 0.1, H * 0.07, W * 0.8, H * 0.86); txt(c, title, W / 2, H * 0.3, W * 0.13, { color: '#fff', maxW: W * 0.7 }); c.fillRect(W * 0.3, H * 0.38, W * 0.4, H * 0.006); }, w, h, '#d9b45a', 256), 0, t + 0.0003, 0, -Math.PI / 2));
        g.add(mesh(new THREE.BoxGeometry(0.009, 0.0008, 0.05), col('#a8322a'), w * 0.2, t * 0.55, h / 2 + 0.02));
        return hero(g, [0, t / 2, 0], { cover: g.children[2] }); }
      const yAt = (x) => t * (0.18 + 0.4 * Math.sin(Math.PI * 0.82 * (Math.abs(x) / w) ** 0.55)), ink = (side) => (c, W, H) => { c.fillStyle = '#efe6cf'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(90,120,170,0.55)'; c.lineWidth = 1;
        for (let i = 1; i < 22; i++) { const y = H * (0.06 + 0.042 * i); c.beginPath(); c.moveTo(W * 0.05, y); c.lineTo(W * 0.95, y); c.stroke(); }
        c.strokeStyle = 'rgba(190,70,70,0.6)'; for (const x of columns ? [0.62, 0.8] : [0.12]) { c.beginPath(); c.moveTo(W * x, H * 0.04); c.lineTo(W * x, H * 0.96); c.stroke(); }
        c.fillStyle = '#2a2740'; for (let i = 1; i < 21 - 6 * side; i++) { const y = H * (0.045 + 0.042 * i); let x = W * 0.08; const end = W * ((columns ? 0.3 : 0.5) + 0.28 * rn()); while (x < end) { const l = W * (0.03 + 0.08 * rn()); c.fillRect(x, y, l, H * 0.007); x += l + W * 0.02; }
          if (columns) { txt(c, String(Math.floor(5 + 495 * rn())), W * 0.78, y - H * 0.004, H * 0.03, { color: '#2a2740', align: 'right', font: 'normal' }); txt(c, (1 + Math.floor(20 * rn())) + '/' + (1 + Math.floor(4 * rn())), W * 0.93, y - H * 0.004, H * 0.03, { color: '#2a2740', align: 'right', font: 'normal' }); } } };
      g.add(rbox(2 * w + 0.012, 0.0035, h + 0.008, 0.0015, cover, 0, 0.00175, 0));
      for (const s of [-1, 1]) { const sh = new THREE.Shape(), n = 14; sh.moveTo(0, 0.0035); sh.lineTo(w, 0.0035); for (let i = 0; i <= n; i++) sh.lineTo(w * (1 - i / n), 0.0035 + yAt(w * (1 - i / n)));
        const blk = mesh(new THREE.ExtrudeGeometry(sh, { depth: h - 0.006, bevelEnabled: false }).translate(0, 0, -(h - 0.006) / 2), col('#e4d9be')); blk.scale.x = s; if (s < 0) blk.material = col('#e4d9be', { side: THREE.BackSide }); g.add(blk);
        const pg = new THREE.PlaneGeometry(w - 0.004, h - 0.012, 14, 1).rotateX(-Math.PI / 2), p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + w / 2, X = s > 0 ? x : x - w; p.setXYZ(i, X, 0.0039 + yAt(X), p.getZ(i)); } pg.computeVertexNormals();
        g.add(face(ink(s > 0 ? 1 : 0), w, h, { geo: pg, px: 384, side: THREE.DoubleSide })); paperize(g.children.at(-1).material); }
      return hero(g, [0, 0.01, h / 2], { pages: g.children[1] });
    },
    // pencil lying on y = 0 along x (point at +x): a painted hexagonal body, a cut cone of bare wood with a graphite point, a crimped ferrule and an eraser
    pencil({ length = 0.19, r = 0.0038, color = '#e2b021' } = {}) {
      const y = r * 0.866, g = new THREE.Group(), bl = length * 0.78, x0 = -length / 2 + 0.02, hexg = (geo) => toCreasedNormals(geo.rotateZ(-Math.PI / 2).rotateX(Math.PI / 6), 0.3);
      g.add(mesh(hexg(new THREE.CylinderGeometry(r, r, bl, 6)), plastic(color, 0.35), x0 + bl / 2, y, 0), mesh(hexg(new THREE.CylinderGeometry(r * 0.36, r * 0.985, length * 0.085, 6)), col('#d8b98c'), x0 + bl + length * 0.0425, y, 0));
      g.add(mesh(new THREE.ConeGeometry(r * 0.36, length * 0.032, 10).rotateZ(-Math.PI / 2), col('#33313a'), x0 + bl + length * 0.101, y, 0));
      const fer = lathe([[0, 0], [r * 1.04, 0], [r * 1.04, 0.003], [r * 0.95, 0.0038], [r * 1.04, 0.0046], [r * 1.04, 0.008], [r * 0.95, 0.0088], [r * 1.04, 0.0096], [r * 1.04, 0.013], [0, 0.013]], M.brass, 12, 0.4); fer.geometry.rotateZ(Math.PI / 2); fer.position.set(x0 + 0.0005, y, 0);
      const er = lathe([[0, 0], [r * 0.9, 0], [r * 0.98, 0.001], [r * 0.98, 0.0065], [r * 0.6, 0.008], [0, 0.008]], col('#d98f8a'), 12, 0.9); er.geometry.rotateZ(Math.PI / 2); er.position.set(x0 - 0.012, y, 0); g.add(fer, er);
      return hero(g, [length * 0.12, y, 0], { body: g.children[0] }, { point: [length / 2, y, 0] });
    },
    // struck coins: stacks of the given heights side by side (each coin with a raised rim and its own small offset and turn) and a few loose coins lying flat. stacks: [n, ...], loose: count
    coins({ stacks = [9, 6, 3], loose = 4, r = 0.019, t = 0.0026, metal = M.brass, seed = 1 } = {}) {
      const rn = rng(seed * 5 + 2), gs = [], coin = () => new THREE.LatheGeometry(V2([[0, 0], [r * 0.97, 0], [r, t * 0.12], [r, t * 0.88], [r * 0.97, t], [r * 0.86, t], [r * 0.82, t * 0.82], [0, t * 0.82]]), 22), g = new THREE.Group();
      stacks.forEach((n, k) => { let x = (k - (stacks.length - 1) / 2) * r * 2.25 + (rn() - 0.5) * r * 0.3, z = (rn() - 0.5) * r * 0.8; for (let i = 0; i < n; i++) { x += (rn() - 0.5) * r * 0.1; z += (rn() - 0.5) * r * 0.1; gs.push(coin().translate(x, t * i, z)); } });
      for (let i = 0; i < loose; i++) { const a = rn() * 6.28, d = r * (2.2 + 1.6 * rn()); gs.push(coin().translate((stacks.length / 2) * r * 2.3 * Math.cos(a) + d * Math.cos(a), i % 3 === 2 ? t : 0, r * 2.2 + d * Math.abs(Math.sin(a)))); }
      g.add(mesh(smooth(mergeGeometries(gs), 0.5), metal)); return hero(g, [0, t * Math.max(...stacks, 1), 0], { coins: g.children[0] });
    },
    // betting slips / tickets fanned on a surface: each a printed paper (a coloured header band, ruled entries, a serial, a big number) with a perforated stub and a slight curl. numbers: the big figures; kind: 'slip' | 'ticket'
    slips({ n = 5, w = 0.075, h = 0.15, kind = 'slip', numbers = null, color = kind === 'ticket' ? '#c9503c' : '#2f6fb0', paper = kind === 'ticket' ? '#f0d9a0' : '#f3efe4', head = kind === 'ticket' ? 'ADMIT ONE' : 'BETTING SLIP', seed = 1 } = {}) {
      const rn = rng(seed * 7 + 3), g = new THREE.Group(), parts = {};
      for (let i = 0; i < n; i++) { const num = numbers?.[i] ?? Math.floor(100 + 900 * rn()), sr = String(Math.floor(1e5 + 9e5 * rn())), geo = new THREE.PlaneGeometry(w, h, 4, 10).rotateX(-Math.PI / 2), p = geo.attributes.position, curl = 0.04 + 0.1 * rn();
        for (let k = 0; k < p.count; k++) { const u = Math.max(0, -p.getZ(k) / h + 0.5), v = 2 * p.getX(k) / w; p.setY(k, curl * h * u ** 3 + 0.03 * w * v * v); } geo.computeVertexNormals();   // a slight bend across
        const s = face((c, W, H) => { c.fillStyle = paper; c.fillRect(0, 0, W, H); c.fillStyle = color; c.fillRect(0, 0, W, H * 0.13); txt(c, head, W / 2, H * 0.068, H * 0.05, { color: '#fff', maxW: W * 0.9 });
          c.fillStyle = 'rgba(40,40,60,0.75)'; for (let k = 0; k < 5; k++) { c.fillRect(W * 0.08, H * (0.2 + 0.055 * k), W * (0.3 + 0.4 * rn()), H * 0.008); c.fillRect(W * 0.8, H * (0.2 + 0.055 * k), W * 0.12, H * 0.008); }
          c.strokeStyle = color; c.lineWidth = W * 0.02; c.strokeRect(W * 0.14, H * 0.52, W * 0.72, H * 0.2); txt(c, String(num), W / 2, H * 0.625, H * 0.13, { color: '#22212b', maxW: W * 0.62 });
          for (let x = 0.03; x < 1; x += 0.06) { c.beginPath(); c.arc(W * x, H * 0.8, W * 0.012, 0, 6.3); c.fillStyle = 'rgba(60,50,40,0.5)'; c.fill(); } txt(c, 'No ' + sr, W / 2, H * 0.9, H * 0.045, { color, font: 'normal', family: 'Courier New, monospace' }); }, w, h, { geo, px: 192, side: THREE.DoubleSide });
        paperize(s.material);
        s.castShadow = true; s.position.set((i - (n - 1) / 2) * w * 0.55 + (rn() - 0.5) * w * 0.2, 0.0012 + i * 0.0009, (rn() - 0.5) * h * 0.18); s.rotation.y = (i - (n - 1) / 2) * 0.22 + (rn() - 0.5) * 0.25; g.add(s); parts['slip' + (i + 1)] = s; }
      return hero(g, [0, 0.004, 0], parts);
    },
    // chalkboard: a slate in a chamfered wooden frame with a chalk ledge, two sticks of chalk and a felt eraser; text written by code in a chalk hand. lines: ['title', 'left\tright', ...] (a tab = a right-hand column: odds, prices,
    //   times); stand: 'easel' (stands on y = 0, leans back) | 'wall' (back on z = 0, bottom on y = 0). prop.write(lines) writes again; prop.parts.slate carries the text.
    chalkboard({ w = 0.9, h = 0.65, lines = ['TODAY', 'RED RUM\t5/1', 'DESERT ORCHID\t7/2', 'ARKLE\t9/1'], stand = 'easel', frame = ['#8f6a45'], slate = '#2c3a35', chalk = '#f1eee4', seed = 1 } = {}) {
      const fw = 0.045, b = new THREE.Group(), draw = (ls) => (c, W, H) => { const rn = rng(seed * 3 + 8); c.fillStyle = slate; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(230,232,225,${0.012 + 0.03 * rn()})`; c.beginPath(); c.ellipse(W * rn(), H * rn(), W * (0.04 + 0.16 * rn()), H * (0.02 + 0.06 * rn()), rn() * 3, 0, 6.3); c.fill(); }   // wiped chalk dust
        const rows = ls.length, lh = H * 0.86 / Math.max(rows, 3); ls.forEach((l, i) => { const [a, r] = String(l).split('\t'), y = H * 0.09 + lh * (i + 0.5), px = lh * (i === 0 && rows > 1 ? 0.7 : 0.56), o = { color: chalk, family: '"Chalkduster", "Bradley Hand", "Comic Sans MS", cursive', font: 'normal' };
          c.save(); c.translate(0, (rn() - 0.5) * lh * 0.08); c.rotate((rn() - 0.5) * 0.012); if (r == null) txt(c, a, W / 2, y, px, { ...o, maxW: W * 0.88 }); else { txt(c, a, W * 0.07, y, px, { ...o, align: 'left', maxW: W * 0.6 }); txt(c, r, W * 0.93, y, px, { ...o, align: 'right', maxW: W * 0.24 }); }
          if (i === 0 && rows > 1) { c.strokeStyle = chalk; c.lineWidth = H * 0.008; c.beginPath(); c.moveTo(W * 0.2, y + lh * 0.42); c.lineTo(W * 0.8, y + lh * 0.45); c.stroke(); } c.restore(); }); };
      const sl = face(draw(lines), w - 2 * fw + 0.01, h - 2 * fw + 0.01, { px: 1024 }); sl.position.set(0, h / 2, 0.012); const tm = { lit: frame, chamfer: 0.006 };
      b.add(rbox(w - 0.02, h - 0.02, 0.012, 0.002, col('#3a342f'), 0, h / 2, 0.004), sl, at(S.beam(w, fw, 0.03, tm), 0, fw / 2, 0.015), at(S.beam(w, fw, 0.03, tm), 0, h - fw / 2, 0.015));
      for (const s of [-1, 1]) b.add(at(S.beam(fw, h - 2 * fw, 0.03, tm), s * (w - fw) / 2, h / 2, 0.015));
      b.add(at(S.beam(w * 0.9, 0.012, 0.05, tm), 0, fw * 0.3, 0.05), mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 8).rotateZ(Math.PI / 2), col('#f3f0e6'), -w * 0.2, fw * 0.3 + 0.011, 0.055), mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.045, 8).rotateZ(1.3), col('#e8c8c0'), -w * 0.08, fw * 0.3 + 0.011, 0.06));
      b.add(rbox(0.11, 0.022, 0.04, 0.005, col('#4a4640'), w * 0.22, fw * 0.3 + 0.017, 0.055), at(S.beam(0.11, 0.012, 0.042, { lit: frame }), w * 0.22, fw * 0.3 + 0.034, 0.055));
      const g = group(b); g.write = (ls) => { sl.redraw(draw(ls)); return g; };
      if (stand === 'easel') { const lean = 0.2, up = 0.72, Lg = up + h + 0.06, E = new THREE.Group(), fl = { lit: frame }, T = [(Lg - 0.05) * Math.cos(lean), -(Lg - 0.05) * Math.sin(lean)], ph = 0.36, Lr = T[0] / Math.cos(ph);   // two front legs in the board's plane, one rear leg hinged under their tops
        for (const s of [-1, 1]) E.add(at(S.beam(0.04, Lg, 0.028, fl), s * w * 0.36, Lg / 2, -0.016, 0, 0, s * -0.045)); E.add(at(S.beam(w * 0.82, 0.035, 0.05, fl), 0, up - 0.018, 0.01), b); b.position.set(0, up, 0); E.rotation.x = -lean;
        g.add(E, at(S.beam(0.04, Lr, 0.028, fl), 0, T[0] - Lr / 2 * Math.cos(ph), T[1] - 0.03 - Lr / 2 * Math.sin(ph), ph)); }
      return hero(g, stand === 'easel' ? [0, (0.72 + h) * Math.cos(0.2), -(0.72 + h) * Math.sin(0.2)] : [0, h, 0.03], { slate: sl, board: b });   // the top edge of the frame
    },
    // banker's desk lamp (a 1990s casino cage, a betting-shop counter): a weighted brass foot, a swan-neck, a green glass trough shade lit from inside, a pull chain. prop.lamp = { light, set(k) }
    tableLamp({ on = 1, shade = '#176343', color = '#ffe2b8', intensity = 0.3, distance = 2.4 } = {}) {
      const g = new THREE.Group(), base = lathe([[0, 0], [0.085, 0], [0.09, 0.006], [0.086, 0.014], [0.05, 0.024], [0.022, 0.034], [0.016, 0.05], [0, 0.05]], M.brass, 32); base.geometry.scale(1, 1, 0.62); g.add(base);
      g.add(tube([[0, 0.04, 0], [0, 0.2, -0.005], [0, 0.3, 0.0], [0, 0.345, 0.04], [0, 0.35, 0.07]], 0.0075, M.brass, 32, 10));
      const sm = shiny.std({ lit: shade, roughness: 0.2, envMapIntensity: 0.6, side: THREE.DoubleSide, emissive: '#2fd08a', emissiveIntensity: 0 }), L = 0.27, R = 0.06;
      const sh = mesh(new THREE.CylinderGeometry(R, R, L, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), sm, 0, 0.335, 0.075); sh.geometry.scale(1, 0.8, 1);
      const innerM = flat(new THREE.MeshBasicMaterial({ color: '#fff4d6', side: THREE.BackSide })), inner = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.003, R - 0.003, L - 0.006, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.8, 1), innerM); inner.position.copy(sh.position);
      g.add(sh, inner); for (const s of [-1, 1]) g.add(mesh(new THREE.CircleGeometry(R, 16, 0, Math.PI).rotateY(Math.PI / 2).scale(1, 0.8, 1), sm, s * L / 2, 0.335, 0.075), rbox(0.008, 0.008, 2 * R + 0.008, 0.002, M.brass, s * L / 2, 0.335, 0.075));
      for (let i = 0; i < 9; i++) g.add(mesh(new THREE.SphereGeometry(0.0022, 6, 5), M.brass, L * 0.3, 0.325 - i * 0.008, 0.075 + R * 0.55)); g.add(lathe([[0, 0], [0.004, 0.002], [0.005, 0.012], [0, 0.016]], M.brass, 10), ); g.children[g.children.length - 1].position.set(L * 0.3, 0.238, 0.075 + R * 0.55);
      const { light } = lit.lamp([0, 0, 0], { color, intensity: 0, distance, glow: 0 }), I = intensity * Math.PI * 2 ** 1.2; light.decay = 1.2; g.add(light); light.position.set(0, 0.3, 0.075);
      const lamp = { light, set(k) { light.intensity = I * k; sm.emissiveIntensity = 0.3 * k; innerM.color.set('#3c4a44').lerp(new THREE.Color('#fff4d6'), k); return lamp; } }; g.lamp = lamp.set(on);
      return hero(g, [0, 0.2, 0], { shade: sh, base });
    },
    // 1980s-90s computer terminal standing on y = 0, facing +z: a moulded case that tapers to the back, a dark bezel round a bulged glass tube, vents, a badge, a power light, a floppy slot, and a wedge keyboard with real key caps.
    //   The SCREEN is a canvas you draw on: prop.print('line 1\nline 2', { color: '#5dff8a', size: 0.09 }) writes phosphor text (scan lines, a block cursor); prop.screen.redraw((g, W, H) => ...) draws anything. It is self-lit.
    terminal({ text = 'READY.\n> RUN ODDS\nRACE 4  14:30\n 1 RED RUM   5/1\n 2 ARKLE     9/1\n> _', color = '#5dff8a', w = 0.38, h = 0.31, d = 0.36, caseColor = '#d6ccb4', keyboard = true } = {}) {
      const pl = plastic(caseColor, 0.55), dk = plastic('#2a2a2e', 0.4), g = new THREE.Group(), y0 = 0.035, zf = d / 2;
      const rear = new RoundedBoxGeometry(w * 0.95, h * 0.93, d - 0.05, 3, 0.022), p = rear.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - 0.3 * (0.5 - p.getZ(i) / (d - 0.05)); p.setXYZ(i, p.getX(i) * k, (p.getY(i) + h * 0.465) * (1 - 0.22 * (0.5 - p.getZ(i) / (d - 0.05))) - h * 0.465, p.getZ(i)); } rear.computeVertexNormals();
      g.add(mesh(rear, pl, 0, y0 + h / 2, -0.025), rbox(w, h, 0.055, 0.014, pl, 0, y0 + h / 2, zf - 0.0275), lathe([[0, 0], [0.11, 0], [0.115, 0.006], [0.1, 0.02], [0.07, 0.036], [0, 0.036]], pl, 28));
      const sw = w * 0.74, sh = h * 0.62, sy = y0 + h * 0.56; g.add(rbox(sw + 0.03, sh + 0.03, 0.012, 0.012, dk, 0, sy, zf - 0.003));
      const sg = new THREE.PlaneGeometry(sw, sh, 14, 12), q = sg.attributes.position; for (let i = 0; i < q.count; i++) { const a = q.getX(i) / (sw / 2), b = q.getY(i) / (sh / 2); q.setZ(i, 0.009 * (1 - a * a) * (1 - b * b)); }
      const draw = (s, o = {}) => (c, W, H) => { const fg = o.color ?? color, lines = String(s).split('\n'), px = H * (o.size ?? Math.min(0.105, 0.8 / lines.length)); c.fillStyle = '#06110b'; c.fillRect(0, 0, W, H);
        const gr = c.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, W * 0.62); gr.addColorStop(0, 'rgba(60,110,80,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
        c.shadowColor = fg; c.shadowBlur = px * 0.35; lines.forEach((l, i) => txt(c, l.replace(/_$/, '█'), W * 0.07, H * 0.1 + px * 1.18 * (i + 0.5), px, { color: fg, align: 'left', family: 'Menlo, "Courier New", monospace' })); c.shadowBlur = 0;
        c.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.5); };
      const screen = face(draw(text), sw, sh, { px: 640, glow: true, geo: sg }); screen.position.set(0, sy, zf + 0.0035); g.add(screen);
      g.add(rbox(0.11, 0.008, 0.004, 0.002, dk, w * 0.2, y0 + h * 0.13, zf + 0.001), mesh(new THREE.SphereGeometry(0.004, 8, 6), flat(new THREE.MeshBasicMaterial({ color: '#7dff6a' })), -w * 0.36, y0 + h * 0.13, zf + 0.001), rbox(0.05, 0.014, 0.003, 0.001, M.steel, -w * 0.24, y0 + h * 0.13, zf + 0.001));
      g.add(at(label_((c, W, H) => { for (let i = 0; i < 16; i++) c.fillRect(W * (0.04 + 0.058 * i), 0, W * 0.03, H); }, w * 0.6, 0.07, '#4a463c', 128), 0, y0 + h * 0.84, -0.07, -Math.PI / 2 + 0.2));
      const out = hero(group(g), [0, y0 + h, 0], { screen, case: g.children[1] }); out.screen = screen; out.print = (s, o) => { screen.redraw(draw(s, o)); return out; };
      if (keyboard) { const kw = 0.4, kd = 0.15, kb = new THREE.Group(), base = slab([[-kd / 2, 0], [kd / 2, 0], [kd / 2, 0.012], [-kd / 2, 0.032]], kw, 0.004, pl); base.geometry.rotateY(-Math.PI / 2); kb.add(base);
        const caps = [[], []], cap = (cw) => toCreasedNormals(new THREE.CylinderGeometry(0.0062 * Math.SQRT2, 0.0082 * Math.SQRT2, 0.008, 4, 1).rotateY(Math.PI / 4).scale(cw, 1, 1), 0.3), slope = Math.atan2(0.02, kd), keys = new THREE.Group();
        for (let r = 0; r < 5; r++) { const n = r === 4 ? 1 : 19; for (let k = 0; k < n; k++) { const cw = r === 4 ? 7 : 1, x = r === 4 ? -0.02 : -0.171 + k * 0.019 + (r % 2) * 0.004, grey = r === 4 ? 0 : (k < 1 || k > 13 || (r === 0)) ? 1 : 0; if (r < 4 && k === 14) continue; caps[grey].push(cap(cw).translate(x, 0.004, -0.045 + r * 0.019)); } }
        keys.add(mesh(mergeGeometries(caps[0]), plastic('#ece4d0', 0.5)), mesh(mergeGeometries(caps[1]), plastic('#9d968a', 0.5))); keys.rotation.x = slope; keys.position.set(0, 0.0215, 0.004); kb.add(keys); kb.position.set(0, 0, zf + 0.14); out.add(kb); out.parts.keyboard = kb; out.grips.keyboard = [0, 0.03, zf + 0.14]; }
      return out;
    },
    // telephone. kind: 'desk' (a 1990s push-button set: wedge body, 12 keys, a handset across the cradle on a coiled cord; dial: 'rotary' = a finger wheel instead) standing on y = 0, facing +z |
    //   'pay' (a coin box for a phone booth: back on z = 0, bottom on y = 0: armoured steel case, coin slot, keypad, a small display, coin return, the handset hanging on its hook at the left, a steel-wound cord).
    //   prop.parts.handset is a Group you can lift (prop.grips.handset); display: text of the pay phone's display.
    telephone({ kind = 'desk', dial = 'keys', color = kind === 'pay' ? '#3f5d7a' : '#b9b3a2', display = 'INSERT COIN' } = {}) {
      const g = new THREE.Group(), dark = plastic('#232226', 0.35), body = kind === 'pay' ? enamel(color) : plastic(color, 0.4), hs = new THREE.Group(), hm = kind === 'pay' ? dark : body;
      // the handset: a flattened bar between an ear cup and a mouth cup (along x, cups down); the same on both kinds
      const bar = tube([[-0.085, 0.004, 0], [-0.05, 0.018, 0], [0, 0.022, 0], [0.05, 0.018, 0], [0.085, 0.004, 0]], 0.0125, hm, 24, 10); bar.geometry.scale(1, 0.8, 1.25); hs.add(bar);
      for (const s of [-1, 1]) { const cup = lathe([[0, -0.03], [0.022, -0.03], [0.027, -0.024], [0.027, -0.012], [0.02, 0.004], [0.012, 0.012], [0, 0.014]], hm, 20); cup.position.set(s * 0.085, 0.006, 0); cup.rotation.z = s * 0.2; hs.add(cup, at(mesh(new THREE.CircleGeometry(0.019, 16).rotateX(Math.PI / 2), M.dark), s * 0.091, -0.0245, 0, 0, 0, s * 0.2)); }
      const keypad = (kw, parent, x, y, z, rx, metal) => { const kg = new THREE.Group(), caps = [], lab = '123456789*0#'; for (let i = 0; i < 12; i++) caps.push(new RoundedBoxGeometry(kw * 0.24, 0.006, kw * 0.2, 2, 0.002).translate((i % 3 - 1) * kw * 0.31, 0.003, (Math.floor(i / 3) - 1.5) * kw * 0.27));
        kg.add(mesh(mergeGeometries(caps), metal ? M.steel : plastic('#efe9da', 0.45)), at(label_((c, W, H) => { for (let i = 0; i < 12; i++) txt(c, lab[i], W * (0.5 + (i % 3 - 1) * 0.31), H * (0.5 + (Math.floor(i / 3) - 1.5) * 0.25), H * 0.13, { color: '#fff' }); }, kw, kw * 1.08, '#2a2830', 256), 0, 0.0063, 0, -Math.PI / 2));
        kg.position.set(x, y, z); kg.rotation.x = rx; parent.add(kg); return kg; };
      if (kind === 'pay') { const w = 0.27, h = 0.5, d = 0.15; g.add(rbox(w, h, d, 0.016, body, 0, h / 2, d / 2), rbox(w * 0.9, h * 0.5, 0.012, 0.006, M.steel, 0, h * 0.68, d + 0.003), rbox(w * 0.9, h * 0.3, 0.012, 0.006, body, 0, h * 0.22, d + 0.003));
        const disp = face((c, W, H) => { c.fillStyle = '#93a886'; c.fillRect(0, 0, W, H); txt(c, display, W / 2, H / 2, H * 0.55, { color: '#1d2a1c', family: 'Menlo, "Courier New", monospace', maxW: W * 0.92 }); }, w * 0.5, 0.032, { px: 256, glow: true }); disp.position.set(-w * 0.12, h * 0.86, d + 0.0095); g.add(disp, rbox(w * 0.54, 0.042, 0.006, 0.003, dark, -w * 0.12, h * 0.86, d + 0.006));
        g.add(rbox(0.05, 0.075, 0.008, 0.003, M.steel, w * 0.31, h * 0.84, d + 0.009), mesh(new THREE.PlaneGeometry(0.005, 0.034), M.dark, w * 0.31, h * 0.85, d + 0.0135)); keypad(0.1, g, w * 0.02, h * 0.64, d + 0.009, Math.PI / 2, true);
        g.add(rbox(0.09, 0.07, 0.01, 0.004, M.steel, w * 0.18, h * 0.2, d + 0.008), mesh(new THREE.PlaneGeometry(0.066, 0.03), M.dark, w * 0.18, h * 0.185, d + 0.0135), rbox(0.07, 0.028, 0.006, 0.003, M.steel, w * 0.18, h * 0.225, d + 0.014));
        g.add(at(label_((c, W, H) => { txt(c, 'TELEPHONE', W / 2, H * 0.3, H * 0.34, { color: '#fff', maxW: W * 0.9 }); c.fillRect(W * 0.1, H * 0.6, W * 0.8, H * 0.06); c.fillRect(W * 0.1, H * 0.78, W * 0.55, H * 0.06); }, w * 0.5, 0.07, '#e9e4d6', 256), -w * 0.14, h * 0.22, d + 0.0095));
        g.add(rbox(0.03, 0.04, 0.05, 0.006, M.steel, -w / 2 - 0.012, h * 0.74, d * 0.6)); hs.rotation.set(0, Math.PI / 2, Math.PI / 2, 'ZYX'); hs.position.set(-w / 2 - 0.04, h * 0.62, d * 0.6);
        g.add(tube([[-w / 2 - 0.04, h * 0.62 - 0.11, d * 0.6], [-w / 2 - 0.05, h * 0.32, d * 0.62], [-w / 2 - 0.02, h * 0.12, d * 0.66], [-w * 0.3, h * 0.07, d * 0.7], [-w * 0.2, h * 0.1, d * 0.55]], 0.006, M.steel, 40, 8));
        g.add(hs); return hero(g, [-w / 2 - 0.04, h * 0.62, d * 0.6], { handset: hs, display: disp }, { handset: [-w / 2 - 0.04, h * 0.62, d * 0.6], coin: [w * 0.31, h * 0.85, d + 0.02], keys: [w * 0.02, h * 0.64, d + 0.02] }); }
      const w = 0.2, d = 0.21, base = slab([[-d / 2, 0], [d / 2, 0], [d / 2, 0.02], [-d * 0.05, 0.056], [-d * 0.2, 0.078], [-d / 2, 0.08]], w, 0.012, body, 6); base.geometry.rotateY(-Math.PI / 2); g.add(base);
      const slope = Math.atan2(0.036, d * 0.55), fy = 0.0375, fz = d * 0.225 + 0.035;
      if (dial === 'rotary') { const dg = new THREE.Group(); dg.add(lathe([[0, 0], [0.047, 0], [0.047, 0.004], [0.044, 0.007], [0, 0.007]], dark, 28), mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16), M.steel, 0, 0.009, 0), mesh(new THREE.BoxGeometry(0.004, 0.006, 0.016), M.steel, 0.03, 0.01, 0.036));
        dg.add(at(face((c, W, H) => { c.fillStyle = '#232226'; c.fillRect(0, 0, W, H); for (let i = 0; i < 10; i++) { const a = 0.6 + i * 0.52, x = W / 2 + Math.cos(a) * W * 0.34, y = H / 2 - Math.sin(a) * H * 0.34; c.fillStyle = '#efe9da'; c.beginPath(); c.arc(x, y, W * 0.075, 0, 6.3); c.fill(); txt(c, String((i + 1) % 10), x, y, W * 0.09, { color: '#232226' }); } }, 0.088, 0.088, { px: 256, geo: new THREE.CircleGeometry(0.044, 28) }), 0, 0.0075, 0, -Math.PI / 2));
        dg.position.set(0, fy, fz - 0.035); dg.rotation.x = slope; g.add(dg); }
      else { keypad(0.08, g, 0, fy, fz - 0.035, slope, false); g.add(at(label_((c, W, H) => { for (let i = 0; i < 7; i++) c.fillRect(W * 0.1, H * (0.08 + 0.13 * i), W * 0.8, H * 0.06); }, 0.05, 0.03, '#3a3833', 64), 0, 0.0683, -d * 0.125, -Math.PI / 2 + 0.6)); }
      for (const s of [-1, 1]) g.add(rbox(0.05, 0.022, 0.05, 0.006, body, s * 0.07, 0.086, -d * 0.3));
      hs.position.set(0, 0.118, -d * 0.3); const coil = []; for (let i = 0; i <= 150; i++) { const u = i / 150, a = u * 2 * Math.PI * 22, cx = -0.1 - 0.05 * Math.sin(Math.PI * u), cy = lerp(0.1, 0.012, u ** 0.5), cz = lerp(-d * 0.3, -d * 0.52, u); coil.push([cx + 0.006 * Math.cos(a) * 0.3, cy + 0.006 * Math.cos(a), cz + 0.006 * Math.sin(a)]); }
      g.add(hs, tube(coil, 0.0016, dark, 600, 5));
      return hero(g, [0, 0.14, -d * 0.3], { handset: hs, base }, { handset: [0, 0.14, -d * 0.3] });
    },
    // keno / lottery draw board on a wall (back on z = 0, bottom on y = 0): `count` numbered cells in `cols` columns behind a brass frame under a header; the numbers in `lit` glow (self-lit), the rest stay dim.
    //   prop.set([3, 17, 42]) lights another draw; prop.cell(n) -> [x, y, z] group-local centre of a number (for a glint, a pointing hand, a camera target).
    kenoBoard({ w = 1.0, h = 0.86, cols = 10, count = 80, lit: on = [4, 11, 23, 37, 42, 58, 66, 71], title = 'KENO', glow = '#ffd84a', dim = '#4a1218', ink = '#b0585c' } = {}) {
      const rows = Math.ceil(count / cols), g = new THREE.Group(), hd = 0.16, bw = w - 0.1, bh = h - 0.1, draw = (ns) => (c, W, H) => { const S = new Set(ns), top = H * hd, cw = W / cols, ch = (H - top) / rows; c.fillStyle = '#1a0a0d'; c.fillRect(0, 0, W, H);
        txt(c, title, W / 2, top * 0.52, top * 0.7, { color: glow, maxW: W * 0.9 }); for (let x = 0.03; x < 1; x += 0.045) for (const y of [0.1, 0.92]) { c.fillStyle = Math.round(x * 100) % 2 ? glow : '#ff5a3c'; c.beginPath(); c.arc(W * x, top * y, top * 0.035, 0, 6.3); c.fill(); }
        for (let i = 0; i < count; i++) { const x = (i % cols) * cw, y = top + Math.floor(i / cols) * ch, hit = S.has(i + 1); c.fillStyle = hit ? glow : dim; c.beginPath(); c.roundRect(x + cw * 0.07, y + ch * 0.08, cw * 0.86, ch * 0.84, cw * 0.12); c.fill();
          if (hit) { c.strokeStyle = '#fff6c8'; c.lineWidth = cw * 0.04; c.stroke(); } txt(c, String(i + 1), x + cw / 2, y + ch * 0.53, ch * 0.5, { color: hit ? '#3a1200' : ink }); } };
      const board = face(draw(on), bw, bh, { px: 1024, glow: true }); board.position.set(0, h / 2, 0.031); g.add(rbox(w, h, 0.03, 0.008, plastic('#1b1416', 0.5), 0, h / 2, 0.015), board);
      for (const s of [-1, 1]) g.add(rbox(0.035, h + 0.01, 0.045, 0.01, M.brass, s * (w / 2 - 0.0175), h / 2, 0.0225), rbox(w + 0.01, 0.035, 0.045, 0.01, M.brass, 0, h / 2 + s * (h / 2 - 0.0175), 0.0225));
      hero(g, [0, h / 2, 0.05], { board }); g.set = (ns) => { board.redraw(draw(ns)); return g; };
      g.cell = (n) => [-bw / 2 + bw / cols * ((n - 1) % cols + 0.5), h / 2 + bh / 2 - bh * hd - (bh * (1 - hd)) / rows * (Math.floor((n - 1) / cols) + 0.5), 0.032]; return g;
    },
    // numbered draw balls (keno, lottery, bingo) resting in the groove of a wooden rail along x: glossy coloured balls, each with its number in a white disc on two sides. numbers: [7, 23, ...]; colors cycle
    balls({ numbers = [7, 23, 41, 68, 12], r = 0.028, colors = ['#d8392f', '#2f6fd0', '#e8b521', '#2f9a55', '#8a4ac0'], rail = true } = {}) {
      const g = new THREE.Group(), parts = {}, n = numbers.length, geo = new THREE.SphereGeometry(r, 28, 18);
      numbers.forEach((num, i) => { const cl = colors[i % colors.length], t = canvasTex((c, W, H) => { c.fillStyle = cl; c.fillRect(0, 0, W, H); for (const u of [0.25, 0.75]) { c.fillStyle = '#f6f3ea'; c.beginPath(); c.ellipse(W * u, H / 2, H * 0.3, H * 0.3, 0, 0, 6.3); c.fill(); txt(c, String(num), W * u, H * 0.52, H * 0.34, { color: '#1c1a22', maxW: H * 0.5 }); } }, 256, 128);
        const b = mesh(geo, shiny.std({ color: lit.albedoFor('#ffffff').hex, map: t, roughness: 0.22, envMapIntensity: 0.5 }), (i - (n - 1) / 2) * r * 2.06, r + (rail ? 0.012 : 0), 0); b.rotation.set(-0.3, (i % 3 - 1) * 0.14, (i % 2 - 0.5) * 0.2, 'YXZ'); g.add(b); parts['ball' + num] = b; });
      if (rail) g.add(at(S.beam(n * r * 2.06 + 0.03, 0.02, r * 1.5, { lit: ['#8f6a45'], chamfer: 0.004 }), 0, 0.01, 0));
      return hero(g, [0, r + 0.012, 0], parts);
    },
    // casino chips: stacks (each chip with striped edge inserts, a ring and its value on the face, a little turned and offset) and a few lying loose. stacks: [{ n, color, value }, ...]
    chips({ stacks = [{ n: 10, color: '#c0392b', value: 5 }, { n: 7, color: '#2f8a4e', value: 25 }, { n: 12, color: '#22212b', value: 100 }, { n: 4, color: '#2f5fb0', value: 10 }], loose = 3, r = 0.02, t = 0.0034, seed = 1 } = {}) {
      const rn = rng(seed * 3 + 9), g = new THREE.Group(), parts = {}, chip = () => { const c = new THREE.CylinderGeometry(r, r, t, 28), uv = c.attributes.uv, nm = c.attributes.normal; for (let i = 0; i < uv.count; i++) uv.setY(i, Math.abs(nm.getY(i)) > 0.5 ? 0.2 + 0.8 * uv.getY(i) : 0.2 * uv.getY(i)); return c; };
      stacks.forEach(({ n, color, value }, k) => { const tx = canvasTex((c, W, H) => { const R = W / 2, top = H * 0.8; c.fillStyle = color; c.fillRect(0, 0, W, H); c.fillStyle = '#f4efe2'; for (let i = 0; i < 6; i++) { c.fillRect(W * (i / 6 + 0.03), top, W * 0.085, H - top); c.beginPath(); c.moveTo(R, top / 2); c.arc(R, top / 2, R, i * 1.0472 + 0.14, i * 1.0472 + 0.5); c.fill(); }
          c.fillStyle = color; c.beginPath(); c.arc(R, top / 2, R * 0.8, 0, 6.3); c.fill(); c.strokeStyle = '#f4efe2'; c.lineWidth = R * 0.045; c.beginPath(); c.arc(R, top / 2, R * 0.62, 0, 6.3); c.stroke(); txt(c, String(value ?? ''), R, top / 2 + R * 0.03, R * 0.5, { color: '#f4efe2', maxW: R }); }, 256, 320);
        const m = shiny.std({ color: lit.albedoFor('#ffffff').hex, map: tx, roughness: 0.5, envMapIntensity: 0.3 }), gs = []; let x = (k - (stacks.length - 1) / 2) * r * 2.3, z = (rn() - 0.5) * r;
        for (let i = 0; i < n; i++) gs.push(chip().rotateY(rn() * 6.28).translate(x + (rn() - 0.5) * r * 0.08, t * (i + 0.5), z + (rn() - 0.5) * r * 0.08));
        if (k < loose) { const a = rn() * 6.28; gs.push(chip().rotateY(a).translate(x + (rn() - 0.5) * r * 1.5, t * 0.5, z + r * (2.4 + 1.5 * rn())), chip().rotateY(a).rotateX(-1.25).translate(x + r * 0.2, r * 0.95, z + r * 1.25 + t)); }
        const s = mesh(mergeGeometries(gs), m); g.add(s); parts['stack' + (k + 1)] = s; });
      return hero(g, [0, t * Math.max(...stacks.map((s) => s.n)), 0], parts);
    },
    // bank-note bundles: strapped bricks of notes (printed faces, leaf lines on the sides, a paper band) piled in rows with small turns. bundles: how many; value: the figure printed on the notes
    cash({ bundles = 7, value = 100, color = '#7f9a7a', band = '#d9a23a', w = 0.156, d = 0.066, t = 0.014, seed = 1 } = {}) {
      const rn = rng(seed * 11 + 6), g = new THREE.Group(), parts = {}, note = lit.material({ color: '#fff', map: canvasTex((c, W, H) => { c.fillStyle = '#e6ead8'; c.fillRect(0, 0, W, H); c.strokeStyle = color; c.lineWidth = H * 0.05; c.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H * 0.88); c.lineWidth = H * 0.012; c.strokeRect(H * 0.13, H * 0.13, W - H * 0.26, H * 0.74);
        c.fillStyle = color; c.beginPath(); c.ellipse(W / 2, H / 2, H * 0.27, H * 0.33, 0, 0, 6.3); c.fill(); c.fillStyle = '#e6ead8'; c.beginPath(); c.ellipse(W / 2, H * 0.45, H * 0.11, H * 0.14, 0, 0, 6.3); c.fill(); c.fillRect(W / 2 - H * 0.16, H * 0.6, H * 0.32, H * 0.2);
        for (const [x, y] of [[0.14, 0.3], [0.86, 0.3], [0.14, 0.72], [0.86, 0.72]]) txt(c, String(value), W * x, H * y, H * 0.2, { color, maxW: W * 0.16 }); for (let i = 0; i < 9; i++) { c.fillStyle = color; c.fillRect(W * 0.24, H * (0.22 + 0.07 * i), W * 0.12, H * 0.012); c.fillRect(W * 0.64, H * (0.22 + 0.07 * i), W * 0.12, H * 0.012); } }, 512, 216) });
      const side = lit.material({ color: '#fff', map: canvasTex((c, W, H) => { c.fillStyle = '#dfe3d0'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 2) { c.fillStyle = `rgba(70,90,70,${0.12 + 0.3 * rn()})`; c.fillRect(0, y, W, 1); } }, 32, 64) }), bm = col('#efe6cf'), bs = col(band), geo = new THREE.BoxGeometry(w, t, d);
      for (let i = 0; i < bundles; i++) { const b = new THREE.Group(), layer = Math.floor(i / 2), sidex = i % 2; b.add(mesh(geo, [side, side, note, note, side, side], 0, t / 2, 0), rbox(0.034, t + 0.0012, d + 0.0012, 0.0004, bm, 0, t / 2, 0), rbox(0.008, t + 0.0018, d + 0.0018, 0.0004, bs, 0, t / 2, 0));
        const top = i === bundles - 1 && bundles > 2; b.position.set(top ? 0.01 : (rn() - 0.5) * 0.006, (top ? Math.ceil((bundles - 1) / 2) : layer) * (t + 0.0015), top ? 0 : (sidex - 0.5) * (d + 0.004) + (rn() - 0.5) * 0.004); b.rotation.y = (rn() - 0.5) * 0.12 + (top ? 0.5 : 0); g.add(b); parts['bundle' + (i + 1)] = b; }
      return hero(g, [0, (Math.ceil((bundles - 1) / 2) + 1) * (t + 0.0015), 0], parts);
    },
    // steel safe standing on y = 0, door toward +z: a hollow enamelled case chipped at its corners, a slab door on two hinges with a gilt line, a numbered combination dial, a three-spoke handle, a brass maker's plate, feet.
    //   prop.setOpen(k): 0 = shut .. 1 = swung open (hinged on the left); contents: true = a shelf with cash bundles and coins inside. parts.door / dial / handle turn about their own axes (dial.rotation.z, handle.rotation.z).
    safe({ w = 0.6, h = 0.8, d = 0.55, color = '#27382f', open = 0, contents = true, name = 'SECURITY' } = {}) {
      const paint = enamel(color), g = new THREE.Group(), th = 0.045, inner = col('#3c3a38');
      g.add(rbox(w, h, th, 0.012, paint, 0, h / 2 + 0.04, -d / 2 + th / 2), rbox(th, h, d, 0.012, paint, -w / 2 + th / 2, h / 2 + 0.04, 0), rbox(th, h, d, 0.012, paint, w / 2 - th / 2, h / 2 + 0.04, 0), rbox(w, th, d, 0.012, paint, 0, 0.04 + th / 2, 0), rbox(w, th, d, 0.012, paint, 0, h + 0.04 - th / 2, 0));
      g.add(mesh(new THREE.BoxGeometry(w - 2 * th, h - 2 * th, 0.004), inner, 0, h / 2 + 0.04, -d / 2 + th + 0.002), rbox(w - 2 * th, 0.012, d - th - 0.05, 0.002, M.steel, 0, 0.04 + h * 0.5, -0.02));
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(cyl(0.035, 0.03, 0.04, M.dark, 14, x * (w / 2 - 0.07), 0.02, z * (d / 2 - 0.07)));
      if (contents) { g.add(at(P.cash({ bundles: 5 }), -0.08, 0.04 + th, -0.05, 0, 0.2), at(P.coins({ stacks: [8, 5], loose: 2 }), 0.12, 0.04 + th, -0.02), at(P.cash({ bundles: 3, seed: 4 }), 0.05, 0.04 + h * 0.5 + 0.006, -0.06, 0, -0.15)); }
      const door = new THREE.Group(), dw = w - 0.03, dh = h - 0.03, dz = 0.05; door.position.set(-dw / 2, 0.04 + h / 2, d / 2);
      door.add(rbox(dw, dh, dz, 0.012, paint, dw / 2, 0, dz / 2), at(label_((c, W, H) => { c.lineWidth = W * 0.008; c.strokeRect(W * 0.06, W * 0.06, W * 0.88, H - W * 0.12); c.lineWidth = W * 0.003; c.strokeRect(W * 0.085, W * 0.085, W * 0.83, H - W * 0.17); }, dw, dh, '#c9a24a', 512), dw / 2, 0, dz + 0.0006));
      const plate = rbox(0.17, 0.045, 0.004, 0.0015, M.brass, dw / 2, dh * 0.33, dz + 0.002); door.add(plate, at(label_((c, W, H) => txt(c, name, W / 2, H / 2, H * 0.5, { color: '#fff', maxW: W * 0.88 }), 0.16, 0.04, '#4a3a22', 256), dw / 2, dh * 0.33, dz + 0.0045));
      const dial = new THREE.Group(); dial.position.set(dw / 2, dh * 0.1, dz); const dl = lathe([[0, 0], [0.05, 0], [0.052, 0.004], [0.052, 0.012], [0.046, 0.018], [0.02, 0.02], [0.02, 0.034], [0.016, 0.038], [0, 0.038]], M.steel, 36); dl.geometry.rotateX(Math.PI / 2); dial.add(dl);
      dial.add(at(face((c, W, H) => { c.fillStyle = '#1c1b20'; c.fillRect(0, 0, W, H); c.translate(W / 2, H / 2); for (let i = 0; i < 100; i++) { c.save(); c.rotate(i * 0.062832); c.fillStyle = '#efeadb'; c.fillRect(-W * (i % 10 ? 0.003 : 0.006), -H * 0.47, W * (i % 10 ? 0.006 : 0.012), H * (i % 10 ? 0.045 : 0.08)); if (i % 10 === 0) txt(c, String(i), 0, -H * 0.33, H * 0.085, { color: '#efeadb' }); c.restore(); } }, 0.09, 0.09, { px: 256, geo: new THREE.RingGeometry(0.0205, 0.0455, 36) }), 0, 0, 0.0186));
      const fixUv = dial.children[1].geometry.attributes.uv, fp = dial.children[1].geometry.attributes.position; for (let i = 0; i < fixUv.count; i++) fixUv.setXY(i, 0.5 + fp.getX(i) / 0.09, 0.5 + fp.getY(i) / 0.09);
      const handle = new THREE.Group(); handle.position.set(dw / 2, -dh * 0.14, dz); const hb = lathe([[0, 0], [0.03, 0], [0.032, 0.006], [0.024, 0.024], [0.014, 0.03], [0, 0.03]], M.steel, 24); hb.geometry.rotateX(Math.PI / 2); handle.add(hb);
      for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.5; handle.add(at(mesh(new THREE.CylinderGeometry(0.0075, 0.009, 0.1, 10), M.steel), Math.sin(a) * 0.06, Math.cos(a) * 0.06, 0.02, 0, 0, -a), mesh(new THREE.SphereGeometry(0.014, 14, 10), M.brass, Math.sin(a) * 0.115, Math.cos(a) * 0.115, 0.02)); }
      door.add(dial, handle); for (const y of [-0.3, 0.3]) g.add(cyl(0.016, 0.016, 0.11, M.steel, 14, -w / 2 + 0.004, 0.04 + h / 2 + y * h, d / 2 + 0.018)); g.add(door);
      hero(g, [0, 0, 0], { door, dial, handle, plate, case: g.children[0] });
      g.setOpen = (k) => { door.rotation.y = -1.95 * k; const c = Math.cos(door.rotation.y), s = Math.sin(door.rotation.y), lx = dw / 2, lz = dz + 0.03; g.grip = g.grips.main = g.grips.handle = [door.position.x + c * lx + s * lz, door.position.y - dh * 0.14, door.position.z - s * lx + c * lz]; g.grips.dial = [door.position.x + c * lx + s * lz, door.position.y + dh * 0.1, door.position.z - s * lx + c * lz]; return g; };
      return g.setOpen(open);
    },
    // pedestal desk standing on y = 0, the sitter's side toward -z (drawer fronts face +z, toward the camera... turn it for the other view): a thick top with a rounded edge and a tooled leather inset, two pedestals of three drawers
    //   with brass pulls, a plinth, a modesty panel. grips.top = the middle of the top (put things at y = h).
    desk({ w = 1.5, d = 0.75, h = 0.76, wood = ['#7a4e30', '#84563a', '#6f452b'], leather = '#2f5a44', drawers = 3 } = {}) {
      const g = new THREE.Group(), tt = 0.04, pw = 0.42, ph = h - tt - 0.07, f = { lit: wood }, pull = [];
      g.add(at(S.beam(w, tt, d, { ...f, chamfer: 0.012 }), 0, h - tt / 2, 0), rbox(w - 0.3, 0.003, d - 0.22, 0.001, col(leather), 0, h + 0.001, 0));
      g.add(at(label_((c, W, H) => { c.lineWidth = W * 0.004; c.strokeRect(W * 0.012, W * 0.012, W * 0.976, H - W * 0.024); }, w - 0.3, d - 0.22, '#c9a24a', 512), 0, h + 0.0028, 0, -Math.PI / 2));
      for (const s of [-1, 1]) { const x = s * (w / 2 - pw / 2 - 0.04); g.add(at(S.beam(pw, ph, d - 0.08, { ...f, chamfer: 0.005 }), x, 0.07 + ph / 2, 0), at(S.beam(pw - 0.03, 0.07, d - 0.12, { lit: ['#4a3020'] }), x, 0.035, 0));
        for (let i = 0; i < drawers; i++) { const dh = (ph - 0.03) / drawers, y = 0.07 + 0.015 + dh * (i + 0.5); g.add(at(S.beam(pw - 0.04, dh - 0.012, 0.02, { lit: [wood[1 % wood.length]], chamfer: 0.004, seed: i + 3 }), x, y, (d - 0.08) / 2 + 0.008));
          pull.push(new THREE.TorusGeometry(0.035, 0.0045, 8, 16, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(x, y, (d - 0.08) / 2 + 0.019), new THREE.SphereGeometry(0.008, 10, 8).translate(x - 0.035, y, (d - 0.08) / 2 + 0.021), new THREE.SphereGeometry(0.008, 10, 8).translate(x + 0.035, y, (d - 0.08) / 2 + 0.021)); } }
      g.add(mesh(mergeGeometries(pull.map((p) => { p.deleteAttribute('uv'); return p.toNonIndexed(); })), M.brass), at(S.beam(w - 2 * pw - 0.08, ph * 0.6, 0.02, f), 0, 0.07 + ph * 0.7, -(d - 0.08) / 2 + 0.03));
      return hero(g, [0, h, 0], { top: g.children[0], inset: g.children[1] }, { top: [0, h, 0] });
    },
  };
  return P;
}
