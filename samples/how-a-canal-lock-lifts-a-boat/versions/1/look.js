// Clean-line comic look: flat MeshBasic colours + one constant 3 px black line from an edge pass on
// object id, view normal and depth. Shadow shapes set userData.edgeAs = the mesh they lie on, so they get no outline.
import * as THREE from 'three';
import { S } from 'kit/scale.js';

export const INK = '#1d1a18';

export function createInk(renderer, W, H) {
  const w = W * S, h = H * S, opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const rtC = new THREE.WebGLRenderTarget(w, h, { ...opt, depthTexture: new THREE.DepthTexture(w, h) });
  const rtN = new THREE.WebGLRenderTarget(w, h, opt);
  const idVert = 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const idFrag = 'uniform float id; varying vec3 vN; void main(){ gl_FragColor = vec4(normalize(vN) * .5 + .5, id); }';
  let next = 0;
  // shortcut: ids wrap after 254 meshes (8-bit alpha); two touching meshes sharing an id would lose their line - use a float target if the set grows past that
  const idOf = (o) => { const src = o.userData.edgeAs ?? o; if (src.userData.inkId == null) src.userData.inkId = 1 + (next++ % 254); return src.userData.inkId; };
  const mats = new Map();
  const idMat = (o) => { let m = mats.get(o); if (!m) { m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { id: { value: idOf(o) / 255 } }, vertexShader: idVert, fragmentShader: idFrag }); mats.set(o, m); } return m; };

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tC: { value: rtC.texture }, tN: { value: rtN.texture }, tD: { value: rtC.depthTexture }, px: { value: new THREE.Vector2(S / w, S / h) },
      cn: { value: 0.1 }, cf: { value: 1000 }, ink: { value: new THREE.Color(INK) } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tC, tN, tD; uniform vec2 px; uniform float cn, cf; uniform vec3 ink; varying vec2 v;
      float iw(vec2 uv){ float z = texture2D(tD, uv).x * 2. - 1.; return (cf + cn - z * (cf - cn)) / (2. * cn * cf); }   // 1 / view depth: affine on a plane
      float edge(vec2 o){
        vec4 c = texture2D(tN, v), a = texture2D(tN, v + 2. * o), b = texture2D(tN, v - o);   // taps at +2 / -1 px: a 3 px line
        if (abs(a.a - c.a) > .002 || abs(b.a - c.a) > .002) return 1.;
        if (c.a < .002) return 0.;
        vec3 n = c.rgb * 2. - 1.;
        if (dot(a.rgb * 2. - 1., n) < .8 || dot(b.rgb * 2. - 1., n) < .8) return 1.;
        float wc = iw(v);
        return abs(iw(v + 2. * o) + 2. * iw(v - o) - 3. * wc) > .06 * wc ? 1. : 0.;
      }
      void main(){
        float e = max(max(edge(vec2(px.x, 0.)), edge(vec2(0., px.y))), max(edge(px), edge(vec2(px.x, -px.y))));
        gl_FragColor = vec4(mix(texture2D(tC, v).rgb, ink, e), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  quad.frustumCulled = false;
  const qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qScene.add(quad);
  const cc = new THREE.Color();

  // views: null = the full frame; or [{ y, h (fractions of the height, from the bottom), before() }] = comic panels that
  // each show the middle half of the camera's picture
  function render(scene, camera, views = null) {
    for (const vw of views ?? [{ y: 0, h: 1 }]) {
      vw.before?.();
      if (views) camera.setViewOffset(W, H, 0, H * 0.25, W, H * 0.5);
      for (const rt of [rtC, rtN]) { rt.viewport.set(0, Math.round(vw.y * h), w, Math.round(vw.h * h)); rt.scissor.copy(rt.viewport); rt.scissorTest = true; }
      renderer.setRenderTarget(rtC); renderer.clear(); renderer.render(scene, camera);
      const swap = []; scene.traverse((o) => { if (o.isMesh) { swap.push([o, o.material]); o.material = idMat(o); } });
      const bg = scene.background, ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
      scene.background = null; renderer.setClearColor(0x808080, 0);
      renderer.setRenderTarget(rtN); renderer.clear(); renderer.render(scene, camera);
      for (const [o, m] of swap) o.material = m;
      scene.background = bg; renderer.setClearColor(cc, ca);
      if (views) camera.clearViewOffset();
    }
    quad.material.uniforms.cn.value = camera.near; quad.material.uniforms.cf.value = camera.far;
    renderer.setRenderTarget(null); renderer.render(qScene, qCam);
  }
  return { render };
}

const FONT = (px) => `bold ${px}px "Comic Sans MS", "Chalkboard SE", "Comic Neue", "Marker Felt", cursive`;
// hand-lettered caption box: cream fill, one 3 px ink line, caps
export function captionBox(g, text, x, y, size = 46) {
  g.save(); g.font = FONT(size); g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(text).width + size * 0.9, th = size * 1.45;
  g.fillStyle = '#fbf6e6'; g.fillRect(x - tw / 2, y - th / 2, tw, th);
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x - tw / 2, y - th / 2, tw, th);
  g.fillStyle = INK; g.fillText(text, x, y + size * 0.05); g.restore();
}
export function letters(g, text, x, y, size) {
  g.save(); g.font = FONT(size); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = '#fbf6e6'; g.strokeText(text, x, y); g.fillStyle = INK; g.fillText(text, x, y); g.restore();
}
// split panel: cream gutter round the frame and between the two panels, each panel edged with one ink line
export function gutters(g, W, H, gap = 16) {
  g.save(); g.fillStyle = '#fbf6e6';
  g.fillRect(0, 0, W, gap); g.fillRect(0, H - gap, W, gap); g.fillRect(0, 0, gap, H); g.fillRect(W - gap, 0, gap, H); g.fillRect(0, H / 2 - gap, W, 2 * gap);
  g.strokeStyle = INK; g.lineWidth = 3;
  g.strokeRect(gap, gap, W - 2 * gap, H / 2 - 2 * gap); g.strokeRect(gap, H / 2 + gap, W - 2 * gap, H / 2 - 2 * gap); g.restore();
}
