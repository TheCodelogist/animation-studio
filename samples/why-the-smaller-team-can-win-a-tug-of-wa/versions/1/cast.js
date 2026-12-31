// Pip, Bo and the watching buddies, with their shoes, and place(): a pose whose feet and hands stay on exact world points.
import * as THREE from 'three';
import { createBuddy, idle } from 'styles/block-buddies/blocky.js';
import { box, V } from './env.js';

const PIP = { skin: '#e9b083', top: '#ff7a1f', top2: '#e0560a', legs: '#3d4468', shoes: '#e4e9f2', hair: '#17131c', style: 'buns', scale: 0.72 };
const BO = { skin: '#f3c49c', top: '#14aaa4', top2: '#0b7f82', legs: '#119492', shoes: '#ffc21a', hair: '#f4d06a', brow: '#b98a2c', style: 'spiky', scale: 1.15 };
const FANS = [
  { skin: '#8d5a3a', top: '#ffd23c', top2: '#e8a51c', legs: '#3f5fa8', shoes: '#ffffff', hair: '#20161a', style: 'cap', cap: '#e8553f', scale: 0.8 },
  { skin: '#f4cba6', top: '#8a5be0', top2: '#6a3fc0', legs: '#39405a', shoes: '#ff7fb0', hair: '#b5482a', style: 'long', scale: 0.8 },
  { skin: '#c98d5e', top: '#ff7fb0', top2: '#e0558c', legs: '#4a5570', shoes: '#ffffff', hair: '#2b1c18', style: 'spiky', scale: 0.8 },
  { skin: '#f0b98d', top: '#4f8df0', top2: '#2f66c8', legs: '#5a4a66', shoes: '#ffd23c', hair: '#4a2a1c', style: 'long', scale: 0.8 }];
const FAN_X = [-2.2, 0, 1.75, 3.4];

const footOf = (b, i) => b.legs[i][1].children.find((c) => c.isGroup);
const SPIKES = [-0.13, 0.13].flatMap((x) => [-0.13, 0.07, 0.27].map((z) => [x, -0.205, z]));
function oldShoe() {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#e6edf5', roughness: 0.22, metalness: 0.35 }), cone = new THREE.ConeGeometry(0.05, 0.13, 4).rotateX(Math.PI);
  g.add(box(0.43, 0.2, 0.56, '#9a6238', [0, -0.01, 0.06]), box(0.44, 0.13, 0.16, '#c08a55', [0, -0.045, 0.27]), box(0.445, 0.07, 0.58, '#3b2b22', [0, -0.11, 0.06]), box(0.3, 0.012, 0.3, '#2a1d16', [0, 0.092, 0]), box(0.012, 0.1, 0.14, '#f0c070', [0.218, 0.0, 0.0]), box(0.012, 0.1, 0.14, '#f0c070', [-0.218, 0.0, 0.0]));
  for (const z of [0.17, 0.235, 0.3]) g.add(box(0.24, 0.02, 0.03, '#fff4dd', [0, z > 0.28 ? 0.03 : 0.098, z]));
  for (const q of SPIKES) { const m = new THREE.Mesh(cone, steel); m.position.set(...q); m.castShadow = true; g.add(m); }
  return g;
}
export function trophy() {
  const g = new THREE.Group(), gold = { roughness: 0.2, metalness: 0.35 }; g.name = 'trophy';
  g.add(box(0.32, 0.13, 0.32, '#5a3a22', [0, 0.065, 0]), box(0.12, 0.16, 0.12, '#ffc526', [0, 0.2, 0], 0.01, gold), box(0.36, 0.34, 0.36, '#ffc526', [0, 0.44, 0], 0.015, gold), box(0.42, 0.06, 0.42, '#ffdc5e', [0, 0.62, 0], 0.01, gold));
  for (const s of [-1, 1]) g.add(box(0.12, 0.05, 0.07, '#ffc526', [s * 0.23, 0.54, 0], 0.01, gold), box(0.05, 0.2, 0.07, '#ffc526', [s * 0.27, 0.45, 0], 0.01, gold), box(0.12, 0.05, 0.07, '#ffc526', [s * 0.23, 0.35, 0], 0.01, gold));
  return g;
}

export function createCast(scene) {
  const pip = createBuddy(scene, PIP), bo = createBuddy(scene, BO), fans = FANS.map((l) => createBuddy(scene, l)); pip.root.name = 'pip'; bo.root.name = 'bo'; fans.forEach((b, i) => { b.root.name = 'fan-' + i; });
  // Pip: plain shoes, socks and the old spiked shoes share the same foot
  const shoes = [0, 1].map((i) => { const f = footOf(pip, i), plain = [...f.children], sock = box(0.35, 0.16, 0.46, '#ffffff', [0, -0.03, 0.05]), old = oldShoe(); f.name = i ? 'pip-foot' : 'pip-foot-left'; old.name = i ? 'spiked-shoe' : 'old-shoe'; f.add(sock, old); return { f, plain, sock, old }; });
  // Bo: smooth glossy boots with a shaft, white stripes on the tracksuit
  const gloss = new THREE.MeshPhysicalMaterial({ color: '#ffc21a', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04 });
  const boots = [0, 1].map((i) => { const f = footOf(bo, i), shaft = box(0.425, 0.2, 0.44, '#ffc21a', [0, -0.27, 0]), rim = box(0.44, 0.045, 0.455, '#fff0b8', [0, -0.16, 0]); f.name = i ? 'bo-boot-right' : 'bo-boot'; f.children[0].material = shaft.material = gloss; f.children[2].visible = false; bo.legs[i][1].add(shaft, rim); return f; });
  for (const i of [0, 1]) { const s = i ? -1 : 1; bo.legs[i][0].add(box(0.014, 0.4, 0.09, '#ffffff', [s * 0.194, -0.2, 0], 0.004)); bo.arms[i][0].add(box(0.014, 0.4, 0.09, '#ffffff', [s * 0.204, -0.2, 0], 0.004)); }

  return { pip, bo, fans, boots, old: shoes.map((s) => s.old),
    /** 'plain' | 'old' | 'sock' (bare sock, the old shoe is held in front of the sole at `gap`) for the left and right foot */
    wear(left, right = left, gap = 0) { [left, right].forEach((k, i) => { const s = shoes[i]; for (const m of s.plain) m.visible = k === 'plain'; s.sock.visible = k === 'sock'; s.old.visible = k !== 'plain'; s.old.position.set(0, k === 'sock' ? -gap : 0, 0); }); },
    spike: (i, k) => shoes[i].old.localToWorld(V(SPIKES[k][0], SPIKES[k][1] - 0.07, SPIKES[k][2])),
    crowd(t, mood) { fans.forEach((b, i) => {
      const ha = Math.sin(t * 15 + i * 1.7) * 0.05, hop = Math.abs(Math.sin(t * 6.2 + i)), sit = { at: [FAN_X[i], 0.3, -3.08], yaw: [0.3, -0.25, -0.2, -0.4][i], legL: [1.5, 0.1, 1.5], legR: [1.5, 0.1, 1.5], blink: (Math.round(t * 30) + i * 37) % 101 < 4 }, id = idle(t, i * 1.3);
      const lap = { armL: [0.75, 0.0, 0.9, 0.3], armR: [0.75, 0.0, 0.9, 0.3] }, point = { armR: [1.42 + ha, -0.05, 0.12, 0], armL: [0.7, 0, 1.5, 0.6] }, point2 = { armL: [1.42 + ha, -0.05, 0.12, 0], armR: [0.7, 0, 1.5, 0.6] };
      const M = { laugh: { spine: [0.14 + ha * 1.6, 0, ha * 0.5], head: [-0.2 - ha, 0, i % 2 ? -0.1 : 0.1], ...(i % 2 ? point2 : point), face: 'laugh' }, cheer: { spine: [-0.03, 0, 0.05 * Math.sin(t * 6 + i)], head: [-0.05, 0, 0], armL: [2.75, 0.22, 0.25 + 0.4 * hop, 0], armR: [2.75, 0.22, 0.25 + 0.4 * hop, 0], face: 'laugh' },
        clap: { spine: [0.05, 0, 0], head: [0, 0, 0], armL: [1.2, -0.18 - 0.22 * hop, 0.7, 0], armR: [1.2, -0.18 - 0.22 * hop, 0.7, 0], face: 'happy' }, watch: { ...lap, spine: [0.08 + id.spine[0], 0, 0], head: id.head, face: 'happy' }, wow: { ...lap, spine: [0.2 + id.spine[0], 0, 0], head: [-0.12, id.head[1], 0], face: 'wow' } };
      b.pose({ ...sit, ...M[mood] }); }); } };
}

const LEG = 0.44, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), clampA = (x) => Math.acos(Math.max(-1, Math.min(1, x)));
/** puts the end of a leg on a world point, knee forward; the sole keeps its own pitch (- = toes up) */
function legTo(b, i, [x, y, z, pitch = 0]) {
  const [a, k] = b.legs[i], s = b.root.scale.x, t = b.hips.worldToLocal(V(x, y + (Math.abs(pitch) < 0.6 ? Math.abs(pitch) * 0.2 * s : 0), z)).sub(a.position), d = Math.min(t.length(), LEG * 2 * 0.998), e = clampA((d * d - 2 * LEG * LEG) / (2 * LEG * LEG));
  const flat = V(0, t.y, t.z).normalize(), turn = Math.atan2(t.z, t.y) - Math.atan2(-LEG * Math.sin(e), -LEG - LEG * Math.cos(e));
  a.quaternion.setFromUnitVectors(flat, t.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(X, turn)); k.rotation.set(e, 0, 0); b.root.updateMatrixWorld(true);
  footOf(b, i).quaternion.copy(k.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, b.root.rotation.y)).multiply(new THREE.Quaternion().setFromAxisAngle(X, pitch));
  b.root.updateMatrixWorld(true);
}
/** p: { x, y, z (the hips, metres), yaw, lean (+ = back), feet: [left, right] = [x, y, z, pitch], hands: [left, right] world points, roll: [l, r], ...pose }
 *  the body gives way a little where an arm or a leg would be too short, so hands and feet never leave their points */
export function place(b, { x, y, z = 0, yaw = 0, lean = 0, feet, hands = [], roll = [0, 0], ...pose }) {
  const s = b.root.scale.x, q = V(0, 0, 0);
  b.pose({ ...pose, at: [x, 0, z], yaw, hip: [-lean, 0, 0], flat: false });
  const put = () => { b.root.position.set(x, 0, z); b.hips.position.y = y / s; b.root.updateMatrixWorld(true); }; put();
  for (let n = 0; n < 7; n++) {
    hands.forEach((h, i) => { if (!h) return; const d = h.clone().sub(b.arms[i][0].getWorldPosition(q)), l = d.length(), over = l - 0.892 * s; if (over > 0) { x += d.x / l * over; y += d.y / l * over; z += d.z / l * over; put(); } });
    feet.forEach((f, i) => { b.legs[i][0].getWorldPosition(q); const flat = Math.hypot(f[0] - q.x, f[2] - q.z), top = f[1] + Math.sqrt(Math.max(0.02, (0.872 * s) ** 2 - flat * flat)); if (q.y > top) { y -= q.y - top; put(); } });
  }
  feet.forEach((f, i) => legTo(b, i, f)); hands.forEach((h, i) => h && b.touch(i, h, roll[i])); return b;
}
/** a fist on the hip, elbow out: for someone who is sure of himself */
export const onHip = (b, i) => { const s = i ? -1 : 1; return b.touch(i, b.hips.localToWorld(V(s * 0.56, 0.14, 0.14)), s * 1.25); };
