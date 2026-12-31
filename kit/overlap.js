// Finds objects that pass through each other in the current pose. Resting on, leaning on or pressing slightly into something is fine:
// a pair counts only when no nudge of a few percent of the smaller object, in any of six directions, takes the surfaces apart.
//   const overlaps = findOverlaps(THREE, scene)   // [{ a: 'cat', b: 'laptop', at: [x, y, z] }], at = the middle of the clash in world units
// An object is a named group or mesh below a set. Unnamed things are scenery: checked against named objects, not against each other.
// Things that are meant to pass through others (glass, light, water, dust) are transparent or carry userData.noSolid = true.
const CELL_LIMIT = 24, TRIANGLES = 60000;

function visible(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }

// Outermost named node under the set that owns the mesh. Parts of one named object may overlap freely.
function owner(mesh, scene, sets) {
  let found = null;
  for (let o = mesh; o && o !== scene; o = o.parent) if (o.name && !sets.has(o)) found = o;
  return found;
}

function worldTriangles(THREE, mesh) {
  const g = mesh.geometry, pos = g.attributes.position, index = g.index, n = pos.count, v = new THREE.Vector3(), points = new Float32Array(n * 3);
  mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); v.toArray(points, i * 3); }
  const from = g.drawRange.start, to = Math.min(index ? index.count : n, from + g.drawRange.count), out = new Float32Array(Math.max(0, Math.floor((to - from) / 3)) * 9);
  for (let i = 0; i < out.length / 3; i++) { const k = (index ? index.getX(from + i) : from + i) * 3; out[i * 3] = points[k]; out[i * 3 + 1] = points[k + 1]; out[i * 3 + 2] = points[k + 2]; }
  return out;
}

// Segment p->q through triangle t (offset i): Moller-Trumbore.
function crosses(px, py, pz, qx, qy, qz, t, i) {
  const ax = t[i], ay = t[i + 1], az = t[i + 2], e1x = t[i + 3] - ax, e1y = t[i + 4] - ay, e1z = t[i + 5] - az, e2x = t[i + 6] - ax, e2y = t[i + 7] - ay, e2z = t[i + 8] - az;
  const dx = qx - px, dy = qy - py, dz = qz - pz, hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz;
  if (Math.abs(det) < 1e-18) return false;
  const f = 1 / det, sx = px - ax, sy = py - ay, sz = pz - az, u = f * (sx * hx + sy * hy + sz * hz);
  if (u < 0 || u > 1) return false;
  const rx = sy * e1z - sz * e1y, ry = sz * e1x - sx * e1z, rz = sx * e1y - sy * e1x, w = f * (dx * rx + dy * ry + dz * rz);
  if (w < 0 || u + w > 1) return false;
  const k = f * (e2x * rx + e2y * ry + e2z * rz);
  return k >= 0 && k <= 1;
}

function near(tri, box) {   // the triangles whose own box touches `box`
  const out = [];
  for (let i = 0; i < tri.length; i += 9) {
    let hit = true;
    for (let k = 0; k < 3 && hit; k++) {
      const a = tri[i + k], b = tri[i + 3 + k], c = tri[i + 6 + k];
      hit = Math.min(a, b, c) <= box.max[k] && Math.max(a, b, c) >= box.min[k];
    }
    if (hit) for (let k = 0; k < 9; k++) out.push(tri[i + k]);
  }
  return Float32Array.from(out);
}

function grid(tri, box) {
  const n = Math.max(1, Math.min(CELL_LIMIT, Math.ceil(Math.cbrt(tri.length / 9)))), size = [0, 1, 2].map(k => (box.max[k] - box.min[k]) / n || 1), cells = new Map();
  const span = (i, k, t, shift) => {
    const lo = Math.min(t[i + k], t[i + 3 + k], t[i + 6 + k]) + shift, hi = Math.max(t[i + k], t[i + 3 + k], t[i + 6 + k]) + shift;
    return [Math.max(0, Math.floor((lo - box.min[k]) / size[k])), Math.min(n - 1, Math.floor((hi - box.min[k]) / size[k]))];
  };
  const each = (t, i, shift, fn) => {
    const [x0, x1] = span(i, 0, t, shift[0]), [y0, y1] = span(i, 1, t, shift[1]), [z0, z1] = span(i, 2, t, shift[2]);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) if (fn(x + n * (y + n * z))) return true;
    return false;
  };
  for (let i = 0; i < tri.length; i += 9) each(tri, i, [0, 0, 0], c => { cells.has(c) ? cells.get(c).push(i) : cells.set(c, [i]); });
  return { cells, each };
}

function touching(a, b, g, shift) {
  const m = new Float32Array(9);
  for (let i = 0; i < a.length; i += 9) {
    for (let k = 0; k < 9; k++) m[k] = a[i + k] + shift[k % 3];
    if (g.each(a, i, shift, c => (g.cells.get(c) ?? []).some(j => {
      for (let e = 0; e < 9; e += 3) {
        const q = (e + 3) % 9;
        if (crosses(m[e], m[e + 1], m[e + 2], m[q], m[q + 1], m[q + 2], b, j) || crosses(b[j + e], b[j + e + 1], b[j + e + 2], b[j + q], b[j + q + 1], b[j + q + 2], m, 0)) return true;
      }
      return false;
    }))) return true;
  }
  return false;
}

export function findOverlaps(THREE, scene, { tolerance = 0.03, limit = 20 } = {}) {
  scene.updateMatrixWorld(true);
  const sets = new Set(scene.children.filter(o => o.isGroup && (/Set$/.test(o.name) || o.children.length > 12))), units = new Map(), scenery = [];
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.position || !visible(o)) return;   // shortcut: instanced rows are skipped, expand them when a scene builds its hero from instances
    for (let q = o; q; q = q.parent) if (q.userData.noSolid) return;
    const m = [o.material].flat()[0];
    if (!m || m.transparent || m.depthWrite === false || !m.visible) return;
    const box = new THREE.Box3().setFromObject(o, true);
    if (box.isEmpty()) return;
    const part = { mesh: o, min: box.min.toArray(), max: box.max.toArray() }, own = owner(o, scene, sets);
    if (own) units.has(own) ? units.get(own).push(part) : units.set(own, [part]); else scenery.push(part);
  });
  const triangles = new Map(), of = p => { if (!triangles.has(p)) triangles.set(p, worldTriangles(THREE, p.mesh)); return triangles.get(p); };
  const extent = parts => Math.max(...[0, 1, 2].map(k => Math.max(...parts.map(p => p.max[k])) - Math.min(...parts.map(p => p.min[k]))));
  const list = [...units].map(([o, parts]) => ({ name: o.name, parts, size: extent(parts) })), found = [];
  const through = (A, B, slack) => { for (const p of A) for (const q of B) { const at = clash(p, q, slack); if (at) return at; } return null; };
  const clash = (p, q, slack) => {
    const box = { min: [0, 1, 2].map(k => Math.max(p.min[k], q.min[k])), max: [0, 1, 2].map(k => Math.min(p.max[k], q.max[k])) };
    if (box.max.some((v, k) => v < box.min[k])) return null;
    const wide = { min: box.min.map(v => v - slack), max: box.max.map(v => v + slack) }, a = near(of(p), wide), b = near(of(q), wide);
    if (!a.length || !b.length || a.length + b.length > TRIANGLES * 9) return null;
    const g = grid(b, wide), s = slack;
    return [[0, 0, 0], [0, s, 0], [0, -s, 0], [s, 0, 0], [-s, 0, 0], [0, 0, s], [0, 0, -s]].every(shift => touching(a, b, g, shift)) ? box.min.map((v, k) => +((v + box.max[k]) / 2).toFixed(2)) : null;
  };
  for (const [i, a] of list.entries()) {
    for (const b of list.slice(i + 1)) { const at = through(a.parts, b.parts, Math.min(a.size, b.size) * tolerance); if (at) found.push({ a: a.name, b: b.name, at }); }
    const at = through(a.parts, scenery, a.size * tolerance); if (at) found.push({ a: a.name, b: 'scenery', at });
    if (found.length >= limit) break;
  }
  return found.slice(0, limit);
}
