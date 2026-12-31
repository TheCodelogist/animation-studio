// Real 3D people (rigged, with fingers and faces) for the photo look (kit/photo.js). Adults from Microsoft Rocketbox (MIT, kit/people/LICENSE.md).
// NEVER open kit/people/*.js: each is several MB of base64. Everything you need is here.
//
//   import maya from 'kit/people/maya.js';                 // import only the people you show, always statically
//   const p = await createPerson({ scene, photo, who: maya, name: 'maya', at: [0, 0, 0], face: 0 });   // metres, feet on y = 0; face in degrees: 0 = +Z, 90 = +X
//   Put p in the array build() returns, AFTER the modules that move props (hands follow props) and BEFORE photo.  In a set: scene: ctx.sets.cafe.
//
// CAST  women: maya (pink checked jacket, short black hair), zoe (brown dress, dark skin, hair up), lena (green top, blonde bun), amira (white hijab, olive dress),
//              claire (maroon blazer, glasses, blonde), chef (white chef jacket and hat)
//       men:   leo (red shirt, brown hair), adam (light blue shirt, short dark hair), marcus (denim jacket, dark skin), theo (black jacket, afro, dark skin),
//              george (grey blazer, older, grey hair), david (black suit, purple tie, dark skin)
//
// All times are FRAMES (30 fps); everything is a pure function of the frame. Calls can be made in any order.
//   p.play(clip, { from = 0, offset = 0, fade = 12, speed = 1 })   body motion until the next play(). offset: seconds into the clip
//        idle  idle_breathe  idle_look_around  yawn  talk (hand gestures; good stretches at offset 4-10, 12)  listen  wave
//        phone_talk  phone_text  drink (right hand only; needs a cup, prefer hold())  newspaper  knock_door  work_table (standing, both hands busy at a table)
//        sit_chair_idle  sit_table_idle (seated: hips stay over `at`, seat top at y = 0.47, feet in front)
//   p.walk({ from, to, at: [x, z] })     walks in a straight line, feet matched to the distance (natural: 1.2-1.4 m per 30 frames); the person stays there
//   p.turn({ from, to, face })           turns on the spot (degrees)
//   p.say(WORDS.slice(a, b))             lip sync from the word timings. Only for a person who is really speaking the narration on camera
//   p.look(target, { from, fade = 10 })  eyes and head follow: 'camera', [x, y, z], an Object3D, another person, or null (the clip decides)
//   p.mood('happy' | 'laugh' | 'worried' | 'surprised' | 'neutral', { from, amount = 1 })
//   p.hold({ hand: 'right' | 'left', on: prop, grip: 'cup' | 'type' | 'phone' | 'point' | 'palm' | 'flat' | 'pen' | 'pinch' | 'show' | 'open' | 'side', from, contact, release, to, offset: [0, 0, 0], when })
//        The hand leaves the clip at `from`, touches at `contact`, stays on the prop until `release`, is back in the clip at `to`
//        (release / to optional = to the end). While it holds, MOVE THE PROP (its module) and the arm and fingers follow. Give 12-20 frames per reach.
//        cup and point: fingers: [x, y, z] sets where they point; every grip: elbow: [x, y, z] where it hangs (x away from the body, y up, z forward)
//        on: an Object3D or [x, y, z]; the hand goes to its origin + offset (offset in the prop's own axes).
//        cup   wraps a vertical handle or cup of radius 2.5-4.5 cm: origin = the middle of the part being held (radius: 0.02 closes the fist round a thinner handle)
//        point index fingertip on the spot (buttons, screens, pointing at a thing: put `on` a few cm in front of it)
//        type  a hand on a keyboard: `on` = the key under the index finger, wrist level behind it, all fingers over the keys. Both hands type; never use point for that
//              keys: (frame) => [{ finger: 0 thumb ... 4 little, at: [x, y, z] = where its tip goes, w: 0..1 = how far on its way }] real typing: the hand stays, each finger goes to its own key
//        phone a phone (or a small book, a card) lying in the hand, the way people read one: `on` = the phone, its own +y the screen, its -z the top; fingers behind it, thumb on the near edge.
//              offset [0, 0, 0.02] = lower on the phone. Turn the screen to the face of the holder. The hand cannot take it from a table like this: cut to it already in the hand
//        palm  open palm pushed flat against something in front (a door, a wall)        flat  palm down on top of something (a table, a lid)
//        pen   writes with a pen, pencil or brush: `on` stands along its own +y with the TIP at its origin, offset: [0, 0.035, 0] = where the fingers sit. Lean it back over the writer's shoulder, 45-60 degrees
//        pinch thumb and finger hold the EDGE of a thin thing (card, sheet, key, lid): offset = a point on the edge; the thing's own +y is its face (into: [x, y, z] = from that edge to its middle; thumb: 1 on that face, -1 behind it: set it for a thing that turns over)
//        show  a card, a sheet or a sign held up to somebody by its side edge, one hand or both: fingers on its face, thumb behind it. on / offset / into as for pinch; its +y is the face they see
//        open  a talking hand, palm up, nothing in it: `on` = where the hand is (elbow height, 0.3 m in front). Never raise an empty 'flat' hand: it hangs like a puppet's
//        Anything a person carries or uses is held with cup, pen or pinch. 'point' only touches: a prop on a fingertip looks like it floats.
//        when: () => bool   this hold counts only then (one shot of several: the hand is already there at the cut)
//        A hand that lets go returns to the clip, through whatever is in between: give it a place to rest with a first hold (from: -2, contact: -1) that never releases
//        The shoulder is at about y = 1.4, x = +-0.17; the arm reaches 0.5 m, and the body leans in for up to 0.15 m more (lean: 0.75 = bent over a desk, 0.3 m). Too far throws an error that says by how much: move the prop or the person.
//        The person's RIGHT hand is on the LEFT of the picture when they face the camera (-x at face 0).
//   p.head, p.hand('right')              Object3Ds (camera targets, event targets)
// Good staging: chest-up or waist-up shots 1.3-2.5 m away, hands visible; never closer than 0.9 m to a face. A counter or table hides the legs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { bytes } from './photo.js';

const V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0), LOCAL_Z = V(0, 0, 1);
const clamp = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = clamp((x - a) / Math.max(1e-6, b - a)); return x * x * (3 - 2 * x); };
const parse = (b64) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes(b64), '');
const clipFiles = { female: () => import('./people/clips-female.js'), male: () => import('./people/clips-male.js') }, clipSets = {};
const clipsFor = (sex) => clipSets[sex] ??= clipFiles[sex]().then((m) => parse(m.default.glb));
const STRIDE = 1.46, MAX_LEAN = 0.4, FACE = /Jaw|Eye|[Ll]ip|Mouth|Cheek|Brow|brow|Nose|Tongue|Caninus|Masseter/;
const VISEME = { a: '10_aa', e: '11_E', i: '12_I', y: '12_I', o: '13_O', u: '14_U', w: '14_U', m: '01_PP', b: '01_PP', p: '01_PP', f: '02_FF', v: '02_FF', t: '04_DD', d: '04_DD',
  n: '08_nn', l: '08_nn', s: '07_SS', z: '07_SS', c: '05_KK', k: '05_KK', g: '05_KK', h: '05_KK', j: '06_CH', q: '05_KK', x: '05_KK', r: '09_RR' };
const MOODS = {
  neutral: {},
  // a real smile is mouth corners, dimples, cheeks and narrowed eyes together, with the lips closed; the mouth alone, pushed further, turns into a clown's grin
  happy: { 'AK_44_MouthSmileLeft': 1, 'AK_45_MouthSmileRight': 1, 'AK_28_MouthDimpleLeft': 1, 'AK_29_MouthDimpleRight': 1, 'AK_07_CheekSquintLeft': 1, 'AK_08_CheekSquintRight': 1, 'AK_19_EyeSquintLeft': 0.7, 'AK_20_EyeSquintRight': 0.7 },
  laugh: { 'AK_44_MouthSmileLeft': 1.7, 'AK_45_MouthSmileRight': 1.7, 'AK_28_MouthDimpleLeft': 1.4, 'AK_29_MouthDimpleRight': 1.4, 'AK_07_CheekSquintLeft': 1.4, 'AK_08_CheekSquintRight': 1.4, 'AK_19_EyeSquintLeft': 0.6, 'AK_20_EyeSquintRight': 0.6, 'AK_03_BrowInnerUp': 0.25, 'AK_04_BrowOuterUpLeft': 0.35, 'AK_05_BrowOuterUpRight': 0.35 },
  worried: { 'AK_03_BrowInnerUp': 0.8, 'AK_30_MouthFrownLeft': 0.45, 'AK_31_MouthFrownRight': 0.45, 'AK_36_MouthPressLeft': 0.3, 'AK_37_MouthPressRight': 0.3 },
  surprised: { 'AK_03_BrowInnerUp': 0.7, 'AK_04_BrowOuterUpLeft': 0.8, 'AK_05_BrowOuterUpRight': 0.8, 'AK_21_EyeWideLeft': 0.7, 'AK_22_EyeWideRight': 0.7, 'AK_25_JawOpen': 0.22 },
};
// extra bend per finger joint (radians, index to little finger) on top of a flat hand
const GRIPS = { point: [0.05, 1.35, 1.4, 1.4], palm: [0.08, 0.08, 0.1, 0.12], flat: [0.12, 0.12, 0.14, 0.16], side: [0.1, 0.1, 0.12, 0.14], open: [0.22, 0.3, 0.38, 0.46], pen: [0, 0.95, 1.1, 1.2], pinch: [0, 0.6, 0.8, 0.95], show: [0.7, 0.7, 0.7, 0.7],
  type: [[0.42, 0.6, 0.3], [0.45, 0.66, 0.33], [0.45, 0.66, 0.33], [0.42, 0.55, 0.3]], phone: [[0.1, 0.4, 1], [0.12, 0.85, 0.55], [0.15, 0.9, 0.55], [0, 0.75, 0.5]] };   // or per joint

export async function createPerson({ scene, photo, who, name = who.id, at = [0, 0, 0], face = 0 }) {
  const [gltf, motion] = await Promise.all([parse(who.glb), clipsFor(who.sex)]);
  const object = new THREE.Group(), rig = gltf.scene; object.name = name; object.add(rig); scene.add(object);
  const morphs = [];
  rig.traverse((o) => { if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.raycast = () => {}; o.userData.noSolid = true;   // skinned ray tests are far too slow for the app's checks
    if (o.isSkinnedMesh) { o.boundingBox = new THREE.Box3(V(-0.35, 0, -0.25), V(0.35, 1.8, 0.35)); o.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.2); }
    if (o.morphTargetDictionary) morphs.push(o);
    if (o.material.transparent) { o.material.alphaTest = 0.02; o.renderOrder = 1; } });
  const bones = {}; rig.traverse((o) => { bones[o.name.replaceAll('_', ' ').replace('Bip01 ', '')] ??= o; });
  object.updateMatrixWorld(true);
  const wp = (o) => o.getWorldPosition(V()), wq = (o) => o.getWorldQuaternion(Q()), wScale = (o) => o.getWorldScale(V());
  const head = bones.Head, eyes = [bones.LEye, bones.REye], bindInv = new Map([head, ...eyes].map((b) => [b, wq(object.parent).invert().multiply(wq(b)).invert()]));   // without the turn of the room the person stands in
  photo?.focusOn(head);

  const S = who.sex === 'male' ? 0.8952 : 0.9233, scale = wp(bones.Pelvis).y / S;            // the clips' own rig -> this body
  const mixer = new THREE.AnimationMixer(rig), library = new Map(motion.animations.map((c) => [c.name, c]));
  const prepared = new Map();
  const clipOf = (id) => { if (prepared.has(id)) return prepared.get(id);
    const src = library.get(id); if (!src) throw new Error(`no motion clip "${id}" (have: ${[...library.keys()].join(', ')})`);
    const c = src.clone(); c.tracks = c.tracks.filter((k) => !FACE.test(k.name));
    for (const k of c.tracks) if (/Pelvis\.position$/.test(k.name)) { const n = k.times.length, end = k.values[3 * n - 1], start = k.values[2];
      k.values = Float32Array.from(k.values, (v, i) => (i % 3 === 2 && /^(walk|stroll)$/.test(id) ? v - (end - start) * k.times[i / 3 | 0] / c.duration : v) * scale); }   // walk in place: the group does the travelling
    prepared.set(id, c); return c; };
  // fingers of the drinking hand = the cup grip; the left hand is its mirror image
  const sides = {};
  const legs = [bones['L Thigh'], bones['R Thigh']], touched = new Set([head, bones.Spine, bones.Spine1, ...legs, ...eyes]);   // Spine1, not Spine: the legs hang from Spine
  for (const s of ['right', 'left']) { const L = s === 'right' ? 'R' : 'L', hand = bones[`${L} Hand`], fingers = [];
    for (let f = 0; f < 5; f++) for (const j of ['', '1', '2']) { const b = bones[`${L} Finger${f}${j}`]; if (b) fingers.push({ b, f, j: j ? +j : 0, flat: b.quaternion.clone() }); }
    sides[s] = { hand, fore: bones[`${L} Forearm`], upper: bones[`${L} UpperArm`], fingers, out: s === 'right' ? -1 : 1, palm: wp(bones[`${L} Finger2`]).distanceTo(wp(hand)) };
    for (const b of [hand, sides[s].fore, sides[s].upper, ...fingers.map((x) => x.b)]) touched.add(b); }
  { const a = mixer.clipAction(clipOf('drink')); a.play(); a.time = 0.15; mixer.update(0);
    sides.right.fingers.forEach((x, i) => { x.cup = x.b.quaternion.clone(); const l = sides.left.fingers[i], q = x.cup; l.cup = new THREE.Quaternion(-q.x, -q.y, q.z, q.w); });
    a.stop(); mixer.uncacheClip(clipOf('drink')); }
  const bendZ = (q, a) => q.clone().multiply(Q().setFromAxisAngle(LOCAL_Z, a));
  for (const s of Object.values(sides)) for (const x of s.fingers) { x.pose = {};
    x.pose.cup = x.f ? bendZ(x.cup, x.j ? 0.2 : 0.07) : x.cup;
    x.open = x.f ? x.flat.clone().slerp(x.cup, 0.45) : x.cup;
    for (const g of Object.keys(GRIPS)) x.pose[g] = x.f ? bendZ(x.flat, GRIPS[g][x.f - 1][x.j] ?? GRIPS[g][x.f - 1] * (x.j ? 1 : 0.8)) : g === 'point' ? x.cup : g === 'phone' ? x.flat.clone().slerp(x.cup, 0.6) : x.flat; }
  // where the tip of the pointing finger is, measured on this hand (the last joint is about 2.4 cm from the tip)
  for (const s of Object.values(sides)) { const keep = s.fingers.map((x) => x.b.quaternion.clone()); s.tip = {};
    for (const g of ['point', 'type']) { s.fingers.forEach((x) => x.b.quaternion.copy(x.pose[g])); s.hand.updateMatrixWorld(true);
      const [mid, end] = [1, 2].map((j) => s.hand.worldToLocal(wp(s.fingers.find((x) => x.f === 1 && x.j === j).b)));
      s.tip[g] = end.clone().add(end.clone().sub(mid).setLength(0.024)); }
    // on a keyboard every fingertip stays level with the index finger or just above it (hand y points down): lift each finger, and the thumb, until it does
    { const low = (f) => { s.hand.updateMatrixWorld(true); const [m, e] = [1, 2].map((j) => s.hand.worldToLocal(wp(s.fingers.find((x) => x.f === f && x.j === j).b))); return e.y + (e.y - m.y) / e.distanceTo(m) * 0.024; };
      for (const f of [0, 2, 3, 4]) { const x = s.fingers.find((q) => q.f === f && !q.j);
        for (let n = 0; n < 60 && low(f) > s.tip.type.y - 0.003; n++) x.b.quaternion.copy(bendZ(x.b.quaternion, -0.02));
        x.pose.type = x.b.quaternion.clone(); } }
    const low = (f) => { s.hand.updateMatrixWorld(true); const [m, e] = [1, 2].map((j) => s.hand.worldToLocal(wp(s.fingers.find((x) => x.f === f && x.j === j).b))); return e.y + (e.y - m.y) / e.distanceTo(m) * 0.02; };
    // the thumb of a pointing hand stays above what the finger points at
    s.fingers.forEach((x) => x.b.quaternion.copy(x.pose.point));
    { const thumb = s.fingers.filter((x) => !x.f); for (let u = 0; u < 1 && low(0) > s.tip.point.y - 0.03; u += 0.05) thumb.forEach((x) => x.b.quaternion.copy(x.cup).slerp(x.flat, u)); thumb.forEach((x) => { x.pose.point = x.b.quaternion.clone(); }); }
    // a flat hand rests on all its finger tips: each finger is bent until it is as low as the lowest one
    s.fingers.forEach((x) => x.b.quaternion.copy(x.pose.flat));
    { const rest = Math.max(...[1, 2, 3, 4].map(low)); s.rest = rest + 0.008;
      for (const f of [1, 2, 3, 4]) { const joints = s.fingers.filter((x) => x.f === f); for (let n = 0; n < 60 && low(f) < rest - 0.0005; n++) joints.forEach((x) => x.b.quaternion.copy(bendZ(x.b.quaternion, x.j ? 0.006 : 0.012))); joints.forEach((x) => { x.pose.flat = x.b.quaternion.clone(); }); } }
    s.fingers.forEach((x, i) => x.b.quaternion.copy(keep[i])); s.hand.updateMatrixWorld(true); }
  // thumb and index finger brought together until their pads are `gap` apart; measured on this hand the first time it is needed
  const pinched = {};
  function pinchOf(name, grip) { if (pinched[name + grip]) return pinched[name + grip];
    const s = sides[name], keep = s.fingers.map((x) => x.b.quaternion.clone()), gap = grip === 'pen' ? 0.02 : 0.015, start = [0.75, 0.7, 0, 0, 0.15], p = [...start];
    const joint = (f, j) => s.fingers.find((x) => x.f === f && x.j === j), thumb = [0, 1, 2].map((j) => joint(0, j)), index = [0, 1, 2].map((j) => joint(1, j)), side = -s.out;
    const pad = ([, m, e]) => { const a = s.hand.worldToLocal(wp(m.b)), b = s.hand.worldToLocal(wp(e.b)); return b.clone().add(b.clone().sub(a).setLength(0.017)); };
    const pose = () => { [p[0], p[1], p[1] * 0.55].forEach((a, j) => index[j].b.quaternion.copy(bendZ(index[j].flat, a)));
      thumb.forEach((x, j) => x.b.quaternion.copy(x.cup)); thumb[0].b.quaternion.multiply(Q().setFromEuler(new THREE.Euler(p[3] * side, p[2] * side, 0))); for (const j of [1, 2]) thumb[j].b.quaternion.copy(bendZ(thumb[j].cup, p[4]));
      s.hand.updateMatrixWorld(true); return [pad(thumb), pad(index)]; };
    const cost = () => { const [a, b] = pose(), d = b.clone().sub(a); return ((d.length() - gap) * 100) ** 2 + (d.x * 55) ** 2 + p.reduce((c, x, i) => c + 0.12 * (x - start[i]) ** 2, 0); };
    if (grip === 'pinch') return pinched[name + grip] = sheetPinch(s, keep, thumb);
    if (grip === 'show') return pinched[name + grip] = showGrip(s, keep, thumb);
    let best = cost(); for (let step = 0.3; step > 0.004; step *= 0.6) for (let n = 0; n < 6; n++) for (let i = 0; i < p.length; i++) for (const d of [step, -step]) { p[i] += d; const c = cost(); if (c < best) best = c; else p[i] -= d; }
    const [a, b] = pose(), web = s.hand.worldToLocal(wp(index[0].b)).add(V(-0.012, -0.012, 0.016 * side));
    for (const x of [...thumb, ...index]) x.pose[grip] = x.b.quaternion.clone();
    s.fingers.forEach((x, i) => x.b.quaternion.copy(keep[i])); s.hand.updateMatrixWorld(true);
    const at = a.clone().add(b).multiplyScalar(0.5);
    return pinched[name + grip] = { at, rod: web.sub(at).normalize(), across: a.sub(b).normalize() }; }
  // a card or a sign shown to somebody: the hand points at them past the side edge, the four fingers bend round it and lie on the face, the thumb is behind it (as in photos of people with a sign)
  function showGrip(s, keep, thumb) {
    const at = (f, j) => s.hand.worldToLocal(wp(s.fingers.find((x) => x.f === f && x.j === j).b)), zi = Math.sign(at(1, 0).z - at(4, 0).z), TILT = 0.35, OVER = 0.03, PAD = 0.008;
    const front = V(Math.cos(TILT), 0, -zi * Math.sin(TILT)), along = V(0, 1, 0), tipOf = (f) => { const m = at(f, 1), e = at(f, 2), d = e.clone().sub(m).normalize(); return { d, tip: e.addScaledVector(d, 0.02) }; };
    const bend = (f, p) => { for (const x of s.fingers) if (x.f === f) x.b.quaternion.copy(bendZ(x.flat, [p[0], p[1], 0.12][x.j])); s.hand.updateMatrixWorld(true); return tipOf(f); };
    const solve = (p, cost) => { let best = cost(); for (let step = 0.4; step > 0.003; step *= 0.7) for (let n = 0; n < 6; n++) for (let i = 0; i < p.length; i++) for (const d of [step, -step]) { p[i] += d; const c = cost(); if (c < best) best = c; else p[i] -= d; } };
    // the middle finger says where the face is; the others are bent until they lie on it too
    const m = [0.7, 0.75]; solve(m, () => { const { d } = bend(2, m); return (d.dot(front) * 10) ** 2 + (m[0] - 0.7) ** 2; });
    const face = bend(2, m).tip.dot(front) - PAD, tips = [];
    for (const f of [1, 2, 3, 4]) { const p = [...m]; solve(p, () => { const { d, tip } = bend(f, p); return ((tip.dot(front) - PAD - face) * 100) ** 2 + (d.dot(front) * 3) ** 2; }); tips.push(bend(f, p).tip); }
    const spot = tips[0].clone().add(tips[1]).multiplyScalar(0.5), goal = spot.clone().addScaledVector(front, face - 0.009 - spot.dot(front)), start = [0, 0, 0, 0.1, 0.1], p = [...start];
    const pose = () => { thumb.forEach((x) => x.b.quaternion.copy(x.cup)); thumb[0].b.quaternion.multiply(Q().setFromEuler(new THREE.Euler(p[0], p[1], p[2]))); for (const j of [1, 2]) thumb[j].b.quaternion.copy(bendZ(thumb[j].cup, p[2 + j])); s.hand.updateMatrixWorld(true); return tipOf(0); };
    solve(p, () => { const { d, tip } = pose(), knuckle = at(0, 2).dot(front) - face + 0.009; return tip.clone().sub(goal).multiplyScalar(100).lengthSq() + (Math.max(0, knuckle) * 200) ** 2 + 2 * d.dot(front) ** 2 + p.reduce((c, x, k) => c + 0.05 * (x - start[k]) ** 2, 0); });
    if (globalThis.__pinch) console.log('pinch show', name, 'tips', tips.map((x) => x.toArray().map((v) => (v * 100).toFixed(1)).join()).join(' | '), 'face', (face * 100).toFixed(1), 'thumb', pose().tip.toArray().map((v) => (v * 100).toFixed(1)).join(), 'goal', goal.toArray().map((v) => (v * 100).toFixed(1)).join());
    for (const x of s.fingers) x.pose.show = x.b.quaternion.clone();
    s.fingers.forEach((x, k) => x.b.quaternion.copy(keep[k])); s.hand.updateMatrixWorld(true);
    return { at: spot.addScaledVector(front, face - 0.0005 - spot.dot(front)).setY(Math.min(...tips.slice(0, 3).map((x) => x.y)) - OVER), across: front, along }; }
  // a sheet, a card or a tab held the way people do: the curled fingers lie under it with the side of the index finger against it, the thumb presses on it from above.
  // No finger crosses the sheet, because they all stay on one side of it.
  function sheetPinch(s, keep, thumb) {
    const gap = 0.017, CURL = { 1: [0.95, 0.9, 0.4], 2: [1, 0.98, 0.45], 3: [1.05, 1.05, 0.5], 4: [1.08, 1.1, 0.55] }, start = [0, 0, 0, 0.1, 0.1], p = [...start];
    for (const x of s.fingers) if (x.f) x.b.quaternion.copy(bendZ(x.flat, CURL[x.f][x.j]));
    s.hand.updateMatrixWorld(true);
    const at = (f, j) => s.hand.worldToLocal(wp(s.fingers.find((x) => x.f === f && x.j === j).b)), under = at(1, 1).lerp(at(1, 2), 0.5), up = V(0, 0, Math.sign(at(1, 0).z - at(4, 0).z)), goal = under.clone().addScaledVector(up, gap);
    const pose = () => { thumb.forEach((x) => x.b.quaternion.copy(x.cup)); thumb[0].b.quaternion.multiply(Q().setFromEuler(new THREE.Euler(p[0], p[1], p[2]))); thumb[1].b.quaternion.copy(bendZ(thumb[1].cup, p[3])); thumb[2].b.quaternion.copy(bendZ(thumb[2].cup, p[4]));
      s.hand.updateMatrixWorld(true); const m = s.hand.worldToLocal(wp(thumb[1].b)), e = s.hand.worldToLocal(wp(thumb[2].b)), d = e.clone().sub(m).normalize(); return { tip: e.clone().addScaledVector(d, 0.014), d, m }; };
    const cost = () => { const t = pose(); return t.tip.clone().sub(goal).multiplyScalar(100).lengthSq() + (Math.max(0, goal.dot(up) - t.m.dot(up)) * 100) ** 2 + 0.6 * (1 - t.d.x) + p.reduce((c, x, k) => c + 0.05 * (x - start[k]) ** 2, 0); };
    let best = cost(); for (let step = 0.4; step > 0.004; step *= 0.7) for (let n = 0; n < 6; n++) for (let i = 0; i < p.length; i++) for (const d of [step, -step]) { p[i] += d; const c = cost(); if (c < best) best = c; else p[i] -= d; }
    const t = pose();
    if (globalThis.__pinch) console.log('pinch', name, 'thumb', [0, 1, 2].map((j) => at(0, j).multiplyScalar(100).toArray().map((x) => x.toFixed(1)).join()).join(' | '), 'index', [0, 1, 2].map((j) => at(1, j).multiplyScalar(100).toArray().map((x) => x.toFixed(1)).join()).join(' | '), 'goal', goal.clone().multiplyScalar(100).toArray().map((x) => x.toFixed(1)).join(), p.map((x) => x.toFixed(2)).join(), 'miss cm', (t.tip.distanceTo(goal) * 100).toFixed(2), 'thumb', t.d.toArray().map((x) => x.toFixed(2)).join());
    for (const x of s.fingers) x.pose.pinch = x.b.quaternion.clone();
    s.fingers.forEach((x, k) => x.b.quaternion.copy(keep[k])); s.hand.updateMatrixWorld(true);
    return { at: under.addScaledVector(up, gap / 2).add(V(-0.008, 0, 0)), across: up, along: V(1, 0, 0) }; }
  // world rotation that brings the local pair (a, b) onto the world pair (A, B): a exactly, b as near as it can
  const pairQ = (a, b, A, B) => { const m = (x, y) => { const v = y.clone().addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, v, x.clone().cross(v)); };
    return Q().setFromRotationMatrix(m(A, B).multiply(m(a, b).transpose())); };
  const clean = [...touched].map((b) => [b, b.quaternion.clone()]);

  const plays = [], moves = [], looks = [], moods = [], holds = [], words = [];
  const sorted = (list, item) => { list.push(item); list.sort((a, b) => a.from - b.from); return api; };
  const place = { pos: V(...at), face };
  const point = (t, camera) => t === 'camera' ? camera.position.clone() : Array.isArray(t) ? V(...t) : t.head ? wp(t.head) : wp(t);
  const rotW = (b, d) => { const p = wq(b.parent); b.quaternion.premultiply(p.clone().invert().multiply(d).multiply(p)); b.updateMatrixWorld(true); };

  // where the person stands and faces at frame f, and how far they have walked
  function standing(f) { const pos = place.pos.clone(); let yaw = place.face, walk = null;
    for (const m of moves) { if (f < m.from) break;
      if (m.at) { const dx = m.at[0] - pos.x, dz = m.at[1] - pos.z, len = Math.hypot(dx, dz), n = m.to - m.from, u = clamp((f - m.from) / n), e = Math.min(0.2, 12 / n);
        const heading = Math.atan2(dx, dz) * 180 / Math.PI, turn = ((heading - yaw + 540) % 360) - 180;
        // speed ramps up and down over e, constant between; the feet follow the distance, so they do not slide
        const area = 1 - e, s = u < e ? u * u / (2 * e) : u > 1 - e ? area - (1 - u) ** 2 / (2 * e) : u - e / 2;
        pos.x += dx * s / area; pos.z += dz * s / area; yaw += turn * ss(0, 10, f - m.from);
        if (f < m.to + 8) walk = { phase: len * s / area / (STRIDE * scale), w: Math.min(ss(0, 8, f - m.from), 1 - ss(m.to - 6, m.to + 8, f)) };
        else walk = null;
      } else { const turn = ((m.face - yaw + 540) % 360) - 180; yaw += turn * ss(m.from, m.to, f); } }
    return { pos, yaw, walk }; }

  let walkAction;
  function body(f, walk) {
    clean.forEach(([b, q]) => b.quaternion.copy(q));   // the mixer skips bones whose value did not change, so our own turns are undone first
    let rest = 1;
    if (walkAction) { walkAction.time = walk ? (walk.phase % 1) * walkAction.getClip().duration : 0; walkAction.setEffectiveWeight(walk?.w ?? 0); rest -= walk?.w ?? 0; }
    for (let i = plays.length - 1; i >= 0; i--) { const p = plays[i], on = i && p.from > 0 ? ss(p.from, p.from + p.fade, f) : 1, d = p.action.getClip().duration, t = p.offset + Math.max(0, f - p.from) / 30 * p.speed;
      p.action.time = p.loop ? t % d : Math.min(t, d - 1e-3); p.action.setEffectiveWeight(rest * on); rest *= 1 - on; }
    mixer.update(0); clean.forEach((c) => c[1].copy(c[0].quaternion)); object.updateMatrixWorld(true); }

  // hand axes: x along the fingers, y out of the palm. Fingers `f`, palm `n` -> world rotation
  const handQ = (f, n) => { const y = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, y, f.clone().cross(y))); };
  function gripPose(h, s, yawQ) {
    const spot = Array.isArray(h.on) ? V(...h.on).add(V(...h.offset)) : h.on.localToWorld(V(...h.offset)), k = s.palm / 0.094, me = (x, y, z) => V(x * s.out, y, z).applyQuaternion(yawQ);
    const to = spot.clone().sub(wp(s.upper)); let f, n, back;
    if (h.grip === 'cup') { const up = Array.isArray(h.on) ? UP.clone() : UP.clone().applyQuaternion(wq(h.on)); f = to.clone().addScaledVector(up, -to.dot(up)).normalize().add(me(-0.35, 0, 0)).normalize();
      f.addScaledVector(up, -f.dot(up)).normalize(); if (h.fingers) f = me(...h.fingers).normalize(); n = up.clone().cross(f).multiplyScalar(-s.out).normalize(); back = [0.0816 * k, 0.056 * k - (0.035 - h.radius), 0.0077 * k * -s.out]; }
    else if (h.grip === 'point') { f = h.fingers ? me(...h.fingers).normalize() : to.clone().normalize(); n = me(-0.5, -1, 0).normalize(); back = s.tip.point.toArray(); }
    else if (h.grip === 'type') { f = to.clone().setY(0).normalize().add(V(0, 0.05, 0)).normalize(); n = V(0, -1, 0); back = [s.tip.type.x, s.tip.type.y + 0.004, s.tip.type.z]; }
    else if (h.grip === 'phone') { const turn = wq(h.on); f = V(0.8 * s.out, 0, -0.6).applyQuaternion(turn); n = V(0, 1, 0).applyQuaternion(turn); back = [0.088 * k, 0.027 * k + 0.005, 0]; }
    else if (h.grip === 'palm') { n = to.clone().setY(0).normalize(); f = V(0, 1, 0).addScaledVector(n, 0.12).normalize(); back = [0.07 * k, 0.027 * k, 0]; }
    else { n = V(0, -1, 0); f = to.clone().setY(0).normalize().add(me(-0.25, 0, 0)).normalize(); back = [0.08 * k, h.grip === 'flat' ? Math.max(0.027 * k, s.rest) : 0.027 * k, 0]; }
    if (/^(pen|pinch|show)$/.test(h.grip)) { const g = pinchOf(h.hand, h.grip), turn = Array.isArray(h.on) ? yawQ : wq(h.on), up = UP.clone().applyQuaternion(turn); let q;
      if (h.grip === 'pen') q = pairQ(g.rod, V(-1, 0, 0), up, to.clone().negate().multiply(V(1, 0.2, 1)).normalize());
      else { const into = V(...(h.into ?? V(...h.offset).negate().setY(0).toArray())); if (into.lengthSq() < 1e-8) into.set(0, 0, -1); into.normalize().applyQuaternion(turn);
        // the thumb is on the side of the thing that faces up and towards the holder
        const side = h.grip === 'show' ? 1 : h.thumb ?? (up.dot(V(0, 1, 0).addScaledVector(to.clone().setY(0).normalize(), -0.5)) < 0 ? -1 : 1); q = pairQ(g.across, g.along, up.multiplyScalar(side), into); }
      return { q, palm: h.grip === 'show' ? g.along.clone().applyQuaternion(q) : V(0, -1, 0), pos: spot.sub(g.at.clone().multiply(wScale(s.hand)).applyQuaternion(q)) }; }
    if (h.grip === 'open') { n = me(-0.35, 1, -0.25).normalize(); f = me(0.35, 0.1, 1).normalize(); back = [0.08 * k, 0, 0]; }
    if (h.grip === 'side') { n = me(-1, 0, 0); f = me(0, 0.25, 1).normalize(); }
    const q = handQ(f, n), palm = V(0, 1, 0).applyQuaternion(q);
    return { q, palm, pos: spot.sub(V(...back).applyQuaternion(q)) }; }
  // one finger reaches with its tip for a point: sideways and down at the knuckle, further with the middle joint
  function tap(s, { finger, at, w }) {
    const j = [0, 1, 2].map((k) => s.fingers.find((x) => x.f === finger && x.j === k).b), base = j.map((b) => b.quaternion.clone()), p = [0, 0, 0];
    const tip = () => { j[0].quaternion.copy(base[0]).multiply(Q().setFromAxisAngle(UP, p[0])).multiply(Q().setFromAxisAngle(LOCAL_Z, p[1])); j[1].quaternion.copy(bendZ(base[1], p[2])); j[0].updateMatrixWorld(true);
      const m = wp(j[1]), e = wp(j[2]); return e.clone().add(e.clone().sub(m).setLength(0.024)); };
    let now = tip(), damp = 1e-5; const goal = now.clone().lerp(V(...at), w), LIMIT = [[-0.45, 0.45], [-0.9, 0.9], [-0.55, 0.9]];
    for (let n = 0; n < 12 && now.distanceTo(goal) > 5e-4; n++) { const miss = goal.clone().sub(now), cols = [0, 1, 2].map((k) => { p[k] += 0.02; const d = tip().sub(now).multiplyScalar(50); p[k] -= 0.02; return d; });
      const J = new THREE.Matrix3().set(...[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => cols[r].dot(cols[c]) + (r === c ? damp : 0)))), step = V(...cols.map((c) => c.dot(miss))).applyMatrix3(J.invert()).clampLength(0, 0.5), old = [...p];
      p.forEach((_, k) => { p[k] = Math.max(LIMIT[k][0], Math.min(LIMIT[k][1], p[k] + step.getComponent(k))); });
      const next = tip(); if (next.distanceTo(goal) < now.distanceTo(goal)) { now = next; damp *= 0.3; } else { old.forEach((x, k) => { p[k] = x; }); damp *= 8; } }
    tip(); }
  const grip01 = (h, f) => h.when && !h.when() ? 0 : f < h.contact ? ss(h.from, h.contact, f) : f <= h.release ? 1 : 1 - ss(h.release, h.to, f);
  function reach(f, yawQ) {
    // a target beyond the arm: the body leans towards it first (once, for both hands)
    const deep = holds.some((h) => h.lean > MAX_LEAN && grip01(h, f) > 0);
    for (let round = 0, sum = 0; round < 4; round++) { let lean = 0, towards;
    for (const h of holds) { const w = grip01(h, f); if (w <= 0) continue; const s = sides[h.hand], S0 = wp(s.upper), arm = S0.distanceTo(wp(s.fore)) + wp(s.fore).distanceTo(wp(s.hand));
      const to = gripPose(h, s, yawQ).pos.sub(S0), short = to.length() - 0.94 * arm; if (short <= 0) continue;
      if (round && h.lean <= MAX_LEAN) continue;   // one round is enough for a normal lean
      const a = w * Math.min(h.lean - sum, short / Math.max(0.25, S0.y - wp(bones.Spine1).y)); if (a > lean) { lean = a; towards = to.setY(0).normalize(); } }
    if (lean <= 1e-4) break; sum += lean; const by = (a) => Q().setFromAxisAngle(UP.clone().cross(towards), a);
    if (deep) { rotW(bones.Spine, by(lean)); for (const l of legs) rotW(l, by(-lean)); lean *= 0.35; }   // bent at the hips, the legs stay where they are
    rotW(bones.Spine1, by(lean)); }
    for (const h of holds) { const w = grip01(h, f); if (w <= 0) continue;
      const s = sides[h.hand], start = wp(s.hand), startQ = wq(s.hand), g = gripPose(h, s, yawQ);
      const away = g.pos.clone().addScaledVector(g.palm, /point|type/.test(h.grip) ? 0.03 : h.grip === 'open' ? 0 : /pen|pinch|show/.test(h.grip) ? -0.05 : -0.14), target = start.clone().multiplyScalar((1 - w) ** 2).addScaledVector(away, 2 * w * (1 - w)).addScaledVector(g.pos, w * w);
      // from a hand hanging below the target: up first, then forward (and back before it drops), so it goes round the edge of a table and not through its top
      const over = g.pos.y - start.y > 0.05 && w < 1;
      if (over) { target.lerpVectors(start, g.pos, w * w).addScaledVector(away.sub(g.pos).setY(0), 2 * w * w * (1 - w)); target.y = start.y + (g.pos.y - start.y) * (1 - (1 - w) ** 4) + 0.16 * w * (1 - w); }
      const S0 = wp(s.upper), E = wp(s.fore), a = S0.distanceTo(E), b = E.distanceTo(start), far = S0.distanceTo(target), d = Math.min(far, (a + b) * 0.998);
      if (w === 1 && far - a - b > 0.05) throw new Error(`${name}: the ${h.hand} hand cannot reach "${h.on.name || 'the target'}" at frame ${Math.round(f)}: ${Math.round((far - a - b) * 100)} cm too far (target ${target.toArray().map((x) => x.toFixed(2))}, shoulder ${S0.toArray().map((x) => x.toFixed(2))}). Move the prop or the person closer.`);
      const dir = target.clone().sub(S0).normalize(), flat = (v) => v.addScaledVector(dir, -v.dot(dir)).normalize();
      const pole = flat(flat(E.clone().sub(S0)).multiplyScalar(1 - w).add(flat(V(...(h.elbow ?? [0.45, -1, -0.25])).multiply(V(s.out, 1, 1)).applyQuaternion(yawQ)).multiplyScalar(w)));
      const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), elbow = S0.clone().addScaledVector(dir, x).addScaledVector(pole, y);
      rotW(s.upper, Q().setFromUnitVectors(E.clone().sub(S0).normalize(), elbow.sub(S0).normalize()));
      rotW(s.fore, Q().setFromUnitVectors(wp(s.hand).sub(wp(s.fore)).normalize(), target.clone().sub(wp(s.fore)).normalize()));
      rotW(s.hand, startQ.clone().slerp(g.q, ss(0, over ? 0.4 : 0.8, w)).multiply(wq(s.hand).invert()));
      for (const x of s.fingers) x.b.quaternion.slerp(x.open, ss(0, 0.5, w)).slerp(x.pose[h.grip], h.grip === 'cup' ? ss(0.85, 1, w) : ss(0.3, 0.9, w));
      if (h.grip === 'cup' && h.radius < 0.035) for (const x of s.fingers) if (x.f) x.b.quaternion.copy(bendZ(x.b.quaternion, 30 * (0.035 - h.radius) * ss(0.85, 1, w)));   // the fist closes round a thin handle
      s.hand.updateMatrixWorld(true);
      if (h.keys && w === 1) for (const k of h.keys(f)) tap(s, k); } }

  function gaze(f, camera) {
    const dirs = looks.length ? looks : null; if (!dirs) return;
    const forward = (b) => LOCAL_Z.clone().applyQuaternion(wq(b).multiply(bindInv.get(b)));
    const aim = (b, max, share) => { const now = forward(b); let dir = now.clone();
      for (const k of dirs) { const w = ss(k.from, k.from + k.fade, f); if (w <= 0 && k.from > 0) break; dir.lerp(k.target == null ? now : point(k.target, camera).sub(wp(b)).normalize(), k.from <= 0 ? 1 : w).normalize(); }
      const r = Q().setFromUnitVectors(now, dir), angle = 2 * Math.acos(Math.min(1, Math.abs(r.w))); rotW(b, Q().slerp(r, Math.min(share, max / Math.max(angle, 1e-4)))); };
    aim(head, 0.6, 0.6); eyes.forEach((e) => aim(e, 0.42, 1)); }

  const seed = [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);
  function expression(f) { const m = {}, t = f / 30, put = (k, v) => { m[k] = Math.min(/Smile|Cheek|Dimple/.test(k) ? 1.7 : 1, (m[k] ?? 0) + v); };
    moods.forEach((x, i) => { const w = ss(x.from, x.from + 10, f) * (moods[i + 1] ? 1 - ss(moods[i + 1].from, moods[i + 1].from + 10, f) : 1); for (const [k, v] of Object.entries(MOODS[x.mood])) put(k, v * x.amount * w); });
    for (const w of words) { if (t < w.start - 0.08 || t > w.end + 0.08) continue; const s = w.word.toLowerCase().replace(/[^a-z]/g, ''), d = (w.end - w.start) / Math.max(1, s.length);
      for (let i = 0; i < s.length; i++) { const k = Math.max(0, 1 - Math.abs(t - w.start - (i + 0.5) * d) / (d * 1.6)); if (k && VISEME[s[i]]) put('AA_VI_' + VISEME[s[i]], k * 0.5); }
      put('AK_25_JawOpen', 0.1 * ss(w.start - 0.05, w.start + 0.05, t) * (1 - ss(w.end - 0.05, w.end + 0.05, t))); }
    // a blink every 2.4-4.4 s, different for each person
    const n = Math.floor(t / 3.4), blink = n * 3.4 + 0.5 + 2 * (((n * 137 + seed * 53) % 101) / 101), b = Math.max(0, 1 - Math.abs(t - blink) / 0.09); put('AK_09_EyeBlinkLeft', b); put('AK_10_EyeBlinkRight', b);
    for (const mesh of morphs) { mesh.morphTargetInfluences.fill(0); for (const [k, v] of Object.entries(m)) { const i = mesh.morphTargetDictionary[k]; if (i != null) mesh.morphTargetInfluences[i] = v; } } }

  const need = (ok, why) => { if (!ok) throw new Error(`${name}: ${why}`); };
  const api = { name, object, head, hand: (s) => sides[s].hand,
    headQ: () => wq(head).multiply(bindInv.get(head)),   // where the head is turned: x to the person's left, y up, z out of the face
    play(id, { from = 0, offset = 0, fade = 12, speed = 1 } = {}) { const c = clipOf(id).clone(), action = mixer.clipAction(c); action.play();
      return sorted(plays, { from, offset, fade, speed, action, loop: !/^(yawn|wave|knock_door|sit_down|stand_up|turn_|walk_st)/.test(id) }); },
    walk({ from, to, at: [x, z] }) { need(to > from, 'walk needs to > from'); if (!walkAction) { walkAction = mixer.clipAction(clipOf('walk')); walkAction.play(); } return sorted(moves, { from, to, at: [x, z] }); },
    turn({ from, to, face }) { need(to > from, 'turn needs to > from'); return sorted(moves, { from, to, face }); },
    say(list) { words.push(...list); return api; },
    look(target, { from = 0, fade = 10 } = {}) { return sorted(looks, { target, from, fade }); },
    mood(mood, { from = 0, amount = 1 } = {}) { need(MOODS[mood], `no mood "${mood}" (have: ${Object.keys(MOODS).join(', ')})`); return sorted(moods, { mood, from, amount }); },
    hold({ hand = 'right', on, grip = 'cup', from, contact, release = Infinity, to = release + 15, offset = [0, 0, 0], into, thumb, radius = 0.035, lean = MAX_LEAN, when, keys, fingers, elbow }) {
      need(sides[hand], `no hand "${hand}"`); need(grip === 'cup' || GRIPS[grip], `no grip "${grip}"`); need(on, 'hold needs on: an Object3D or [x, y, z]'); need(contact > from && release >= contact && to >= release, 'hold needs from < contact <= release <= to');
      return sorted(holds, { hand, on, grip, from, contact, release, to, offset, into, thumb, radius, lean, when, keys, fingers, elbow }); },
    update(t, frame, camera) {
      const s = standing(frame); object.position.copy(s.pos); object.rotation.y = s.yaw * Math.PI / 180;
      for (const h of holds) if (h.on.isObject3D) h.on.updateWorldMatrix(true, false);
      body(frame, s.walk); reach(frame, wq(object)); gaze(frame, camera); expression(frame); } };
  api.play('idle', { offset: (seed % 50) / 10 });
  return api;
}
