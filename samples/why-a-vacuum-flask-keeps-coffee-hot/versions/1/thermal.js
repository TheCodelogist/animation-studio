// Thermal camera look: every material writes a 'heat' value (0..1 = 0..80 °C) into a float target; one post pass blurs it,
// adds bloom on hot spots, a faint edge glow and sensor noise, then maps it through the ironbow palette. The HUD is drawn on the overlay.
import * as THREE from 'three';
import { W, H } from 'kit/stage.js';
import { S } from 'kit/scale.js';

export const TMAX = 80;                                   // heat 1 = 80 °C, heat 0 = 0 °C
export const TIME = { value: 0 };                         // seconds, shared by every material
export const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ironbow: black -> deep purple -> magenta -> orange -> yellow -> white (sRGB bytes)
const STOPS = [[0, 0, 0, 0], [0.12, 20, 4, 60], [0.25, 70, 10, 120], [0.42, 150, 20, 140], [0.58, 220, 60, 70], [0.7, 245, 120, 20], [0.84, 255, 200, 30], [0.95, 255, 245, 170], [1, 255, 255, 255]];
export const PAL = [...Array(256)].map((_, i) => { const x = i / 255; let k = 0; while (STOPS[k + 1][0] < x) k++;
  const a = STOPS[k], b = STOPS[k + 1], u = (x - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((j) => Math.round(a[j] + (b[j] - a[j]) * u)); });

const VS = `varying vec3 vP, vW, vN, vV;
void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `uniform float uH0, uH1, uA, uB, uMottle, uShine, uTime, uSlot; uniform vec3 uAxis, uSlotBox; varying vec3 vP, vW, vN, vV;
void main() {
  if (uSlot > 0.5 && abs(atan(vP.x, vP.z)) < uSlotBox.x && vP.y > uSlotBox.y && vP.y < uSlotBox.z) discard;
  float h = mix(uH0, uH1, smoothstep(uA, uB, dot(vP, uAxis)));
  h += uMottle * (sin(vW.x * 7.0 + uTime * 0.3) * sin(vW.y * 5.0 - uTime * 0.2) + 0.5 * sin(vW.x * 13.0 - vW.y * 9.0 + uTime * 0.15));
  h -= 0.035 * (1.0 - abs(dot(normalize(vN), normalize(vV))));
  if (uShine > 0.0) { float g = pow(0.5 + 0.5 * sin(vW.y * 9.0 + vW.x * 4.0 - uTime * 1.2), 6.0); h = mix(h, 0.42 + 0.5 * g, uShine); }
  gl_FragColor = vec4(h, 0.0, 0.0, 1.0);
}`;
// o: h (constant) | h0 -> h1 along axis between a and b (local coords); mottle; slot [halfAngle, y0, y1] cut out of a lathe; add = additive
export function heatMat(o = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: o.side ?? THREE.FrontSide,
    uniforms: { uH0: { value: o.h0 ?? o.h ?? 0.26 }, uH1: { value: o.h1 ?? o.h ?? 0.26 }, uA: { value: o.a ?? 0 }, uB: { value: o.b ?? 1 },
      uAxis: { value: new THREE.Vector3(...(o.axis ?? [0, 1, 0])) }, uMottle: { value: o.mottle ?? 0 }, uShine: { value: 0 }, uTime: TIME,
      uSlot: { value: o.slot ? 1 : 0 }, uSlotBox: { value: new THREE.Vector3(...(o.slot ?? [0, 0, 0])) } },
    ...(o.add ? { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } : {}) });
}

// additive soft heat blobs (steam, warm air, air molecules); put(i, x, y, z, heat) then flush()
export function cloud(n, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(n), 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: size }, uViewH: { value: H * S } },
    vertexShader: `attribute float aHeat; uniform float uSize, uViewH; varying float vH;
      void main() { vH = aHeat; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * projectionMatrix[1][1] * uViewH * 0.5 / -mv.z; }`,
    fragmentShader: `varying float vH; void main() { vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0; if (r2 > 1.0) discard; gl_FragColor = vec4(vH * exp(-r2 * 3.0), 0.0, 0.0, 1.0); }` }));
  p.frustumCulled = false;
  p.put = (i, x, y, z, h) => { g.attributes.position.setXYZ(i, x, y, z); g.attributes.aHeat.setX(i, h); };
  p.flush = () => { g.attributes.position.needsUpdate = true; g.attributes.aHeat.needsUpdate = true; };
  return p;
}

const POST = `uniform sampler2D tHeat, tPal; uniform vec2 uTexel; uniform float uFrame; varying vec2 vUv;
float h(vec2 o) { return texture2D(tHeat, vUv + o * uTexel).r; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float c = h(vec2(0.0)) * 0.25 + (h(vec2(1.5, 0.0)) + h(vec2(-1.5, 0.0)) + h(vec2(0.0, 1.5)) + h(vec2(0.0, -1.5))) * 0.125
          + (h(vec2(1.5, 1.5)) + h(vec2(-1.5, 1.5)) + h(vec2(1.5, -1.5)) + h(vec2(-1.5, -1.5))) * 0.0625;
  float tl = h(vec2(-2.0, 2.0)), t = h(vec2(0.0, 2.0)), tr = h(vec2(2.0, 2.0)), l = h(vec2(-2.0, 0.0)), r = h(vec2(2.0, 0.0)), bl = h(vec2(-2.0, -2.0)), b = h(vec2(0.0, -2.0)), br = h(vec2(2.0, -2.0));
  float edge = clamp(length(vec2((tr + 2.0 * r + br) - (tl + 2.0 * l + bl), (tl + 2.0 * t + tr) - (bl + 2.0 * b + br))) * 0.5, 0.0, 0.1);
  float bloom = 0.0;
  for (int i = 0; i < 12; i++) { vec2 d = vec2(cos(float(i) * 0.5236), sin(float(i) * 0.5236)); bloom += max(h(d * 12.0) - 0.72, 0.0) + 0.6 * max(h(d * 28.0) - 0.72, 0.0); }
  float heat = c + edge + bloom / 12.0 * 0.6;
  vec2 q = gl_FragCoord.xy + fract(uFrame * 0.6180339) * 113.0;
  heat += (hash(q) - 0.5) * 0.028 + (hash(vec2(floor(gl_FragCoord.y / 2.0), uFrame)) - 0.5) * 0.006;
  vec2 v = vUv - 0.5; heat -= 0.05 * dot(v, v);
  gl_FragColor = vec4(texture2D(tPal, vec2(clamp(heat, 0.0, 1.0) * 0.996 + 0.002, 0.5)).rgb, 1.0);
}`;

export function createThermal(ctx) {
  const { renderer, overlay } = ctx, gl = renderer.getContext(), og = overlay.getContext('2d');
  const rt = new THREE.WebGLRenderTarget(W * S, H * S, { type: THREE.HalfFloatType, samples: 4 });
  const pal = new THREE.DataTexture(new Uint8Array(PAL.flatMap((c) => [...c, 255])), 256, 1, THREE.RGBAFormat);
  pal.magFilter = pal.minFilter = THREE.LinearFilter; pal.needsUpdate = true;
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tHeat: { value: rt.texture }, tPal: { value: pal }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, uFrame: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: POST }));
  post.frustumCulled = false;
  const cam2 = new THREE.Camera(), n = 6, buf = new Uint8Array(n * n * 4);
  let frame = 0, t = 0;
  // spot meter: the shown pixels round the crosshair, mapped back through the palette
  const readout = () => {
    gl.readPixels(Math.floor(W * S / 2) - n / 2, Math.floor(H * S / 2) - n / 2, n, n, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let sum = 0;
    for (let p = 0; p < n * n; p++) { let best = 0, bd = Infinity;
      for (let i = 0; i < 256; i++) { const c = PAL[i], d = (c[0] - buf[p * 4]) ** 2 + (c[1] - buf[p * 4 + 1]) ** 2 + (c[2] - buf[p * 4 + 2]) ** 2; if (d < bd) { bd = d; best = i; } }
      sum += best / 255; }
    return sum / (n * n) * TMAX;
  };
  const hud = (temp) => {
    const g = og; g.save();
    g.strokeStyle = g.fillStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 4 * S;
    g.font = '30px Menlo, "DejaVu Sans Mono", "Courier New", monospace'; g.textBaseline = 'middle';
    const label = (s, x, y) => { g.save(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeText(s, x, y); g.restore(); g.fillText(s, x, y); };   // outlined: readable over white-hot areas
    // corner brackets
    for (const [x, y, sx, sy] of [[60, 150, 1, 1], [1020, 150, -1, 1], [60, 1780, 1, -1], [1020, 1780, -1, -1]]) {
      g.beginPath(); g.moveTo(x, y + sy * 70); g.lineTo(x, y); g.lineTo(x + sx * 70, y); g.stroke(); }
    // timestamp + mode
    const s = 7 * 3600 + 42 * 60 + 13 + t, two = (v) => String(Math.floor(v)).padStart(2, '0');
    g.textAlign = 'left'; label(`2026-12-11 ${two(s / 3600)}:${two((s / 60) % 60)}:${two(s % 60)}.${two((s * 100) % 100)}`, 90, 200);
    g.textAlign = 'right'; label('IR  ε0.95', 990, 200);
    if (Math.floor(frame / 20) % 2 === 0) { g.beginPath(); g.arc(800, 200, 8, 0, Math.PI * 2); g.fill(); }
    // scale bar
    // right edge: the left edge holds the cup (kitchen) and the coffee-side arrows (cutaway)
    const x0 = 972, y0 = 430, y1 = 1180, grad = g.createLinearGradient(0, y1, 0, y0);
    for (let i = 0; i <= 16; i++) { const c = PAL[Math.round(i / 16 * 255)]; grad.addColorStop(i / 16, `rgb(${c[0]},${c[1]},${c[2]})`); }
    g.fillStyle = grad; g.fillRect(x0, y0, 28, y1 - y0); g.strokeRect(x0, y0, 28, y1 - y0); g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let c = 0; c <= TMAX; c += 10) { const y = y1 - (y1 - y0) * c / TMAX; g.beginPath(); g.moveTo(x0 - 12, y); g.lineTo(x0, y); g.stroke(); }
    g.textAlign = 'right'; label(`${TMAX.toFixed(1)}°C`, x0 + 38, y0 - 30); label('0.0°C', x0 + 38, y1 + 30);
    const ym = y1 - (y1 - y0) * Math.min(1, Math.max(0, temp / TMAX));
    g.beginPath(); g.moveTo(x0 - 16, ym); g.lineTo(x0 - 32, ym - 10); g.lineTo(x0 - 32, ym + 10); g.closePath(); g.fill();
    // crosshair + readout
    const cx = 540, cy = 960;
    g.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cx + dx * 16, cy + dy * 16); g.lineTo(cx + dx * 56, cy + dy * 56); }
    g.stroke(); g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'left'; label(`SP1 ${temp.toFixed(1)}°C`, cx + 40, cy - 40);
    g.restore();
  };
  return {
    update(tt, f) { t = tt; frame = f; TIME.value = tt; },
    render(r, scene, camera) {
      r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera);
      r.setRenderTarget(null); post.material.uniforms.uFrame.value = Math.floor(frame + 1e-6); r.render(post, cam2);
      hud(readout());
    },
  };
}
