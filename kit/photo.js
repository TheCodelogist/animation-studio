// Photo look for painted-world scenes with real 3D people (kit/people.js): image-based light, one warm key with soft shadows,
// a cool rim, a real lens (depth of field + anti-aliasing from many samples per frame) and a neutral film curve.
//
//   plan = { world: 'painted', frames, camera, captions, async build(ctx) {
//     const photo = await createPhoto(ctx, { background: '#1d3b40', env: 0.75, key: [-1.9, 3.1, 2.6], keyColor: '#fff2e2', keyPower: 3,
//                                            target: [0, 1, 0], area: 1.8, rim: 2.2, exposure: 1.12, aperture: 0.008 });
//     plan.render = photo.render;                       // required: the photo look draws the final picture
//     ... return [props, person, photo]; } }            // photo last
//   key / target: where the key light stands and points; area: half size in metres of the zone with shadows (keep it tight: 1.5-4)
//   photo.focusOn(object)      a prop the lens may focus on. People's heads are added by createPerson({ photo }). The lens focuses by itself on
//                              whatever listed thing is nearest the middle of the frame (its depth, smoothly shared between several).
//   aperture                   0.004 wide shots, 0.008 normal, 0.011 close-ups; 0 = everything sharp. photo.aperture may be changed per frame.
//   await photoMaterial(kind, { color, repeat: [x, y], roughness })   real scanned surfaces (CC0), tinted by color.
//     kinds: wood (dark planks) plaster tiles parquet oak linen brick concrete corrugated asphalt cobble gravel grass rooftiles planks (white boards) paintedwall rug boucle velvet terrazzo marble woodpanels cedar pavement checker stucco leather facade.
//     The files are large base64: never print them
//   roundBox(w, h, d, material, radius = 0.01)   a box with real bevels. Give every visible edge one.
// Use MeshStandardMaterial / MeshPhysicalMaterial for everything; metres everywhere.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
const SAMPLES = 16;
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const vertexShader = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const surfaces = {
  wood: () => import('./photo/wood.js'), plaster: () => import('./photo/plaster.js'), tiles: () => import('./photo/tiles.js'), parquet: () => import('./photo/parquet.js'),
  oak: () => import('./photo/oak.js'), linen: () => import('./photo/linen.js'), brick: () => import('./photo/brick.js'), concrete: () => import('./photo/concrete.js'),
  corrugated: () => import('./photo/corrugated.js'), asphalt: () => import('./photo/asphalt.js'), cobble: () => import('./photo/cobble.js'), gravel: () => import('./photo/gravel.js'),
  grass: () => import('./photo/grass.js'), rooftiles: () => import('./photo/rooftiles.js'),
  planks: () => import('./photo/planks.js'), paintedwall: () => import('./photo/paintedwall.js'), rug: () => import('./photo/rug.js'), boucle: () => import('./photo/boucle.js'), velvet: () => import('./photo/velvet.js'), terrazzo: () => import('./photo/terrazzo.js'), marble: () => import('./photo/marble.js'), woodpanels: () => import('./photo/woodpanels.js'), cedar: () => import('./photo/cedar.js'), pavement: () => import('./photo/pavement.js'), checker: () => import('./photo/checker.js'), stucco: () => import('./photo/stucco.js'), leather: () => import('./photo/leather.js'), facade: () => import('./photo/facade.js'),
};
export async function photoMaterial(kind, { color = '#ffffff', repeat = [1, 1], ...rest } = {}) {
  if (!surfaces[kind]) throw new Error(`photoMaterial "${kind}" (have: ${Object.keys(surfaces).join(', ')})`);
  const src = (await surfaces[kind]()).default, maps = {};
  for (const [slot, url] of Object.entries(src)) {
    const t = maps[slot] = await new THREE.TextureLoader().loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
    if (slot === 'map') t.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshStandardMaterial({ color, ...maps, ...rest });
}

export function roundBox(w, h, d, material, radius = 0.01) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2, h / 2, d / 2)), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export async function createPhoto({ scene, renderer }, { background = '#1d3b40', env = 0.75, key = [-1.9, 3.1, 2.6], keyColor = '#fff2e2', keyPower = 3,
  target = [0, 1, 0], area = 1.8, rim = 2.2, exposure = 1.12, aperture = 0.008 } = {}) {
  const hdr = new HDRLoader().parse(bytes((await import('./photo/loft.js')).default));
  const sky = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type);
  sky.mapping = THREE.EquirectangularReflectionMapping; sky.minFilter = sky.magFilter = THREE.LinearFilter; sky.flipY = true; sky.needsUpdate = true;
  scene.environment = sky; scene.environmentIntensity = env; scene.background = new THREE.Color(background);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const sun = new THREE.DirectionalLight(keyColor, keyPower), back = new THREE.DirectionalLight('#9fe6ff', rim), at = new THREE.Vector3(...target);
  sun.position.set(...key); sun.target.position.copy(at); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.1, far: sun.position.distanceTo(at) + area * 3 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 5;
  back.position.set(at.x * 2 - key[0], key[1] * 0.8, at.z * 2 - key[2] * 0.8); back.target.position.copy(at);
  scene.add(sun, sun.target, back, back.target);

  const size = renderer.getDrawingBufferSize(new THREE.Vector2()), rt = (type, depth) => new THREE.WebGLRenderTarget(size.x, size.y, { type, depthBuffer: depth });
  const one = rt(THREE.HalfFloatType, true), sum = rt(THREE.FloatType, false);
  const add = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture } }, vertexShader, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    fragmentShader: `uniform sampler2D t; varying vec2 v; void main() { gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(12.0)) / ${SAMPLES}.0, 1.0); }` }));
  const develop = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture } }, vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; varying vec2 v; void main() { vec2 d = v - 0.5; gl_FragColor = vec4(texture2D(t, v).rgb * (1.0 - 0.45 * dot(d, d)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));

  const focus = [], p = new THREE.Vector3(), eye = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // depth of what sits nearest the middle of the frame; several candidates share it smoothly, so the focus never jumps
  const focusDepth = (camera) => {
    let total = 0, depth = 0, best = Infinity, list = [];
    for (const o of focus) { if (!shown(o)) continue; o.getWorldPosition(p).applyMatrix4(camera.matrixWorldInverse); if (p.z > -0.1) continue;
      const off = Math.hypot(p.x, p.y) / -p.z; best = Math.min(best, off); list.push([off, -p.z]); }
    for (const [off, d] of list) { const w = Math.exp(-(((off - best) / 0.05) ** 2)); total += w; depth += w * d; }
    return total ? depth / total : 0;
  };
  const photo = { aperture, exposure, focusOn(o) { focus.push(o); return o; }, update() {},
    render(r, s, camera) {
      const depth = focusDepth(camera), lens = depth ? photo.aperture : 0, view = camera.projectionMatrix.clone(), tone = r.toneMapping, gain = r.toneMappingExposure, clear = r.autoClear;
      eye.copy(camera.position); camera.matrixWorld.extractBasis(X, Y, Z);
      r.shadowMap.needsUpdate = true; r.toneMapping = THREE.NoToneMapping;
      r.setRenderTarget(sum); r.setClearColor(0, 1); r.clear();
      for (let i = 1; i <= SAMPLES; i++) {
        const rad = Math.sqrt(halton(i, 2)) * lens, a = 2 * Math.PI * halton(i, 3), dx = Math.cos(a) * rad, dy = Math.sin(a) * rad, m = camera.projectionMatrix.copy(view).elements;
        camera.position.copy(eye).addScaledVector(X, dx).addScaledVector(Y, dy); camera.updateMatrixWorld(true);
        // shift the picture so the focus plane stays put while the lens point moves; plus a sub-pixel jitter
        if (depth) { m[8] -= dx / depth * m[0]; m[9] -= dy / depth * m[5]; }
        m[8] += (2 * halton(i, 5) - 1) / size.x; m[9] += (2 * halton(i, 7) - 1) / size.y;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        r.setRenderTarget(one); r.autoClear = true; r.render(s, camera);
        r.setRenderTarget(sum); r.autoClear = false; add.render(r);
      }
      camera.position.copy(eye); camera.updateMatrixWorld(true); camera.projectionMatrix.copy(view); camera.projectionMatrixInverse.copy(view).invert();
      r.setRenderTarget(null); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = photo.exposure;
      develop.render(r); r.toneMapping = tone; r.toneMappingExposure = gain; r.autoClear = clear;
    } };
  return photo;
}
