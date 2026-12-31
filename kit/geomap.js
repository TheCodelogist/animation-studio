// A real world map for flat (painted-world) scenes, from Natural Earth's public-domain country shapes (npm world-atlas,
// served at /files/geo/). Mercator, on the z = 0 plane, y up; 1 degree of longitude = `scale` world units.
//
//   const proj = mapProjection({ scale: 0.1, center: 0 })   - no data needed: use it for the camera path, which is made before build()
//     proj.xy(lon, lat) -> [x, y]   proj.view([[lonW, latS], [lonE, latN]], { fov, aspect, pad }) -> { pos, look, fov } (see map.view)
//   const map = await createWorldMap({ scale: 0.1, center: 0, paper: null, land: null, ink: '#1b1b1b', coast: 2, border: 1.2,
//                                      borderDash: [0.8, 0.6], fill: '#E0B93B' })
//     center   central meridian: 150 puts the Pacific (Russia + Alaska) in one piece; 0 = Europe / Africa in the middle
//     paper    a colour = a sea plane under everything (null: none, draw your own paper)   land: a colour = every country filled
//     coast / border: line widths in screen pixels; borderDash [dash, gap] in degrees of longitude (they zoom with the map), null = solid
//   map.group                                the THREE.Group to add (put it in a set)
//   map.xy(lon, lat) -> [x, y]               world position of a place; map.at(lon, lat, z = 0) -> THREE.Vector3
//   map.country('Russia' | 'United States of America' | ISO numeric id) -> { name, mesh, center: [x, y], box: [[x0, y0], [x1, y1]],
//                                            setFill(amount 0..1, color?), part([[lonW, latS], [lonE, latN]]) -> the same for only the
//                                            pieces inside that box (Alaska is part of the USA: .part([[-180, 50], [-129, 72]])) }
//                                            - fill meshes start hidden (amount 0)
//   map.names                                every country name in the data
//   map.view([[lonW, latS], [lonE, latN]], { fov = 30, aspect = 9 / 16, pad = 0.12, z0 = 0 }) -> { pos, look }
//                                            a camera key that fits that box (for cameraPath().key(frame, map.view(...)))
//   map.route([[lon, lat], ...], { color, width = 3, dash = [0.5, 0.9] (degrees), bend = 0.18, great = false, lift = 0 })
//                                            -> { line, setProgress(0..1), tip() -> [x, y] }: a route through the points that grows from
//                                            start to end (dotted by default). Each leg is a gentle arc on the flat map (bend: its bulge as a
//                                            share of its length, + = to the left / north for an east-bound leg); great: true follows the
//                                            great circle instead (true flight paths; they bow towards the pole on Mercator)
//   map.label(text, lon, lat, { size = 1, color, font, italic, spacing = 0.18, align = 'center' }) -> mesh  (size: world units tall)
// Everything is unlit, depthTest off; draw order = creation order through renderOrder (fills < land < coast < borders < routes < labels).
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const R = Math.PI / 180;
let cache = null;
async function topology() {
  // a JSON module, not fetch(): the sandboxed scene's fetches carry no Referer, which /files needs (proxy.ts); module loads do
  if (!cache) cache = import(new URL('../geo/countries-50m.json', import.meta.url).href, { with: { type: 'json' } }).then((m) => m.default, () => { throw new Error('world map data missing (npm i world-atlas)'); });
  return cache;
}
// TopoJSON: delta-encoded, quantized arcs -> [[lon, lat], ...]
function decodeArcs(t) {
  const [sx, sy] = t.transform.scale, [tx, ty] = t.transform.translate;
  return t.arcs.map((a) => { let x = 0, y = 0; return unwrap(a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; })); });
}
// a line that crosses the 180th meridian jumps from +180 to -180: keep every point within 180 degrees of the one before
function unwrap(pts) { let prev = null; return pts.map(([lo, la]) => { let L = lo; if (prev != null) { while (L - prev > 180) L -= 360; while (prev - L > 180) L += 360; } prev = L; return [L, la]; }); }

export function mapProjection({ scale = 0.1, center = 0 } = {}) {
  const wrap = (lon, ref = lon) => { let s = 0; while (ref + s < center - 180) s += 360; while (ref + s > center + 180) s -= 360; return lon + s; };   // shift by the ring's / arc's reference
  const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * R / 2)) / R;
  const xy = (lon, lat) => [(wrap(lon) - center) * scale, mercY(lat) * scale];
  const xyRef = (lon, lat, ref) => [(wrap(lon, ref) - center) * scale, mercY(lat) * scale];
  // a box given west -> east may cross the seam (e.g. [[20, 35], [-125, 75]] with center 150): its east edge follows on from the west one
  const view = ([[w, s], [e, n]], { fov = 30, aspect = 9 / 16, pad = 0.12, z0 = 0 } = {}) => {
    const W = wrap(w); let E = wrap(e, W); while (E < W) E += 360;
    const ax0 = (W - center) * scale, ax1 = (E - center) * scale, ay0 = mercY(s) * scale, ay1 = mercY(n) * scale, cx = (ax0 + ax1) / 2, cy = (ay0 + ay1) / 2;
    const hw = Math.abs(ax1 - ax0) / 2 * (1 + pad), hh = Math.abs(ay1 - ay0) / 2 * (1 + pad), tan = Math.tan(fov * R / 2);
    const d = Math.max(hh / tan, hw / (tan * aspect));
    return { pos: [cx, cy, z0 + d], look: [cx, cy, z0], fov };
  };
  return { scale, center, wrap, mercY, xy, xyRef, view };
}

export async function createWorldMap(o = {}) {
  const { scale = 0.1, center = 0, paper = null, land = null, ink = '#1b1b1b', coast = 2, border = 1.2, borderDash = [0.8, 0.6], fill = '#E0B93B' } = o;
  const t = await topology(), arcs = decodeArcs(t), geoms = t.objects.countries.geometries;
  const { wrap, mercY, xy, xyRef, view } = mapProjection({ scale, center });
  const meanLon = (pts) => pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const group = new THREE.Group(); group.name = 'world-map';
  let order = 0;
  const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const lineMat = (color, width, dash) => new LineMaterial({ color, linewidth: width, transparent: true, depthTest: false, depthWrite: false, dashed: !!dash, dashSize: dash?.[0] ?? 1, gapSize: dash?.[1] ?? 1, worldUnits: false });

  if (paper) { const p = new THREE.Mesh(new THREE.PlaneGeometry(400 * scale, 400 * scale), flat(paper)); p.renderOrder = order++; group.add(p); }

  // ---- country polygons (rings of arcs), their fills and boxes
  const ringOf = (idx) => { const out = []; idx.forEach((i, k) => { const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse(); out.push(...(k ? a.slice(1) : a)); }); return unwrap(out); };
  const use = new Map();   // arc -> how many countries use it: 1 = coastline, 2 = shared border
  const countries = [];
  for (const g of geoms) {
    const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
    const shapes = [], where = [];   // where: each piece's mean [lon, lat]
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, ax = 0, ay = 0, aw = 0;
    for (const poly of polys) {
      for (const ring of poly) for (const i of ring) { const k = i >= 0 ? i : ~i; use.set(k, (use.get(k) ?? 0) + 1); }
      const rings = poly.map(ringOf), ref = meanLon(rings[0]);
      const pts = rings.map((r) => r.map(([lo, la]) => new THREE.Vector2(...xyRef(lo, la, ref))));
      const shape = new THREE.Shape(pts[0]); pts.slice(1).forEach((h) => shape.holes.push(new THREE.Path(h)));
      shapes.push(shape); where.push([meanLon(rings[0]), rings[0].reduce((s, p) => s + p[1], 0) / rings[0].length]);
      const area = Math.abs(THREE.ShapeUtils.area(pts[0]));
      for (const v of pts[0]) { x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); }
      const c = pts[0].reduce((s, v) => s.add(v), new THREE.Vector2()).divideScalar(pts[0].length);
      ax += c.x * area; ay += c.y * area; aw += area;   // the biggest pieces decide the centre (Russia: not in the Pacific)
    }
    if (!shapes.length) continue;
    countries.push({ name: g.properties?.name ?? String(g.id), id: g.id, shapes, where, box: [[x0, y0], [x1, y1]], center: [ax / aw, ay / aw] });
  }
  const fills = new THREE.Group(); group.add(fills);
  const byKey = new Map();
  const fillApi = (name, shapes, center, box) => {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 2), flat(fill, 0)); mesh.visible = false; mesh.renderOrder = fills.children[0]?.renderOrder ?? order; fills.add(mesh);
    return { name, mesh, center, box, setFill(amount, color) { mesh.visible = amount > 0.001; mesh.material.opacity = Math.max(0, Math.min(1, amount)); if (color) mesh.material.color.set(color); } };
  };
  for (const c of countries) {
    const api = fillApi(c.name, c.shapes, c.center, c.box);
    api.part = ([[w, s], [e, n]]) => {
      const pick = c.shapes.filter((_, i) => { const [lo, la] = c.where[i]; return lo >= w && lo <= e && la >= s && la <= n; });
      if (!pick.length) throw new Error(`no piece of ${c.name} inside that box`);
      const pts = pick.flatMap((sh) => sh.getPoints()), b = new THREE.Box2().setFromPoints(pts), mid = b.getCenter(new THREE.Vector2());
      return fillApi(`${c.name} (part)`, pick, [mid.x, mid.y], [[b.min.x, b.min.y], [b.max.x, b.max.y]]);
    };
    byKey.set(c.name.toLowerCase(), api); if (c.id != null) byKey.set(String(+c.id), api);
  }
  order++;
  if (land) {
    const m = new THREE.Mesh(mergeGeometries(countries.map((c) => new THREE.ShapeGeometry(c.shapes, 2))), flat(land)); m.renderOrder = order++;
    group.add(m); fills.renderOrder = order; fills.children.forEach((f) => (f.renderOrder = order)); order++;   // highlights sit on the land
  }

  // ---- coastlines (arcs used once) and borders (shared arcs) as pixel-wide lines
  const segs = (list) => { const out = []; for (const a of list) { const ref = meanLon(a); for (let i = 1; i < a.length; i++) out.push(...xyRef(...a[i - 1], ref), 0, ...xyRef(...a[i], ref), 0); } return out; };
  const lines = (list, color, width, dash) => {
    const g = new LineSegmentsGeometry().setPositions(segs(list)), l = new LineSegments2(g, lineMat(color, width, dash && dash.map((d) => d * scale)));
    if (dash) l.computeLineDistances();
    l.renderOrder = order++; group.add(l); return l;
  };
  const coastArcs = [], borderArcs = [];
  use.forEach((n, k) => (n > 1 ? borderArcs : coastArcs).push(arcs[k]));
  const coastLine = coast ? lines(coastArcs, ink, coast) : null;
  const borderLine = border ? lines(borderArcs, ink, border, borderDash) : null;

  const slerp = (a, b, u) => {   // great circle between two [lon, lat]
    const v = ([lo, la]) => new THREE.Vector3(Math.cos(la * R) * Math.cos(lo * R), Math.cos(la * R) * Math.sin(lo * R), Math.sin(la * R));
    const p = v(a), q = v(b), om = Math.acos(Math.max(-1, Math.min(1, p.dot(q))));
    const r = om < 1e-6 ? p : p.multiplyScalar(Math.sin((1 - u) * om) / Math.sin(om)).add(q.multiplyScalar(Math.sin(u * om) / Math.sin(om)));
    return [Math.atan2(r.y, r.x) / R, Math.asin(r.z) / R];
  };
  const route = (stops, { color = ink, width = 3, dash = [0.5, 0.9], bend = 0.18, great = false, lift = 0 } = {}) => {
    const S = stops.map(([lo, la]) => xy(lo, la)), P = [];   // each stop where the map shows it (not the short way round the back)
    for (let i = 1; i < stops.length; i++) for (let k = 0; k <= 48; k++) {
      if (i > 1 && !k) continue;
      const u = k / 48;
      if (great) { const [lo, la] = slerp(stops[i - 1], stops[i], u); P.push([lo, la]); continue; }
      const [ax, ay] = S[i - 1], [bx, by] = S[i], dx = bx - ax, dy = by - ay, b = 4 * bend * u * (1 - u);
      P.push([ax + dx * u - dy * b, ay + dy * u + dx * b]);
    }
    if (great) { const U = unwrap(P.map(([lo, la]) => [wrap(lo), la])); P.splice(0, P.length, ...U.map(([L, la]) => [(L - center) * scale, mercY(la) * scale])); }
    const flatPts = []; for (let i = 1; i < P.length; i++) flatPts.push(...P[i - 1], lift, ...P[i], lift);
    const line = new LineSegments2(new LineSegmentsGeometry().setPositions(flatPts), lineMat(color, width, dash && dash.map((d) => d * scale)));
    if (dash) line.computeLineDistances();
    line.renderOrder = order++; group.add(line);
    const n = P.length - 1;
    const api = { line, setProgress(u) { const k = Math.round(Math.max(0, Math.min(1, u)) * n); line.geometry.instanceCount = k; line.visible = k > 0; api.at = P[Math.max(0, k)]; }, tip: () => api.at, at: P[0] };
    api.setProgress(0); return api;
  };
  const label = (text, lon, lat, { size = 1, color = ink, font = 'Georgia, "Times New Roman", serif', italic = false, weight = 400, spacing = 0.18, align = 'center' } = {}) => {
    const px = 96, cv = document.createElement('canvas'), g = cv.getContext('2d'), f = `${italic ? 'italic ' : ''}${weight} ${px}px ${font}`;
    g.font = f; const chars = [...text], gap = px * spacing, w = Math.ceil(chars.reduce((s, ch) => s + g.measureText(ch).width + gap, 0) - gap) + 16;
    cv.width = w; cv.height = Math.ceil(px * 1.35); g.font = f; g.fillStyle = color; g.textBaseline = 'middle';
    let x = 8; for (const ch of chars) { g.fillText(ch, x, cv.height / 2); x += g.measureText(ch).width + gap; }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const h = size, m = new THREE.Mesh(new THREE.PlaneGeometry((h * cv.width) / cv.height, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    const [x0, y0] = xy(lon, lat); m.position.set(x0 + (align === 'left' ? (h * cv.width) / cv.height / 2 : align === 'right' ? -(h * cv.width) / cv.height / 2 : 0), y0, 0);
    m.renderOrder = 1000 + order++; group.add(m); return m;
  };
  return {
    group, xy, at: (lon, lat, z = 0) => new THREE.Vector3(...xy(lon, lat), z), view, route, label, coastLine, borderLine,
    names: countries.map((c) => c.name).sort(),
    country(k) { const c = byKey.get(String(k).toLowerCase()) ?? byKey.get(String(+k)); if (!c) throw new Error(`no country "${k}" in the map data (see map.names)`); return c; },
  };
}
