// A real place all around: a 360 degree photograph (Poly Haven, CC0) whose ground lies flat under your set, so the horizon, hills and sky are real.
// NEVER open kit/panorama/*.js: each is up to 3 MB of base64.
//
//   import alps from 'kit/panorama/alps.js';
//   const land = await createPanorama(alps, { turn: 90, height: 1.7 });   set.add(land);     // units = metres, ground on y = 0
//   turn: degrees, chooses what is behind the set    bright: 1 = as photographed    shadow: how dark things on the ground shade it
//   Keep the camera within about 4 m of the middle and between 0.5 and 3 m high: the photo was taken from there. Look towards the horizon.
//   Put real things on the first 3-15 m (kit/models.js: tree, grasstall, fence, boulder), they hide where the photo is soft.
//   Seen through a window: createPanorama(suburb, { ground: false }) is only the picture, far away.
// PLACES  alps (green plain, mountains)  flowerfields (yellow fields, dirt road, hills)  countryroad (road, fields, clouds)
//         suburb (garden, houses)  business (road, low halls: outside a data center)
import * as THREE from 'three';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';

export async function createPanorama(place, { turn = 0, height = 1.7, radius = 120, bright = 1, shadow = 0.45, ground = true } = {}) {
  const map = await new THREE.TextureLoader().loadAsync(place.url); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
  const group = new THREE.Group(); group.name = place.id;
  const sky = ground ? new GroundedSkybox(map, height, radius, 128) : new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 48).scale(1, 1, -1), new THREE.MeshBasicMaterial({ map }));
  sky.position.y = ground ? height : 0; sky.rotation.y = turn * Math.PI / 180; sky.material.color.setScalar(bright); sky.material.fog = false; sky.castShadow = false; group.add(sky);
  if (ground) { const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.5, 64), new THREE.ShadowMaterial({ opacity: shadow })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.004; floor.receiveShadow = true; group.add(floor); }
  return group;
}
