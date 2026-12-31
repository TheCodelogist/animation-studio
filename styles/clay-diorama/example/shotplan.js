// Clay diorama style example: 3 shots of "the kettle switched itself off".
//   shot 1 "This kettle just switched itself off."  wide tabletop kitchen, a clay figure next to the kettle; the light goes off
//   shot 2 "The water is boiling."                   close on the kettle, clay steam puffs rise in stop-motion steps
//   shot 3 "A tiny metal disc inside just clicked."  cutaway: the body turns see-through, the disc flips; slow push-in
// Look: plasticine everywhere (clay()), warm key light with soft shadows (lightDiorama), paper sweep, tilt-shift (plan.render),
// props and the figure animate on stepped(t) at 12 fps, the camera moves smoothly.
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { PAL, clay, lumpy, lightDiorama, tiltShift, stepped } from 'styles/clay-diorama/clay.js';
import { WORDS } from './words.js';
import { buildKitchen, buildKettle, KETTLE } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 0.6, maxWords: 3, maxChars: 14 });
const F = caps.frames, W = (w, n = 0) => wordFrame(caps, w, n);
const S2 = W('water') - 6, S3 = W('tiny') - 8, OFF = W('off.'), CLICK = W('clicked.');
const ease = (x) => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));

const K = KETTLE;
const cam = cameraPath({ pos: [-1.6, 2.4, 6.2], look: [-0.2, 1.3, 0], fov: 40 }).key(S2 - 1, { pos: [-0.9, 2.3, 5.6], look: [-0.1, 1.3, 0], fov: 38 });
// a 9:16 frame is narrow: keep the hero prop at 2-3 m so it fills about half the width, not all of it
cam.dissolve(8, { pos: [K[0] + 1.1, K[1] + 0.9, K[2] + 2.8], look: [K[0] + 0.15, K[1] + 0.55, K[2]], fov: 32 }).key(S3 - 1, { pos: [K[0] + 0.9, K[1] + 0.85, K[2] + 2.5], look: [K[0] + 0.15, K[1] + 0.55, K[2]], fov: 32 });
cam.dissolve(8, { pos: [K[0] - 0.4, K[1] + 0.75, K[2] + 2.8], look: [K[0], K[1] + 0.2, K[2]], fov: 30 }).key(F - 1, { pos: [K[0] - 0.3, K[1] + 0.65, K[2] + 2.3], look: [K[0], K[1] + 0.18, K[2]], fov: 30 });

function figure() {   // a simple clay person: one silhouette (round body, big head, tiny arms)
  const g = new THREE.Group();
  const body = new THREE.Mesh(lumpy(new THREE.CapsuleGeometry(0.22, 0.4, 8, 20), 0.04, 41), clay(PAL.tomato, { seed: 41 })); body.position.y = 0.5;
  const head = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.22, 24, 18), 0.04, 42), clay(PAL.skin, { seed: 42 })); head.position.y = 1.05;
  const hair = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.23, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), 0.06, 43), clay(PAL.choco, { seed: 43 })); hair.position.y = 1.07;
  const eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), clay(PAL.ink, { dents: 0 })); e.position.set(0.07 * s, 1.08, 0.2); return e; });
  const arm = new THREE.Group(); arm.position.set(0.24, 0.72, 0);
  const a = new THREE.Mesh(lumpy(new THREE.CapsuleGeometry(0.06, 0.32, 6, 12), 0.05, 44), clay(PAL.tomato, { seed: 44 })); a.position.y = -0.18; arm.add(a);
  g.add(body, head, hair, ...eyes, arm);
  return { g, arm, head };
}

let kettle, person, puffs = [], disc, shell;
export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps,
  async build(ctx) {
    const { scene } = ctx;
    buildKitchen(scene);
    kettle = buildKettle(); scene.add(kettle.group);
    person = figure(); person.g.position.set(-0.75, 1.0, 0.25); person.g.rotation.y = 0.6; scene.add(person.g);
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.06, 14, 10), 0.15, 50 + i), clay('#ffffff', { seed: 50 + i, dents: 0.5 }));
      p.userData.noSolid = true; scene.add(p); puffs.push(p); }
    // the cutaway part: a bimetal disc under the base, shown when the body turns see-through
    disc = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24, 1), 0.02, 60), new THREE.MeshStandardMaterial({ color: '#c9ccd4', metalness: 0.8, roughness: 0.3 }));
    disc.position.set(K[0], K[1] + 0.07, K[2]); scene.add(disc);
    shell = kettle.body.material; shell.transparent = true;   // set once: toggling .transparent later needs a shader recompile
    lightDiorama(ctx, { keyDir: [-3, 6, 4], size: 4 });   // after everything is added: every mesh casts and receives shadows
    plan.render = tiltShift(ctx, { focus: 0.45, amount: 2.4 });
    return [{
      update(t, f) {
        const st = stepped(t) * 30;   // stop-motion frame
        // shot 1: the figure waves toward the kettle, the power light goes out on "off."
        person.arm.rotation.z = 0.3 + 0.5 * Math.abs(Math.sin(st * 0.12));
        person.head.rotation.z = 0.08 * Math.sin(st * 0.05);
        kettle.light.material.emissiveIntensity = f < OFF ? 2 : 0;
        kettle.light.material.color.set(f < OFF ? '#ff5a3c' : '#5a2a24');
        // shot 2: steam puffs rise and grow in steps
        puffs.forEach((p, i) => { const u = ((st / 40 + i / puffs.length) % 1);
          p.position.set(K[0] + 0.42 + u * 0.25, K[1] + 0.55 + u * 0.9, K[2] + Math.sin(i * 2) * 0.05); p.scale.setScalar(0.6 + u * 1.4); p.visible = f < S3 + 10; });
        // shot 3: the body goes see-through, the disc snaps from domed to dished on "clicked."
        const see = ease((f - S3) / 12); shell.opacity = 1 - 0.8 * see; shell.depthWrite = see < 0.5;
        disc.visible = f > S3; disc.position.y = K[1] + 0.1 + (f < CLICK ? 0.012 : 0);   // it snaps down on "clicked." and flashes
        disc.material.emissive.set('#ffcf6b'); disc.material.emissiveIntensity = f >= CLICK && f < CLICK + 8 ? 1.5 : 0;
      },
    }];
  },
};
