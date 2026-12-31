// Export only. The stage supplies events validated by directionMeta, in scene frames.
// Capture the later sample first so the overlay, captions and final pose are exact.
// Both seeks go through the normal voice warp and saved camera holds.
export function shutter(draw, capture, combine, frames) {
  return t => {
    const later = t + 1 / 90;
    if (later > (frames - 1) / 30) return draw(t);
    draw(later);
    capture();
    draw(t);
    combine();
  };
}

// Resolve names once. Follow the most recently started visible action, holding
// its subject through a gap and easing between live positions on a handover.
function subjectTracker(scene, events) {
  const names = new Map(events.map(e => [e.target ?? e.subject, null]));
  scene.traverse(o => {
    if (names.get(o.name) === null) names.set(o.name, o);
  });
  const cues = events.map(e => ({ from: e.from, to: e.to, object: names.get(e.target ?? e.subject) }))
    .filter(e => e.object).sort((a, b) => a.from - b.from);
  return (frame, point) => {
    let current, previous, active;
    for (const cue of cues) {
      if (cue.from > frame && current) break;
      let o = cue.object;
      while (o && o.visible) o = o.parent;
      if (o) continue;
      previous = current;
      current = cue;
      if (frame >= cue.from && frame < cue.to + 1) active = cue;
    }
    if (!current) return false;
    // A shorter action can finish while a longer one is still in progress.
    if (active && active !== current) {
      current = active;
      previous = null;
    }
    current.object.getWorldPosition(point);
    if (previous && frame < current.from + 6) {
      const u = (frame - current.from) / 6;
      point.lerp(previous.object.getWorldPosition(point.clone()), 1 - u * u * (3 - 2 * u));
    }
    return [point.x, point.y, point.z].every(Number.isFinite);
  };
}

// Work on the finished sRGB picture, including any custom style pass. A single
// half-size mip chain carries soft colour in RGB and highlight coverage in A.
const vertexShader = `
  varying vec2 v;
  void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const reduce = `
  varying vec2 v;
  uniform sampler2D picture;
  void main() {
    vec3 c = texture2D(picture, v).rgb;
    float y = dot(c, vec3(.2126, .7152, .0722));
    gl_FragColor = vec4(c, smoothstep(.77, .98, y));
  }`;

const finish = `
  varying vec2 v;
  uniform sampler2D picture, soft, zMap;
  uniform float nearPlane, farPlane, focus, seed, scale;
  float distanceAt(vec2 p) {
    float z = texture2D(zMap, p).r;
    return nearPlane * farPlane / (farPlane - z * (farPlane - nearPlane));
  }
  void main() {
    vec3 c = texture2D(picture, v).rgb;
    float plane = focus > 0. ? focus : distanceAt(vec2(.5));
    float blur = plane >= farPlane * .99 ? 0. : smoothstep(.06, .75, abs(1. - plane / distanceAt(v)));
    float level = log2(scale);
    vec3 lens = textureLod(soft, v, level + 2. * blur).rgb;
    c = mix(c, lens, blur * .9);
    vec4 glow = mix(textureLod(soft, v, level + 2.), textureLod(soft, v, level + 4.), .6);
    c += .16 * glow.a * glow.rgb * (1. - c);
    vec2 d = v - .5;
    c *= 1. - .14 * smoothstep(.055, .5, dot(d,d));
    vec2 pixel = gl_FragCoord.xy + vec2(13., 31.) * seed;
    float grain = fract(52.982 * fract(dot(pixel, vec2(.06711, .00584))));
    gl_FragColor = vec4(c + (grain - .5) * .019, 1.);
  }`;

export function createCinema({ THREE, renderer, scene, camera, lit }, events) {
  const { width, height } = renderer.domElement;
  const halfW = Math.ceil(width / 2), halfH = Math.ceil(height / 2);
  const picture = new THREE.FramebufferTexture(width, height);
  picture.minFilter = picture.magFilter = THREE.LinearFilter;
  const soft = new THREE.WebGLRenderTarget(halfW, halfH, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  // Lit already resolves depth. Painted scenes and style composers draw to
  // the canvas, so collect their geometry depth separately at half resolution.
  const depth = lit ? null : new THREE.WebGLRenderTarget(halfW, halfH, {
    depthTexture: new THREE.DepthTexture(halfW, halfH, THREE.UnsignedIntType),
  });
  const depthMaterial = new THREE.MeshDepthMaterial({ colorWrite: false });
  const uniforms = {
    picture: { value: picture }, soft: { value: soft.texture },
    zMap: { value: lit ? lit.depthTexture : depth.depthTexture },
    nearPlane: { value: 0 }, farPlane: { value: 0 }, focus: { value: 0 },
    scale: { value: Math.min(width, height) / 1080 }, seed: { value: 0 },
  };
  const quad = fragmentShader => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    mesh.frustumCulled = false;
    return mesh;
  };
  const downsample = quad(reduce), lens = quad(finish), screen = new THREE.Camera();
  const track = subjectTracker(scene, events);
  const key = new THREE.SpotLight(0xffebd7, 0, 0, .52, .85, 2);
  scene.add(key, key.target);
  const point = new THREE.Vector3(), local = new THREE.Vector3();

  function prepare(frame) {
    uniforms.seed.value = Math.floor(frame + 1e-6) % 1024;
    uniforms.nearPlane.value = camera.near;
    uniforms.farPlane.value = camera.far;
    uniforms.focus.value = key.intensity = 0;
    if (!track(frame, point)) return;
    camera.updateMatrixWorld();
    const z = -local.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
    if (!(z > camera.near && z < camera.far)) return;
    local.applyMatrix4(camera.projectionMatrix);
    if (!(Math.abs(local.x) <= 1.1 && Math.abs(local.y) <= 1.1)) return;
    uniforms.focus.value = z;
    const reach = Math.max(.2, z * .65);
    key.position.set(-.6, .55, .7).normalize().applyQuaternion(camera.quaternion).multiplyScalar(reach).add(point);
    key.target.position.copy(point);
    key.intensity = .85 * reach * reach; // compensate for inverse-square falloff
  }

  function apply() {
    renderer.setRenderTarget(null);
    renderer.copyFramebufferToTexture(picture);
    if (depth) {
      const material = scene.overrideMaterial, background = scene.background, shadows = renderer.shadowMap.enabled;
      try {
        scene.overrideMaterial = depthMaterial;
        scene.background = null;
        renderer.shadowMap.enabled = false;
        renderer.setRenderTarget(depth);
        renderer.clearDepth();
        renderer.render(scene, camera);
      } finally {
        scene.overrideMaterial = material;
        scene.background = background;
        renderer.shadowMap.enabled = shadows;
        renderer.setRenderTarget(null);
      }
    }
    renderer.setRenderTarget(soft);
    renderer.render(downsample, screen);
    renderer.setRenderTarget(null);
    renderer.render(lens, screen);
  }

  return { prepare, apply, shutter };
}
