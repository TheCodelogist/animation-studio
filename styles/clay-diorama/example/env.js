// Set: a tabletop clay kitchen on a paper sweep. Everything is lumpy plasticine; the counter and the wall are flat slabs
// with a little unevenness, props are rounded. Positions in metres; the kettle sits at KETTLE.
import * as THREE from 'three';
import { PAL, clay, lumpy, backdrop } from 'styles/clay-diorama/clay.js';

export const KETTLE = [0.2, 1.02, 0.1];

const box = (w, h, d, r = 0.06) => lumpy(new THREE.BoxGeometry(w, h, d, 8, 8, 8).toNonIndexed(), 0.015, 2);   // a slab with soft edges
export function buildKitchen(scene) {
  backdrop(scene, '#f1dcc0');
  const g = new THREE.Group(); scene.add(g);
  const counter = new THREE.Mesh(box(4.6, 0.9, 1.6), clay(PAL.teal, { seed: 3 })); counter.position.set(0, 0.45, 0);
  const top = new THREE.Mesh(box(4.8, 0.1, 1.8), clay(PAL.cream, { seed: 4, dents: 0.6 })); top.position.set(0, 0.95, 0);
  const wall = new THREE.Mesh(box(6, 3.2, 0.2), clay('#f6d9a8', { seed: 5, dents: 0.4, repeat: 3 })); wall.position.set(0, 1.6, -1.1);
  const shelf = new THREE.Mesh(box(1.6, 0.08, 0.35), clay(PAL.wood, { seed: 6 })); shelf.position.set(-1.2, 2.1, -0.85);
  g.add(counter, top, wall, shelf);
  // jars on the shelf and a plant: small rounded props read as handmade
  [[-1.7, PAL.tomato], [-1.3, PAL.butter], [-0.9, PAL.mint]].forEach(([x, c], i) => {
    const j = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.11, 0.12, 0.26, 20, 4), 0.06, i + 7), clay(c, { seed: i + 7 })); j.position.set(x, 2.27, -0.82); g.add(j);
  });
  const pot = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.16, 0.12, 0.22, 20, 4), 0.05, 11), clay(PAL.coral, { seed: 11 })); pot.position.set(1.6, 1.11, -0.3);
  const leaves = new THREE.Group(); leaves.position.set(1.6, 1.25, -0.3);
  for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.11, 16, 12), 0.12, 20 + i), clay('#5fae6e', { seed: 20 + i }));
    l.scale.set(0.6, 1.4, 0.4); l.position.set(Math.cos(i * 1.3) * 0.08, 0.1 + (i % 2) * 0.06, Math.sin(i * 1.3) * 0.08); l.rotation.z = Math.cos(i * 1.3) * 0.5; leaves.add(l); }
  g.add(pot, leaves);
  return g;
}

// the hero prop: a round clay kettle with a lid knob, a spout, a handle and a power light on its base
export function buildKettle() {
  const k = new THREE.Group(); k.position.set(...KETTLE);
  const body = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.3, 32, 24), 0.035, 31), clay(PAL.sky, { seed: 31 })); body.scale.set(1, 0.95, 1); body.position.y = 0.3;
  const base = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.3, 0.32, 0.08, 32, 2), 0.02, 32), clay(PAL.navy, { seed: 32 })); base.position.y = 0.04;
  const knob = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.06, 16, 12), 0.08, 33), clay(PAL.navy, { seed: 33 })); knob.position.y = 0.6;
  const spout = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.04, 0.07, 0.26, 16, 3), 0.05, 34), clay(PAL.sky, { seed: 34 }));
  spout.position.set(0.3, 0.38, 0); spout.rotation.z = -1.0;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 12, 24, Math.PI * 1.1), clay(PAL.navy, { seed: 35 }));
  handle.position.set(-0.3, 0.32, 0); handle.rotation.z = Math.PI * 0.45;
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshStandardMaterial({ color: '#ff5a3c', emissive: '#ff3b1f', emissiveIntensity: 2 }));
  light.position.set(0.12, 0.06, 0.28);
  k.add(body, base, knob, spout, handle, light);
  return { group: k, light, body };
}
