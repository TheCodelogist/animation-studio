// Real furniture, plants and props (photographed or modelled after real objects) for the photo look. Poly Haven, CC0.
// NEVER open kit/models/*.js: each is up to 1 MB of base64. Everything you need is here.
//
//   import sofa from 'kit/models/sofa.js';                       // import only what you show, always statically
//   const s = await createModel(sofa, { at: [0, 0, -2], turn: 180 });   scene.add(s);
//   The origin is the middle of the underside, so y = 0 stands on the floor; front = +Z for most (check one still). Real size in metres; `scale` changes it.
// NAMES  home: sofa armchair loungechair chair table coffeetable sidetable cubeshelf shelf(steel rack with drawers, 2.4 m) sideboard books(old set) novels(use bookRow) pillows ivyplant leafplant aloe desklamp ceilinglamp(hangs: at y = ceiling - 0.95)
//          frametall framewide(wall pictures, back at z = 0) standingframe(turn -75 to face the front) mantelclock teaset glasses vase bowl apple bananas notebook stove kettle basket alarmclock
//        outside: tree(24 m wide: scale 0.3-0.45) fartree(same, light: many copies) smalltree(4.5 m) shrub grass grasstall(sets, use part) boulder streetlamp coveredcar aircon fence(set) electricpoles(set) hydrant manhole roadbarrier trashcan apartments factory(facade sets)
//        work places: ladder toolcart toolchest handtruck storagecart pipes(set) airduct(set) electriccables(set) fluorescent(set) circuitboard utilitybox plasticcrate cardboardbox crate coffeecart croissant
//   part: 'name'   only one object out of a set (createModel(...).userData.parts lists the names)
//   tint: '#hex'   multiplies the colour (paler fabrics and wood only)
//   drop(thing, onto)   lowers a placed thing (from its own height) onto the first surface under it: shelf boards, tables, seats. Never guess heights.
//                       Give `at` a y just above the board you mean. Throws when nothing is below.
//   await bookRow(novels, { at: [x, y, z], width, seed })   a row of different upright books, the last one leaning (novels only). Then drop() it
//   place(target, model, [[x, y, z, turn, scale], ...])   many copies of one model, cheap
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { bytes } from './photo.js';

const loaded = new Map();
const load = (m) => { if (!loaded.has(m.id)) loaded.set(m.id, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes(m.glb), '')); return loaded.get(m.id); };

export async function createModel(model, { at = [0, 0, 0], turn = 0, scale = 1, part, tint } = {}) {
  const source = (await load(model)).scene, group = new THREE.Group(), inner = source.clone(true); group.name = model.id;
  let top = inner; while (top.children.length === 1 && !top.isMesh) top = top.children[0];
  const parts = (top.isMesh ? [top] : top.children).map((o) => o.name); group.userData.parts = parts;
  if (part) { if (!parts.includes(part)) throw new Error(`${model.id} has no part "${part}" (have: ${parts.join(', ')})`); for (const o of [...top.children]) if (o.name !== part) o.removeFromParent(); }
  inner.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3());
  inner.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  inner.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
    if (o.material.transparent && /glass/i.test(o.material.name)) { o.material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false }); o.castShadow = false; return; }
    if (o.material.transparent && o.material.map) Object.assign(o.material, { transparent: false, alphaTest: 0.35, depthWrite: true, side: THREE.DoubleSide });   // leaves: cut out, so they sort and throw shadows
    if (tint) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); }
    if (o.material.map) o.material.map.anisotropy = 8; });
  group.add(inner); group.position.set(...at); group.rotation.y = turn * Math.PI / 180; group.scale.setScalar(scale);
  group.userData.size = box.getSize(new THREE.Vector3()).toArray(); return group;
}

export function place(target, model, spots) {
  const at = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), list = [];
  model.updateMatrixWorld(true); const home = model.matrixWorld.clone().invert();
  model.traverse((o) => { if (o.isMesh) list.push([o, home.clone().multiply(o.matrixWorld)]); });
  for (const [o, local] of list) { const many = new THREE.InstancedMesh(o.geometry, o.material, spots.length); many.castShadow = many.receiveShadow = true;
    spots.forEach(([x, y, z, turn = 0, s = 1], i) => many.setMatrixAt(i, at.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn * Math.PI / 180), new THREE.Vector3(s, s, s)).multiply(local)));
    many.computeBoundingSphere(); target.add(many); }
}

export function drop(thing, onto) {
  onto.updateWorldMatrix(true, true); thing.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(thing), c = box.getCenter(new THREE.Vector3()), ray = new THREE.Raycaster(new THREE.Vector3(c.x, box.min.y + 0.005, c.z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(onto, true).find((h) => { for (let o = h.object; o; o = o.parent) if (o === thing) return false; return true; });
  if (!hit) throw new Error(`Nothing is under "${thing.name}"`);
  thing.position.y -= box.min.y - hit.point.y; return thing;
}

export async function bookRow(model, { at = [0, 0, 0], width = 0.4, seed = 1 } = {}) {
  const source = (await load(model)).scene, row = new THREE.Group(); row.name = 'bookRow'; row.position.set(...at);
  source.updateMatrixWorld(true); let top = source; while (top.children.length === 1) top = top.children[0];
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rand();
  const pool = top.children.filter((o) => /hardcover|softcover/.test(o.name)).map((o) => [rand(), o]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  let x = -width / 2, last;
  for (const o of pool) { const book = o.clone(true), holder = new THREE.Group(); holder.add(book); holder.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(holder), s = b.getSize(new THREE.Vector3()); if (s.x > 0.08 || s.y < 0.12 || x + s.x > width / 2) continue;
    book.position.sub(new THREE.Vector3(b.min.x, b.min.y, b.max.z)); holder.position.set(x, 0, 0.1 - rand() * 0.018); x += s.x + 0.0008; last = holder;
    holder.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); row.add(holder); }
  if (last && x + 0.05 < width / 2) { last.position.x += 0.035; last.rotation.z = 0.17; }
  return row;
}
