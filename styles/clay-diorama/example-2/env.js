// Set: a clay kitchen counter on a mint paper sweep, a butter-yellow toaster with a side lever, its cord and plug, a wall socket,
// two rust-brown bread slices and a child's hand. Inside the toaster (seen when the shell turns see-through): the bread carriage,
// a tension spring, a red magnet under the carriage plate, glowing heating wires and a round timer with a ring of lights.
// Positions in metres; the toaster group stands at TOASTER, its parts in toaster-local coordinates.
import * as THREE from 'three';
import { PAL, clay, lumpy, backdrop } from 'styles/clay-diorama/clay.js';

export const TOASTER = [0, 1.0, 0];
export const KNOB_UP = 0.46, KNOB_DOWN = 0.16;          // lever knob height (toaster-local) up / held down
export const SOCKET = [0.95, 1.35, -0.69];               // plug body centre when it is in the wall socket
export const PLUG0 = [0.85, 1.05, -0.3];                 // plug body centre lying on the counter
export const SHOULDER = [1.4, 1.75, 0.4];                // the child's shoulder, off frame to the right

const box = (w, h, d, seed = 2, a = 0.015) => lumpy(new THREE.BoxGeometry(w, h, d, 8, 8, 8).toNonIndexed(), a, seed);
const metal = () => new THREE.MeshStandardMaterial({ color: '#c9ccd4', metalness: 0.8, roughness: 0.35 });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };

export function buildKitchen(scene) {
  backdrop(scene, PAL.mint);
  const g = new THREE.Group(); scene.add(g);
  g.add(mesh(box(2.9, 0.9, 1.5, 3), clay(PAL.wood, { seed: 3 }), 0, 0.45, 0));
  g.add(mesh(box(3.0, 0.1, 1.6, 4), clay(PAL.cream, { seed: 4, dents: 0.6 }), 0, 0.95, 0));
  g.add(mesh(box(3.0, 1.1, 0.1, 5), clay('#f3b49a', { seed: 5, dents: 0.4, repeat: 3 }), 0, 1.55, -0.85));
  // wall socket: a cream plate with two dark holes
  g.add(mesh(box(0.2, 0.2, 0.04, 6), clay(PAL.cream, { seed: 6 }), SOCKET[0], SOCKET[1], -0.78));
  [-0.035, 0.035].forEach((dx) => g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12).rotateX(Math.PI / 2), clay(PAL.ink, { dents: 0 }), SOCKET[0] + dx, SOCKET[1], -0.755)));
  // a butter dish on the left: a small handmade prop
  g.add(mesh(lumpy(new THREE.CylinderGeometry(0.2, 0.17, 0.04, 28, 2), 0.04, 7), clay(PAL.sky, { seed: 7 }), -0.95, 1.02, 0.1));
  g.add(mesh(box(0.16, 0.07, 0.1, 8, 0.05), clay(PAL.butter, { seed: 8 }), -0.95, 1.075, 0.1));
  return g;
}

// a tension spring of the given length (closed coils when short), cached per length
const springs = new Map();
class Helix extends THREE.Curve {
  constructor(len) { super(); this.len = len; }
  getPoint(u, v = new THREE.Vector3()) { const a = u * 9 * Math.PI * 2; return v.set(0.032 * Math.cos(a), -u * this.len, 0.032 * Math.sin(a)); }
}
export function springGeo(len) {
  const k = Math.round(len * 200); if (!springs.has(k)) springs.set(k, new THREE.TubeGeometry(new Helix(k / 200), 180, 0.007, 6));
  return springs.get(k);
}

export function buildToaster(scene) {
  const t = new THREE.Group(); t.position.set(...TOASTER); scene.add(t);
  const shell = clay(PAL.butter, { seed: 31 });
  const body = mesh(box(0.9, 0.54, 0.5, 31, 0.02), shell, 0, 0.31, 0); t.add(body);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b], i) => t.add(mesh(lumpy(new THREE.SphereGeometry(0.045, 14, 10), 0.08, 32 + i), clay(PAL.choco, { seed: 32 + i }), a * 0.36, 0.035, b * 0.18)));
  const slotMat = clay('#4a3530', { dents: 0 }); slotMat.emissive.set('#ff4a1c'); slotMat.emissiveIntensity = 0;
  [-0.1, 0.1].forEach((z) => t.add(mesh(new THREE.BoxGeometry(0.5, 0.02, 0.075), slotMat, -0.15, 0.6, z)));
  t.add(mesh(new THREE.BoxGeometry(0.012, 0.36, 0.035), clay('#4a3530', { dents: 0 }), 0.452, 0.31, 0));   // lever slot
  // carriage: lever knob, arm through the slot, metal plate over the magnet, bars under the bread
  const carriage = new THREE.Group(); t.add(carriage);
  carriage.add(mesh(box(0.11, 0.05, 0.13, 36, 0.05), clay(PAL.choco, { seed: 36 }), 0.5, 0, 0));
  const m = metal();
  carriage.add(mesh(new THREE.BoxGeometry(0.2, 0.025, 0.03), m, 0.36, 0, 0));
  carriage.add(mesh(new THREE.BoxGeometry(0.1, 0.07, 0.08), m, 0.36, -0.05, 0));
  carriage.add(mesh(new THREE.BoxGeometry(0.2, 0.02, 0.03), m, 0.2, -0.01, 0));
  carriage.add(mesh(new THREE.BoxGeometry(0.03, 0.015, 0.24), m, 0.1, -0.02, 0));
  [-0.1, 0.1].forEach((z) => carriage.add(mesh(new THREE.BoxGeometry(0.5, 0.015, 0.05), m, -0.15, -0.02, z)));
  // bread: rust-brown crust with crumb faces that toast golden
  const crust = clay('#a5552c', { seed: 40 }), crumb = clay('#ecc995', { seed: 41, dents: 0.6 }), bread = [];
  [-0.1, 0.1].forEach((z, i) => { const s = new THREE.Group(); s.position.set(-0.15, 0, z);
    s.add(mesh(box(0.46, 0.42, 0.06, 42 + i, 0.03), crust));
    [-1, 1].forEach((side) => s.add(mesh(box(0.4, 0.36, 0.01, 44 + i, 0.02), crumb, 0, -0.01, side * 0.031)));
    t.add(s); bread.push(s); });
  // spring hangs from a mount under the lid down to the carriage arm
  t.add(mesh(new THREE.BoxGeometry(0.08, 0.02, 0.05), m, 0.36, 0.535, 0));
  const spring = mesh(springGeo(0.3), m, 0.36, 0.53, 0); t.add(spring);
  // red magnet under the plate, with a blue glow halo when powered
  const magMat = clay(PAL.tomato, { seed: 50 }); magMat.emissive.set('#4aa8ff'); magMat.emissiveIntensity = 0;
  t.add(mesh(box(0.13, 0.04, 0.1, 50, 0.04), magMat, 0.36, 0.055, 0));
  const halo = mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), 0.36, 0.06, 0);
  halo.scale.set(1, 0.55, 0.8); halo.userData.noSolid = true; t.add(halo);
  // heating wires along both slots
  const wireMat = clay('#7a5a4a', { dents: 0 }); wireMat.emissive.set('#ff3a12'); wireMat.emissiveIntensity = 0;
  for (const z of [-0.145, -0.055, 0.055, 0.145]) for (const y of [0.14, 0.26, 0.38, 0.5]) t.add(mesh(new THREE.BoxGeometry(0.5, 0.024, 0.024), wireMat, -0.15, y, z));
  const glow = new THREE.PointLight('#ff6a2a', 0, 1.4, 2); glow.position.set(-0.15, 0.72, 0.05); t.add(glow);
  // timer: a small box with a round dial, a ring of 12 lights and a ticking pointer; in front of the wires (z 0.145) so they glow behind it
  t.add(mesh(box(0.14, 0.14, 0.06, 55, 0.03), clay(PAL.choco, { seed: 55 }), 0.2, 0.22, 0.18));
  t.add(mesh(lumpy(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 28, 1), 0.03, 56).rotateX(Math.PI / 2), clay(PAL.cream, { seed: 56 }), 0.2, 0.22, 0.22));
  const beads = [];
  for (let i = 0; i < 12; i++) { const a = Math.PI / 2 - (i / 12) * Math.PI * 2, bm = clay('#8a6a3a', { dents: 0 }); bm.emissive.set('#ffb52e'); bm.emissiveIntensity = 0;
    const b = mesh(new THREE.SphereGeometry(0.009, 10, 8), bm, 0.2 + 0.044 * Math.cos(a), 0.22 + 0.044 * Math.sin(a), 0.231); t.add(b); beads.push(b); }
  const pointer = new THREE.Group(); pointer.position.set(0.2, 0.22, 0.233); t.add(pointer);
  pointer.add(mesh(new THREE.BoxGeometry(0.008, 0.036, 0.006), clay(PAL.tomato, { dents: 0 }), 0, 0.016, 0));
  shell.transparent = true;   // set once: toggling .transparent later needs a shader recompile
  return { group: t, body, shell, carriage, bread, crust, crumb, spring, magMat, halo, wireMat, slotMat, glow, beads, pointer };
}

// plug with two metal prongs pointing at the wall (-z) and a cord back to the toaster (rebuilt when the plug moves)
export function buildPlug(scene) {
  const plug = new THREE.Group(); scene.add(plug);
  plug.add(mesh(box(0.12, 0.1, 0.14, 60, 0.04), clay(PAL.choco, { seed: 60 })));
  [-0.035, 0.035].forEach((dx) => plug.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 10).rotateX(Math.PI / 2), metal(), dx, 0, -0.11)));
  const cord = new THREE.Mesh(new THREE.BufferGeometry(), clay(PAL.choco, { seed: 61, dents: 0.3 })); cord.userData.noSolid = true; scene.add(cord);
  let last = '';
  const place = (p) => {
    plug.position.set(...p); const key = p.map((v) => v.toFixed(3)).join();
    if (key === last) return; last = key;
    const back = new THREE.Vector3(p[0], p[1], p[2] + 0.07);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.3, 1.1, -0.27), new THREE.Vector3(0.42, 1.02, -0.5),
      new THREE.Vector3((0.42 + back.x) / 2 + 0.05, 1.02, -0.45), new THREE.Vector3(back.x, Math.max(1.03, back.y - 0.05), back.z + 0.1), back]);
    cord.geometry.dispose(); cord.geometry = new THREE.TubeGeometry(curve, 48, 0.018, 8);
  };
  return { plug, cord, place };
}

// a child's hand (palm down, fingers toward -x) and a sleeve up to the shoulder; the group origin is under the fingertips
export function buildHand(scene) {
  const hand = new THREE.Group(); scene.add(hand);
  const skin = clay(PAL.skin, { seed: 70 });
  [-0.054, -0.018, 0.018, 0.054].forEach((z, i) => { const f = mesh(lumpy(new THREE.CapsuleGeometry(0.017, 0.06, 6, 10), 0.05, 71 + i), skin, 0.035, 0.018, z); f.rotation.z = Math.PI / 2; hand.add(f); });
  const palm = mesh(lumpy(new THREE.SphereGeometry(0.07, 20, 14), 0.05, 76), skin, 0.12, 0.035, 0); palm.scale.set(1.1, 0.55, 1); hand.add(palm);
  const thumb = mesh(lumpy(new THREE.CapsuleGeometry(0.018, 0.05, 6, 10), 0.05, 77), skin, 0.09, 0.022, 0.078); thumb.rotation.set(Math.PI / 2, 0.6, 0); hand.add(thumb);
  const arm = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.055, 0.048, 1, 16, 6), 0.03, 78), clay(PAL.plum, { seed: 78 })); scene.add(arm);
  const up = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(...SHOULDER), w = new THREE.Vector3(), d = new THREE.Vector3();
  const place = (p) => {
    hand.position.set(...p); w.set(p[0] + 0.19, p[1] + 0.04, p[2]); d.subVectors(S, w);
    arm.position.copy(w).addScaledVector(d, 0.5); arm.scale.set(1, d.length(), 1); arm.quaternion.setFromUnitVectors(up, d.normalize());
  };
  return { hand, arm, place };
}
