// Seeded, deterministic particles with soft edges. Stateless: every particle's position is computed in the vertex shader
// from its index and uTime alone, so frame N looks the same no matter which frames were rendered before it.
import * as THREE from 'three';
import { S } from './scale.js';
// every material here writes raw sRGB; the tag lets the lit world convert it (lit.js flatMaterial, done by the stage). Inert in the painted world.
const SM = (o) => { const m = new THREE.ShaderMaterial(o); m.userData.flat = true; return m; };

const rgb = (h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
// smoke / dust are tinted plum-indigo / ground colour - never neutral grey
export const FX = {
  smoke: { count: 70, vel: [0, 1.6, 0], spread: 0.35, grav: [0, 0.25, 0], life: 2.2, size: [0.5, 2.4], color: ['#2b2440', '#4a3f63'], alpha: 0.85, soft: 0, turb: 0.18 },
  // TRANSLUCENT wisps (steam jets, launch smoke: the wall reads through): 90 thin puffs, each eroded by noise and lit from above;
  // what stands in the column keeps over half of its contrast. alpha = one puff; the column's opacity comes from the overlap. Takes the scene light (lit).
  steam: { count: 90, vel: [0, 1.1, 0], spread: 0.45, grav: [0, 0.25, 0], life: 1.3, size: [0.16, 0.9], color: ['#fffdf6', '#efeaf2'], alpha: 0.16, soft: 0, turb: 0.3, noise: 1, lit: 1 },
  // water thrown up on one frame (give `from`): 150 fine drops on ballistic arcs - a small dot with a soft additive halo and a short tail - round a soft mist core (fine glowing points round a soft white body)
  splash: { count: 150, vel: [0, 2.5, 0], spread: 1.6, grav: [0, -9, 0], life: 0.6, size: [0.03, 0.018], color: ['#ffffff', '#cfe6ff'], alpha: 0.85, glow: 0.5, stretch: 0.012, burst: true, mist: 0.12, lit: 1 },
  // impact sparks (warm white point ~8 px, amber halo ~25 px, a thin trail): the core is PAINTED, so they read on a sunlit wall too
  sparks: { count: 50, vel: [0, 2.6, 0], spread: 3, grav: [0, -9, 0], life: 0.45, size: [0.05, 0.03], color: ['#fffbe6', '#ffb347'], alpha: 1, glow: 1, stretch: 0.03 },
  embers: { count: 40, box: [0.15, 0.02, 0.1], vel: [0, 0.9, 0], spread: 0.35, grav: [0, 0.15, 0], life: 1.6, size: [0.032, 0.012], color: ['#ffe9a0', '#ff7a1a'], alpha: 1, glow: 0.8, turb: 0.25 },   // glowing points drifting up from a fire
  snow: { count: 500, box: [8, 0.1, 8], vel: [0.3, -1.3, 0], spread: 0.25, life: 6, size: [0.07, 0.07], color: ['#ffffff', '#f1f4ff'], alpha: 0.95, soft: 0.2, turb: 0.3, lit: 1 },
  rain: { count: 600, box: [8, 0.1, 8], vel: [1, -14, 0], spread: 0.3, life: 0.7, size: [0.022, 0.022], color: ['#d5e4ff', '#d5e4ff'], alpha: 0.6, soft: 0.2, stretch: 0.055, lit: 1 },   // night rain: thin dim indigo streaks, not white
  // one-shot bursts (burst: every particle is born on `from`): paper bits that flutter down for 5.5 s, inked chunks that land on `floor` and stay
  confetti: { count: 90, burst: true, vel: [0, 2.5, 0], spread: 4, drag: 2.2, grav: [0, -0.55, 0], life: 5.5, size: [0.07, 0.07], color: ['#ff8fd0', '#fff3fa'], alpha: 1, hard: 1, pick: 1, spin: 5, flip: 1, turb: 0.06, lit: 1 },
  debris: { count: 26, burst: true, vel: [0, 4, 0], spread: 3.2, grav: [0, -9.8, 0], life: 5.5, size: [0.2, 0.2], color: ['#f6f0f4', '#d9cfe0'], alpha: 1, hard: 1, pick: 1, spin: 4, ink: '#392830', floor: 0, lit: 1 },
  streak: { count: 30, vel: [12, 0, 0], spread: 0, life: 0.5, size: [0.03, 0.03], color: ['#dfe8ff', '#dfe8ff'], alpha: 1, hard: 1 },
  dust: { count: 36, vel: [0, 0.35, 0], spread: 0.6, grav: [0, 0, 0], life: 1.4, size: [0.3, 1.3], color: ['#d9a07c', '#c98f78'], alpha: 0.45, soft: 0, turb: 0.1, lit: 1 },
};
// The PAINTED world (kit/paint.js) keeps the looks it was made with.
const PAINTED = {
  steam: { count: 90, vel: [0, 1.1, 0], spread: 0.45, grav: [0, 0.25, 0], life: 1.3, size: [0.16, 0.9], color: ['#fbf8fd', '#e4dfee'], alpha: 0.8, soft: 0, turb: 0.3 },
  splash: { count: 46, vel: [0, 2.4, 0], spread: 1.5, grav: [0, -9, 0], life: 0.55, size: [0.045, 0.012], color: ['#f4f9ff', '#bfe1ff'], alpha: 0.95, soft: 0.25, stretch: 0.05, burst: true },
  sparks: { count: 50, vel: [0, 2.6, 0], spread: 3, grav: [0, -9, 0], life: 0.45, size: [0.05, 0.02], color: ['#fff6dc', '#ffb060'], alpha: 1, soft: 0.3, stretch: 0.08, additive: true },
};
const VERT = `
uniform float uTime, uSpread, uLife, uStretch, uFrom, uTo, uTurb, uSeed, uBurst, uHard, uSpin, uFlip, uPick, uFloor, uDrag, uMist, uCone, uRing, uVary, uTrail, uMinPx, uViewH; uniform vec3 uOrigin, uBox, uVel, uGrav, uAcc; uniform vec2 uSize, uFade;
attribute float aI; varying vec2 vUv; varying float vU, vA, vK, vAsp, vM, vR, vWy;
float hf(uint n){ n = (n ^ 61u) ^ (n >> 16u); n *= 9u; n ^= n >> 4u; n *= 0x27d4eb2du; n ^= n >> 15u; return float(n)/4294967296.; }
void main(){
  uint i = uint(aI) + uint(uSeed)*7919u; float life = uLife*(.7 + .6*hf(i*3u + 1u)), off = hf(i*3u + 2u)*life;
  float n = floor((uTime - off)/life), birth = off + n*life; if(uBurst > .5){ n = 0.; birth = uFrom; }
  float age = uTime - birth, ag = age; uint s = i*747796405u + uint(int(n) + 100000)*2891336453u;
  vec3 r1 = vec3(hf(s+1u), hf(s+2u), hf(s+3u))*2. - 1., r2 = vec3(hf(s+4u), hf(s+5u), hf(s+6u))*2. - 1.;
  float mist = uMist > 0. && hf(i*3u + 5u) < uMist ? 1. : 0.;                    // this share of a splash is its soft core: big slow puffs
  vec3 v0 = (uVel + r2*uSpread)*mix(1., .35, mist);
  if(uCone > 0.){ vec3 ax = normalize(uVel), rs = normalize(r2 + 1e-4)*pow(hf(s+11u), .333);                            // a cone round uVel (ring: its rim only = a crown), speeds |uVel| x (1 - vary .. 1)
    if(uRing > .5){ rs -= ax*dot(rs, ax); rs = normalize(rs + 1e-4)*(.75 + .25*hf(s+11u)); }
    v0 = normalize(ax + rs*uCone)*length(uVel)*(1. - uVary*hf(s+12u)) + r2*uSpread; }
  if(uDrag <= 0. && uGrav.y < 0. && uFloor > -1e5) ag = min(age, (-v0.y - sqrt(max(v0.y*v0.y - 2.*uGrav.y*(uOrigin.y + r1.y*uBox.y - uFloor - .5*uSize.x), 0.)))/uGrav.y);   // lands on the floor and stays
  vec3 vel = v0 + uGrav*ag, d = v0*ag + .5*uGrav*ag*ag;
  if(uDrag > 0.){ float e = exp(-uDrag*ag); vel = v0*e + uGrav + uAcc*ag; d = v0*(1. - e)/uDrag + uGrav*ag + .5*uAcc*ag*ag; }                  // air drag: a burst, then a slow fall at the speed uGrav
  vec3 p = uOrigin + r1*uBox + d + vec3(sin(ag*2.1 + r1.x*6.), 0., cos(ag*1.7 + r1.z*6.))*uTurb*ag;
  vU = age/life; vA = (uBurst > .5 ? step(0., age)*step(age, life) : step(uFrom, birth)*step(birth, uTo))*mix(smoothstep(0., uFade.x, vU)*(1. - smoothstep(uFade.y, 1., vU)), 1., uHard);
  if(uDrag > 0. && p.y < uFloor) vA = 0.;
  vK = mix(vU, step(.5, hf(s+9u)), uPick); vUv = uv; vM = mist; vR = hf(s+7u); vAsp = 1.;
  float sz = mix(mix(uSize.x, uSize.y, vU), uSize.x*(4. + 8.*vU), mist)*(.7 + .6*vR);
  vec4 mv = viewMatrix*vec4(p, 1.); vec2 c = position.xy;
  if(uMinPx > 0.) sz = max(sz, uMinPx*max(-mv.z, .01)/(projectionMatrix[1][1]*uViewH*.5));                             // never thinner than uMinPx on screen: a far burst keeps its streaks
  if(uSpin > 0.){ float an = hf(s+8u)*6.283 + ag*uSpin*(.5 + hf(s+10u)); c = mat2(cos(an), sin(an), -sin(an), cos(an))*vec2(c.x*mix(1., cos(ag*uSpin*1.7 + an), uFlip), c.y); }
  if(uStretch > 0. && mist < .5){ vec3 vv = (viewMatrix*vec4(vel, 0.)).xyz; vec2 ax = normalize(vv.xy + vec2(1e-5, 0.)); vAsp = 1. + uStretch*length(vel)/sz; mv.xy += ax*c.y*sz*vAsp + vec2(-ax.y, ax.x)*c.x*sz; }
  else if(uTrail > 0. && mist < .5){ vec4 m0 = viewMatrix*vec4(p - d*uTrail, 1.); vec2 ax = mv.xy - m0.xy; float L = length(ax), k = c.y + .5; ax = L > 1e-5 ? ax/L : vec2(0., 1.);   // a streak from where it was born to where it is
    vAsp = L/sz + 1.; mv.xyz = mix(m0.xyz, mv.xyz, k); mv.xy += ax*(k - .5)*sz + vec2(-ax.y, ax.x)*c.x*sz; }
  else mv.xy += c*sz;
  vWy = dot(viewMatrix[1].xyz, mv.xyz - viewMatrix[3].xyz);                                                             // world height of this corner (cut)
  gl_Position = vA > 0. ? projectionMatrix*mv : vec4(2., 2., 2., 1.); }`;
const FRAG = `precision highp float; uniform vec3 uColA, uColB, uLight; uniform float uAlpha, uSoft, uHard, uGlow, uCore, uNoise, uComet, uTrail, uTip, uBillow, uShade; uniform vec4 uInk; uniform vec2 uCut; varying vec2 vUv; varying float vU, vA, vK, vAsp, vM, vR, vWy;
float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7))))*43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main(){ vec2 q = abs(vUv*2. - 1.); float cut = uCut.y > 0. ? smoothstep(0., uCut.y, vWy - uCut.x) : 1.;                       // cut: fades out towards a level (the ground, a waterline) instead of being sliced by it
  if(uTrail > 0. && uGlow <= 0.){                                                // a soft streak from the origin (vUv.y 0) to the head (1): wide at the root, tip x that at the head; many of them overlap into a solid body
    float y = vUv.y, x = vUv.x*2. - 1., e = abs(x)/mix(1., uTip, y), n = .6*pn(vec2(x*2.5 + vR*23., y*vAsp*.7 - vU*1.5)) + .4*pn(vec2(x*6. + vR*41., y*vAsp*1.9 - vU*2.5));
    float a = (1. - smoothstep(uSoft, 1., e))*smoothstep(0., .05, y)*(1. - smoothstep(.9, 1., y))*vA*uAlpha*cut*mix(.75, 1.15, n);
    if(uNoise > 0.) a *= smoothstep(vU*uNoise - .3, vU*uNoise + .1, n*(.55 + .45*(1. - y)));                              // breaks up from the head down as it ages (a water sheet tearing)
    if(a < .004) discard; gl_FragColor = vec4(mix(uColA, uColB, clamp(smoothstep(.15, 1., e)*.7 + vU*.5, 0., 1.))*uLight, min(a, 1.)); return; }
  if(uGlow > 0. && uComet > .5){                                                 // comet (sparks: a fat hot capsule 8 px wide, 25-50 px long, amber halo): solid tapered body, colour cools along it
    float a = vA*uAlpha*cut, tl = max(2.*vAsp - 2., 0.); vec2 p = vec2(vUv.x*2. - 1., (1. - vUv.y)*2.*vAsp - 1.); float t = tl > .01 ? clamp(p.y/tl, 0., 1.) : 0.;
    float hd = length(vec2(p.x, p.y - clamp(p.y, 0., tl))), wd = uCore*mix(1., .35, t), w = fwidth(hd), body = (1. - smoothstep(wd - w, wd + w, hd))*(1. - smoothstep(.7, 1., t)*step(.01, tl));
    vec3 hot = mix(uColA, uColB, vU*vU*vU)*uLight, warm = uColB*uLight;
    float hl = pow(max(1. - hd, 0.), 2.)*uGlow*(1. - body)*(1. - .7*t);                                                   // the halo is 40 % paint: an amber edge on a sunlit wall too
    gl_FragColor = vec4((mix(hot, warm, max(t*.6, smoothstep(.75, 1., hd/wd)))*body + warm*hl)*a, (body + .4*hl)*a); return; }
  if(uGlow > 0.){                                                                // premultiplied: the dot PAINTS, its halo ADDS, the tail is half paint. In half-widths: the dot sits at the leading end, the tail runs back along the velocity
    float a = vA*uAlpha;
    if(vM > .5){ a *= pow(max(1. - length(q), 0.), 1.5)*.45; gl_FragColor = vec4(uColA*uLight*a, a); return; }   // the soft core of a burst
    vec2 p = vec2(vUv.x*2. - 1., (1. - vUv.y)*2.*vAsp - 1.); float r = length(p), w = fwidth(r), core = 1. - smoothstep(uCore - w, uCore + w, r), tl = 2.*vAsp - 2.;
    float tail = p.y > 0. && tl > .01 ? (1. - smoothstep(uCore*.4, uCore, abs(p.x)))*pow(max(1. - p.y/tl, 0.), 1.5)*.5*(1. - core) : 0.;
    vec3 hot = mix(uColA, uColB, vU*vU)*uLight, warm = uColB*uLight;
    gl_FragColor = vec4((hot*core + warm*tail + warm*pow(max(1. - r, 0.), 2.)*uGlow*(1. - core)*(1. - tail))*a, (core + tail)*a); return; }
  float a = (uHard > .5 ? 1. : 1. - smoothstep(uSoft, 1., length(q)))*vA*uAlpha*cut; vec3 col = mix(uColA, uColB, vK)*uLight;
  if(uBillow > 0.){ float n = .65*pn(vUv*2.2 + vR*17. - vec2(0., vU*.9)) + .35*pn(vUv*5. + vR*31. - vec2(0., vU*1.6));    // a soft VOLUME (steam, a plume): smooth body, edge broken by slow noise, lit from above - never eroded into smudges
    float r = length(vUv*2. - 1.)*(1. + .5*uBillow) + (n - .5)*uBillow; a = min(pow(max(1. - r, 0.), 1.5)*1.8*vA*uAlpha*cut, 1.); col *= mix(uShade, 1., smoothstep(.25, .75, vUv.y + (n - .5)*.5)); }
  if(uNoise > 0.){ float n = .6*pn(vUv*3. + vR*17. - vec2(0., vU*1.5)) + .4*pn(vUv*7. + vR*31. - vec2(0., vU*2.5));   // a wisp, not a disc: each puff is eroded by its own drifting noise
    a *= mix(1., smoothstep(.4, .64, n)*2., uNoise); col *= mix(.88, 1., smoothstep(.25, .8, vUv.y)); }                      // and lit from above
  if(a < .004) discard;
  gl_FragColor = vec4(uHard > .5 && max(q.x, q.y) > 1. - uInk.a ? uInk.rgb : col, a); }`;

// particles('smoke', { origin:[x,y,z], seed, from, to (frames: only particles born in this window exist), ...any FX field })
// -> { object, update(t, frame), set(origin) }. Add .object to the scene and the whole thing to the stage modules.
// Extra FX fields: burst (all born on `from`, none reborn), hard (square, no fade), spin (rad/s), flip (paper tumble), pick (each particle is colour A or B),
// ink + inkWidth (outline of a hard particle), drag (1/s; grav is then the fall SPEED), floor (y where ballistic particles land and stay; drag particles vanish there).
// glow (0 = off; splash 0.5, sparks 1, embers 0.8): a point with an additive halo - `size` is then the whole sprite, the painted dot is `core` (0.3) of it, color = [dot, halo];
//   with `stretch` it leads a thin tail. mist (share 0..1 of a glow burst drawn as big soft puffs = its soft core). noise (0..1: wispy puffs, steam).
// lit (steam, splash, dust, snow, rain, confetti, debris: 1; pass lit: 0 for the old unlit colours): the colours are multiplied by the scene light of the set being drawn (white in the sun, moon blue in a night set), read from the lit
//   world every frame - without it a white puff glares in a night shot. light: '#hex' fixes that colour by hand (a puff standing in lamp light).
// (all off by default; the events of burst() are built from them): cone (> 0: velocities fill a cone round `vel` instead of a cube; 0.4 narrow, 2.5 nearly a sphere) with
//   ring (1: only the rim of the cone = a crown) and vary (0..1: share of the speed that is random); acc (with drag: a real acceleration on top, so a burst rises fast, hangs and falls);
//   fade [in, out] (shares of the life, default [0.12, 0.55]); trail (0..1: the quad runs from where the particle was born to where it is - a streak that overlaps its neighbours
//   into a sheet; tip = its width at the head, noise tears it as it ages); comet (with glow + stretch: a solid tapered hot body instead of a dot with a thin tail);
//   billow (0.3-0.5: a soft volume puff, edge broken by slow noise, underside x shade); minPx (the quad is never narrower on screen); cut [y, feather] (fades out towards that height).
export function particles(type, o = {}) {
  if (typeof o.size === 'number') return burst(type, { ...o, pos: o.pos ?? o.origin });      // a size in METRES = the event of that name (burst, below)
  const base = typeof type === 'object' ? type : FX[type];                                   // burst() passes its layers as objects
  if (!base) throw new Error(`unknown fx "${type}" (have: ${Object.keys(FX).join(', ')})`);
  const params = (preset) => ({ box: [0.05, 0.05, 0.05], grav: [0, 0, 0], stretch: 0, turb: 0, ...preset, ...o }), fps = o.fps ?? 30, one = new THREE.Vector3(1, 1, 1);
  let P = params(base), old = PAINTED[type] && params(PAINTED[type]);
  const geo = new THREE.InstancedBufferGeometry(); geo.copy(new THREE.PlaneGeometry(1, 1)); geo.instanceCount = P.count;
  geo.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: Math.max(P.count, old?.count ?? 0) }, (_, i) => i), 1));
  const blend = (P) => P.glow ? MIX : { blending: P.additive ? THREE.AdditiveBlending : THREE.NormalBlending };
  const uni = (P) => ({ uTime: { value: 0 }, uSeed: { value: P.seed ?? 1 }, uOrigin: { value: new THREE.Vector3(...(P.origin ?? [0, 0, 0])) }, uBox: { value: new THREE.Vector3(...P.box) }, uVel: { value: new THREE.Vector3(...P.vel) },
    uGrav: { value: new THREE.Vector3(...P.grav) }, uSpread: { value: P.spread }, uLife: { value: P.life }, uSize: { value: new THREE.Vector2(...P.size) }, uStretch: { value: P.stretch }, uTurb: { value: P.turb },
    uFrom: { value: P.from != null ? P.from / fps : P.burst ? 0 : -1e6 }, uTo: { value: P.to != null ? P.to / fps : 1e6 }, uColA: { value: rgb(P.color[0]) }, uColB: { value: rgb(P.color[1]) }, uAlpha: { value: P.alpha }, uSoft: { value: P.soft ?? 0 },
    uBurst: { value: +!!P.burst }, uHard: { value: P.hard ?? 0 }, uSpin: { value: P.spin ?? 0 }, uFlip: { value: P.flip ?? 0 }, uPick: { value: P.pick ?? 0 }, uFloor: { value: P.floor ?? -1e6 }, uDrag: { value: P.drag ?? 0 },
    uInk: { value: new THREE.Vector4(...rgb(P.ink ?? '#000000').toArray(), P.ink ? P.inkWidth ?? 0.22 : 0) },
    uGlow: { value: P.glow ?? 0 }, uCore: { value: P.core ?? 0.3 }, uNoise: { value: P.noise ?? 0 }, uMist: { value: P.mist ?? 0 }, uLight: { value: P.light ? rgb(P.light) : one.clone() },
    uCone: { value: P.cone ?? 0 }, uRing: { value: P.ring ?? 0 }, uVary: { value: P.vary ?? 0 }, uAcc: { value: new THREE.Vector3(...(P.acc ?? [0, 0, 0])) }, uFade: { value: new THREE.Vector2(...(P.fade ?? [0.12, 0.55])).max(new THREE.Vector2(1e-4, 0)) },
    uTrail: { value: P.trail ?? 0 }, uTip: { value: P.tip ?? 0.3 }, uComet: { value: P.comet ?? 0 }, uBillow: { value: P.billow ?? 0 }, uShade: { value: P.shade ?? 0.86 }, uMinPx: { value: (P.minPx ?? 0) * S }, uViewH: { value: 1920 },
    uCut: { value: new THREE.Vector2(...(P.cut ?? [0, 0])) } }), U = uni(P);
  const object = new THREE.Mesh(geo, SM({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...blend(P) }));   // DoubleSide: the stretched quad's basis (across, along the velocity) is left-handed, FrontSide would cull every rain streak / spark
  object.frustumCulled = false; object.renderOrder = 15;
  // the scene light: what a white surface turned to the sun / moon shows in this look, 40 % desaturated (vapour scatters: white by day, pale grey-blue #677cb2 under the moon, not the moon's own blue).
  // stage.js sets window.lit; update() runs after the look of the set being drawn is applied.
  const light = () => { const L = globalThis.lit; if (!L?.predict) return one; const a = rgb(L.predict('#ffffff', { normal: L.sunDir })); return a.lerp(one.clone().multiplyScalar(0.2126 * a.x + 0.7152 * a.y + 0.0722 * a.z), 0.4); };
  return { object, uniforms: U, set(origin) { U.uOrigin.value.set(...origin); return this; },
    update(t) {
      if (old && !globalThis.lit) { P = old; const N = uni(P); for (const k in N) if (k !== 'uOrigin') U[k].value = N[k].value; Object.assign(object.material, blend(P)); geo.instanceCount = P.count; }   // first frame, no lit world on the page: the painted looks
      old = null; U.uTime.value = t; if (P.lit && !P.light) U.uLight.value.copy(light()); U.uViewH.value = globalThis.lit?.renderer?.domElement.height ?? 1920; } };
}

// ---------- shared by the devices below ----------
// HALOS ARE ADDITIVE AND LOCAL (a hot track adds +100,+14,+6 on the sky). One mesh draws an opaque core and its additive halo:
// the shaders output premultiplied colour, so alpha 1 = paint over, alpha 0 = add. Limits (thrown): a halo reaches <= 4x the core width from a line, <= 3 radii from the centre of a disc.
const MIX = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const fr = (frame) => Math.round(frame);                       // t*fps arrives as 14.999999
const rnd = (seed) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = (p) => new THREE.Vector3(...p);
const BILL = 'varying vec2 vUv; uniform float s; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy += position.xy*s; gl_Position = projectionMatrix*mv; }';
const sprite = (w, h, uniforms, fragmentShader, extra = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), SM({ ...MIX, uniforms: { s: { value: 1 }, ...uniforms }, vertexShader: BILL, fragmentShader: 'precision highp float; varying vec2 vUv;' + fragmentShader, ...extra })); m.frustumCulled = false; m.renderOrder = 16; return m; };
// camera-facing ribbon along polylines [{ pts: [Vector3], u0 }]: vS = -1..1 across, vU = metres along (from u0). Drawn 0.3 % nearer than its points, so it can lie ON a surface.
function ribbon(lines, uniforms, fragmentShader, { pre = '', width = '1.', blend = MIX } = {}) {
  const P = [], T = [], S = [], U = [], M = [], I = []; let len = 0;
  for (const { pts, u0 = 0 } of lines) {
    const b = P.length / 3; let u = u0;
    pts.forEach((p, i) => {
      const a = pts[Math.max(i - 1, 0)], c = pts[Math.min(i + 1, pts.length - 1)], d0 = p.clone().sub(a).normalize(), d1 = c.clone().sub(p).normalize(), t = d0.clone().add(d1).normalize();
      if (i) u += p.distanceTo(a);
      for (const sd of [-1, 1]) { P.push(p.x, p.y, p.z); T.push(t.x, t.y, t.z); S.push(sd); U.push(u); M.push(1 / Math.max(0.5, t.dot(i ? d0 : d1))); }   // mitre, capped at 2
      if (i) I.push(b + 2 * i - 2, b + 2 * i - 1, b + 2 * i, b + 2 * i - 1, b + 2 * i + 1, b + 2 * i);
    });
    len = Math.max(len, u);
  }
  const g = new THREE.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  at('position', P, 3); at('aT', T, 3); at('aS', S, 1); at('aU', U, 1); at('aM', M, 1); g.setIndex(I);
  const m = new THREE.Mesh(g, SM({ ...blend, side: THREE.DoubleSide, uniforms: { uLen: { value: len }, ...uniforms }, fragmentShader: 'precision highp float; uniform float uLen; varying float vS, vU;' + fragmentShader,
    vertexShader: `uniform float uHalf, uLen, uReach, uTick; attribute vec3 aT; attribute float aS, aU, aM; varying float vS, vU;
float hv(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){ vec4 mv = modelViewMatrix*vec4(position, 1.); vec3 t = normalize(mat3(modelViewMatrix)*aT), n = normalize(cross(t, normalize(mv.xyz)) + 1e-6);
  ${pre} mv.xyz += n*aS*aM*uHalf*${width}; mv.xyz *= .997; vS = aS; vU = aU; gl_Position = projectionMatrix*mv; }` }));
  m.frustumCulled = false; m.renderOrder = 14; return m;
}
const smooth = (points, n) => points.length < 3 ? [0, 1].map((k) => V(points[k])) : new THREE.CatmullRomCurve3(points.map(V), false, 'centripetal').getSpacedPoints(n ?? points.length * 10);

// ---------- EVENTS: an effect the viewer reads at phone size, not a cloud of specks ----------
// burst(type, { pos, from, size, dir, seed, frames, color, light, density }) -> { object, update, set(pos) }: add object to the set, the handle to the modules.
// `size` is the size of the EVENT in metres (below); every length and speed inside scales with it, so the picture depends only on size / camera distance.
// Rule of thumb: the frame is 2 x distance x tan(fov / 2) metres tall (0.85 x distance at fov 46); a hit wants size = 0.15-0.3 of that, a finale plume 0.35-0.5.
//   splash  size = height of the crown (0.5): a ring-sheet of water at full height 2-4 frames after `from`, widest at 5, torn by 12; ~30 large drops with motion streaks, a mist puff. pos = the waterline.
//   steam   size = height of the column (1): white soft volume, a gush on `from` then `frames` (24) of emission; rises, widens, thins. TRANSLUCENT: the detail behind the column keeps 52-62 % of its edge contrast (13-27 % in the densest patch).
//   smoke   size = height reached after 1 s (1.5): the same volume in warm brown, slower, longer (frames 45); keeps ~50 % of the detail behind. color: [young, old] retints it.
//   sparks  size = reach of the fastest spark 4 frames after the hit (0.6): hot star for 3 frames + 48 comet streaks that fall and cool to amber.
//   impact  size = the hot star tip to tip (0.3): the star for 3 frames + a dozen short streaks. A hit without a shower.
//   dust    size = width of the puff when spread (1): a ring of soft puffs rolling out along the ground + a low centre. color: [young, old] = your ground colour, lightened.
//   plume   size = height of the cream body 5 frames after `from` (2): a fan of ~80 hot heads, each drawing a cream streak back to the origin; the streaks
//           overlap into a solid cream body that stays as smoke for 1.5 s. Seen from 2.7 x size (fov 46) the cream body covers 15 % of the frame 5 frames in, 20 % at 7, 25 % at 12.
// dir = the axis it is thrown along (default up; a wall hit: the wall normal). from = the frame of the hit: something is already on screen ON that frame.
// frames (steam / smoke): how long it keeps coming (Infinity = a chimney). light: '#hex' = the light the lit layers take instead of the sun / moon (beside a fire; a plume at night: '#ffe2b0').
// density (1): multiplies the opacity of the soft layers - 2 = a thick white gush that hides what is behind it, 0.6 = a wisp.
// Also reachable as particles(type, { origin, from, size: <number> }).
const HOT = ['#fffbe6', '#ffb347'], WATER = ['#ffffff', '#d4e9ff'], VAPOUR = ['#ffffff', '#f1f5fb'], CREAM = ['#fdfbf2', '#ede6d2'], SMOKE = ['#4f403d', '#8f807a'], DUST = ['#ead9bb', '#d6c3a0'];   // smoke: the brown of a dust mushroom, not plum (that is the painted world) and never neutral grey
const puff = (o) => ({ billow: 0.5, shade: 0.9, fade: [0.08, 0.3], lit: 1, ...o });
// every length below is for size 1
const EVENTS = {
  splash: { size: 0.5, cut: 0.1, layers: [
    { count: 9, burst: true, vel: [0, 2.2, 0], cone: 1, vary: 0.6, drag: 5, life: 0.7, size: [0.3, 0.75], billow: 0.3, shade: 0.92, color: WATER, alpha: 0.2, fade: [0.1, 0.3], lit: 1, up: 0.1 },      // mist
    { count: 28, burst: true, vel: [0, 12, 0], cone: 0.4, ring: 1, vary: 0.35, drag: 8, acc: [0, -9, 0], life: 0.5, size: [0.2, 0.32], trail: 1, tip: 0.4, soft: 0.3, noise: 1.1, color: WATER, alpha: 0.9, fade: [0, 0.6], lit: 1, box: [0.06, 0, 0.06] },   // the crown sheet
    { count: 30, burst: true, vel: [0, 15, 0], cone: 0.8, vary: 0.5, drag: 6, acc: [0, -11, 0], life: 0.6, size: [0.085, 0.06], glow: 0.3, comet: 1, core: 0.42, stretch: 0.03, color: WATER, alpha: 1, fade: [0, 0.8], minPx: 7, lit: 1, floor: true },   // large drops
  ] },
  steam: { size: 1, frames: 24, layers: [
    puff({ count: 24, burst: true, vel: [0, 3.4, 0], cone: 0.4, vary: 0.8, drag: 3.2, grav: [0, 0.12, 0], life: 1.3, size: [0.3, 0.66], color: VAPOUR, alpha: 0.22, turb: 0.08, fade: [0.03, 0.3] }),   // the gush on the frame
    puff({ count: 90, vel: [0, 2.6, 0], cone: 0.3, vary: 0.6, drag: 3, grav: [0, 0.15, 0], life: 1.4, size: [0.2, 0.62], color: VAPOUR, alpha: 0.17, turb: 0.06, fade: [0.04, 0.3] }),
  ] },
  smoke: { size: 1.5, frames: 45, layers: [
    puff({ count: 20, burst: true, vel: [0, 2.8, 0], cone: 0.4, vary: 0.8, drag: 2.6, grav: [0, 0.14, 0], life: 2.2, size: [0.3, 0.7], shade: 0.7, color: SMOKE, alpha: 0.16, turb: 0.05, fade: [0.03, 0.4], tint: true }),
    puff({ count: 90, vel: [0, 2.1, 0], cone: 0.3, vary: 0.6, drag: 2.4, grav: [0, 0.16, 0], life: 2.4, size: [0.2, 0.66], shade: 0.7, color: SMOKE, alpha: 0.17, turb: 0.06, fade: [0.04, 0.4], tint: true }),
  ] },
  sparks: { size: 0.6, lead: 0.3, star: { size: 0.55, frames: 3 }, layers: [
    { count: 48, burst: true, vel: [0, 6.8, 0], cone: 2.5, vary: 0.55, drag: 1.5, acc: [0, -15, 0], life: 0.42, size: [0.085, 0.05], glow: 1.3, comet: 1, core: 0.42, stretch: 0.021, color: HOT, alpha: 1, fade: [0, 0.75], minPx: 8 },
  ] },
  impact: { size: 0.3, lead: 0.3, star: { size: 1, frames: 3 }, layers: [
    { count: 12, burst: true, vel: [0, 5, 0], cone: 2.5, vary: 0.5, drag: 5, acc: [0, -8, 0], life: 0.22, size: [0.14, 0.08], glow: 1, comet: 1, core: 0.38, stretch: 0.03, color: HOT, alpha: 1, fade: [0, 0.6], minPx: 8 },
  ] },
  dust: { size: 1, cut: 0.1, layers: [
    puff({ count: 20, burst: true, vel: [0, 3.4, 0], cone: 5, ring: 1, vary: 0.5, drag: 7, grav: [0, 0.14, 0], life: 0.95, size: [0.2, 0.5], billow: 0.4, shade: 0.8, color: DUST, alpha: 0.5, fade: [0.04, 0.3], up: 0.12, tint: true }),   // the ring rolling out
    puff({ count: 9, burst: true, vel: [0, 1.8, 0], cone: 0.7, vary: 0.6, drag: 5, grav: [0, 0.1, 0], life: 1.15, size: [0.26, 0.6], billow: 0.4, shade: 0.8, color: DUST, alpha: 0.45, fade: [0.04, 0.3], up: 0.14, tint: true }),             // the low centre
  ] },
  plume: { size: 2, cut: 0.06, layers: [
    puff({ count: 34, burst: true, vel: [0, 3.6, 0], cone: 0.55, vary: 0.6, drag: 4, grav: [0, 0.12, 0], life: 1.8, size: [0.3, 0.75], shade: 0.88, color: CREAM, alpha: 0.6, fade: [0.03, 0.4], up: 0.08, tint: true }),   // the body that stays
    { count: 80, same: 1, burst: true, vel: [0, 6.5, 0], cone: 0.8, vary: 0.55, drag: 2.5, acc: [0, -1.5, 0], life: 1.05, size: [0.12, 0.3], trail: 1, tip: 0.25, soft: 0.1, noise: 0.8, color: CREAM, alpha: 0.55, fade: [0, 0.45], lit: 1, tint: true },   // a cream streak behind every head
    { count: 80, same: 1, burst: true, vel: [0, 6.5, 0], cone: 0.8, vary: 0.55, drag: 2.5, acc: [0, -1.5, 0], life: 0.45, size: [0.16, 0.05], glow: 1, core: 0.24, color: ['#fffef4', '#ffdf80'], alpha: 1, fade: [0, 0.7], minPx: 8 },   // the hot heads (same seed = same paths)
  ] },
};
// the hot core of a hit: a white disc with ~11 uneven spikes and an additive amber halo, redrawn with new spikes every frame; drawn `size`/2 nearer than its point so the surface it sits on does not slice it
function hotStar(pos, { from, frames = 3, size, colors = HOT, seed = 1 }) {
  const u = { c: { value: rgb(colors[0]) }, h: { value: rgb(colors[1]) }, uSeed: { value: seed }, uPull: { value: size * 0.5 } };
  const object = sprite(size, size, u, `uniform vec3 c, h; uniform float uSeed; float hs(float n){ return fract(sin(n*91.345 + uSeed*7.13)*47453.5453); }
void main(){ vec2 p = vUv*2. - 1.; float r = length(p), an = atan(p.y, p.x)/6.2832*11. + hs(1.), id = mod(floor(an), 11.), w = abs(fract(an) - .5)*2., L = .4 + .6*hs(id + 3.);
  float ray = smoothstep(0., .08, (1. - r/L)*(.4 + .35*hs(id + 9.)) - w), core = smoothstep(.3, .2, r), b = max(ray, core);
  gl_FragColor = vec4(mix(h, c, smoothstep(.8, .3, r))*b + h*pow(max(1. - r, 0.), 2.)*.9*(1. - b), b); }`,
  { vertexShader: 'varying vec2 vUv; uniform float s, uPull; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); float k = max(1. - uPull/length(mv.xyz), .2); mv.xyz *= k; mv.xy += position.xy*s*k; gl_Position = projectionMatrix*mv; }' });
  object.position.set(...pos);
  return { object, update(t, frame) { const i = fr(frame) - from; object.visible = i >= 0 && i < frames; u.uSeed.value = seed + i; object.material.uniforms.s.value = i <= 0 ? 0.6 : 1 - 0.45 * (i - 1) / Math.max(frames - 2, 1); } };
}
export function burst(type, { pos = [0, 0, 0], from = 0, size, dir = [0, 1, 0], seed = 1, frames, color, light, density = 1, fps = 30 } = {}) {
  const E = EVENTS[type]; if (!E) throw new Error(`unknown event "${type}" (have: ${Object.keys(EVENTS).join(', ')})`);
  const S = size ?? E.size, D = V(dir).normalize(), object = new THREE.Group(), at = (L, p) => [p[0], p[1] + (L.up ?? 0) * S, p[2]];
  const parts = E.layers.map((L, i) => {
    const P = { spread: 0, ...L, fps, seed: seed * 31 + (L.same ?? 10 + i), origin: at(L, pos), ...(light && L.lit ? { light } : {}), ...(color && L.tint ? { color } : {}) };
    for (const k of ['spread', 'turb']) if (P[k]) P[k] *= S;
    if (!P.glow) P.alpha = Math.min(P.alpha * density, 1);
    for (const k of ['vel', 'grav', 'acc', 'size', 'box']) if (P[k]) P[k] = P[k].map((v) => v * S);
    P.vel = D.clone().multiplyScalar(Math.hypot(...P.vel)).toArray();
    if (E.cut) P.cut = [pos[1], E.cut * S]; if (L.floor) P.floor = pos[1];
    if (L.burst) P.from = from - (E.lead ?? 1); else { P.from = from; P.to = Math.min(from + (frames ?? E.frames), 1e7); }       // lead: a burst is already one frame old on its frame (a hit: half a frame, the star carries it)
    const h = particles(P); h.object.renderOrder = 15 + i * 0.01; object.add(h.object); return h; });
  if (E.star) { const st = hotStar(pos, { ...E.star, size: E.star.size * S, from, seed }); object.add(st.object); parts.push(st); }
  return { object, parts, update(t, frame, camera) { for (const h of parts) h.update(t, frame, camera); },
    set(p) { E.layers.forEach((L, i) => { const U = parts[i].uniforms; U.uOrigin.value.set(...at(L, p)); if (E.cut) U.uCut.value.x = p[1]; if (L.floor) U.uFloor.value = p[1]; }); if (E.star) parts.at(-1).object.position.set(...p); return this; } };
}

// GLOW on a light source only (lamp, fire, moon) - never as a full-frame bloom. -> { object, set({ pos, strength, size, color }) }: call set() from a module's
// update() to flash / move / pulse it (as a pure function of the frame). through: true draws it over nearer geometry too (a lamp behind its own glass).
// halo: N (2..3) = the measured emitter look instead of the bare soft sprite: a clipped disc of diameter `size` in `core` colour plus an additive halo of `color`
// that reaches the background N radii from the centre (moon: disc r 63 px, halo to ~200 px = 3; lantern core #ffffec). e.g. glow({ pos, size: 0.5, color: '#c4cfed', halo: 3 })
export function glow({ pos = [0, 0, 0], size = 1, color = '#ffd76a', strength = 0.8, through = false, halo = 0, core = color } = {}) {
  if (halo && !(halo > 1 && halo <= 3)) throw new Error(`glow halo ${halo}: a halo reaches at most 3 radii from the centre of a disc (and more than 1)`);
  const u = { c: { value: rgb(color) }, k: { value: strength }, h: { value: halo }, core: { value: rgb(core) } }, q = size * (halo || 1);
  const object = halo ? sprite(q, q, u, 'uniform vec3 c, core; uniform float k, h; void main(){ float r = length(vUv*2. - 1.)*h, d = smoothstep(1. + fwidth(r), 1. - fwidth(r), r)*min(k*4., 1.); gl_FragColor = vec4(core*d + c*pow(max(1. - (r - 1.)/(h - 1.), 0.), 2.2)*k*(1. - d), d); }', { depthTest: !through })
    : sprite(q, q, u, 'uniform vec3 c; uniform float k; void main(){ float r = length(vUv*2. - 1.), a = pow(max(1. - r, 0.), 2.2)*k; gl_FragColor = vec4(c*a, a); }', { depthTest: !through, blending: THREE.AdditiveBlending });
  object.position.set(...pos);
  return { object, update() {}, set(o) { if (o.pos) object.position.set(...o.pos); if (o.strength != null) u.k.value = o.strength; if (o.size != null) object.material.uniforms.s.value = o.size / size; if (o.color) u.c.value = rgb(o.color); return this; } };
}

// STRING LIGHTS (near-white bulbs 4-6 px tinted blue / red / green / warm, saturated halo ~10 px, on a dark wire): n bulbs per span between consecutive points, each span sagging by `sag` x its length.
// e.g. stringLights([[-3, 3, 0], [0, 3.2, 0], [3, 3, 0]], { n: 9 })      -> { object, update }
export function stringLights(points, { n = 9, colors = ['#3a5cff', '#ff3d6a', '#4dff9e', '#ffd9a0'], size = 0.05, sag = 0.08, wire = '#241524' } = {}) {
  const P = points.map(V), wp = [], off = [], col = [];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j <= n * 2; j++) { const k = j / (n * 2), p = P[i].clone().lerp(P[i + 1], k); p.y -= 4 * k * (1 - k) * sag * P[i].distanceTo(P[i + 1]); wp.push(p);
    if (j % 2) { off.push(p.x, p.y - size * 0.6, p.z); col.push(...rgb(colors[(i * n + (j >> 1)) % colors.length]).toArray()); } }
  const g = new THREE.InstancedBufferGeometry(); g.copy(new THREE.PlaneGeometry(size * 3, size * 3)); g.instanceCount = off.length / 3;
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(off), 3)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(col), 3));
  const bulbs = new THREE.Mesh(g, SM({ ...MIX, vertexShader: 'attribute vec3 aP, aC; varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = aC; vec4 mv = modelViewMatrix*vec4(aP, 1.); mv.xy += position.xy; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'precision highp float; varying vec2 vUv; varying vec3 vC; void main(){ float r = length(vUv*2. - 1.)*3., d = smoothstep(1. + fwidth(r), 1. - fwidth(r), r); gl_FragColor = vec4(mix(vC, vec3(1.), .8)*d + vC*pow(max(1. - (r - 1.)/2., 0.), 2.)*.8*(1. - d), d); }' }));
  bulbs.frustumCulled = false; bulbs.renderOrder = 16;
  const object = new THREE.Group(); object.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wp), new THREE.LineBasicMaterial({ color: wire })), bulbs);
  return { object, update() {} };
}

// TRAIL: a force (heat, speed, current) drawn as a glowing line that travels along a part - never an arrow. points = polyline in world metres (smoothed).
// Hard core `width` wide + additive halo reaching `haloWidth` on each side (default 2.5 x width, limit 4 x: a rail core 16 px + red skirt to 40-45 px,
// a big track 26 px + 40 px, at night 16 px + 65 px). `halo` is the colour ADDED next to the core (+68,+10,0 .. +100,+14,+6). head(frame) -> 0..1 = where the bright head is; the tail fades over `length` (fraction of the line) behind it,
// in `bands` hard steps if set (a heat pulse). No head = the whole line glows (rails at sunset). dashes: n = hard dashes instead of a solid
// line, scrolling with the head (speed arcs: color '#ffffff', halo: null). Lift the points 1-2 cm off the surface they follow.
// e.g. trail(loopPoints, { head: (f) => (f - B.fast) / 28 })            -> { object, update }
export function trail(points, { color = '#ffd4bd', halo = '#5a1206', width = 0.08, haloWidth = 2.5 * width, head = null, length = 0.2, bands = 0, dashes = 0 } = {}) {
  if (!halo) haloWidth = 0;
  if (haloWidth > 4 * width + 1e-9) throw new Error(`trail haloWidth ${haloWidth}: a halo reaches at most 4 x the core width (${4 * width})`);
  const u = { uHalf: { value: width / 2 + haloWidth }, uCore: { value: width / 2 / (width / 2 + haloWidth) }, uC: { value: rgb(color) }, uH: { value: rgb(halo || '#000000') }, uHead: { value: -1 }, uTail: { value: length }, uBands: { value: bands }, uDash: { value: dashes } };
  const object = ribbon([{ pts: smooth(points) }], u, `uniform float uCore, uHead, uTail, uBands, uDash; uniform vec3 uC, uH;
void main(){ float d = abs(vS), x = vU/uLen, k = 1.;
  if(uHead >= 0.){ k = (uHead - x)/uTail; k = k >= 0. && k <= 1. ? 1. - k : 0.; if(uBands > 0.) k = ceil(k*uBands)/uBands; }
  if(uDash > 0.) k *= step(fract((x - max(uHead, 0.))*uDash), .6);
  float c = uCore >= 1. ? 1. : smoothstep(uCore + fwidth(d), uCore - fwidth(d), d), h = pow(max(1. - (d - uCore)/max(1. - uCore, 1e-4), 0.), 1.5)*(1. - c);
  if(k <= 0.) discard; gl_FragColor = vec4((uC*c + uH*h)*k, c*k); }`);
  return { object, update(t, frame) { if (head) u.uHead.value = Math.max(0, head(frame)); } };
}

// STREAKS: hard-edged wind / speed dashes flying along `dir` inside a box (white, 3 px x 100-150 px = width 0.03, length 1.2).
// box = half extents of the volume they are born in, round `origin`. e.g. streaks({ origin: [0, 2, 0], dir: [1, -0.1, 0], box: [6, 2, 4] })   -> a particles() handle
export function streaks({ origin = [0, 0, 0], dir = [1, 0, 0], box = [5, 2, 5], count = 30, length = 1.2, width = 0.03, speed = 12, color = '#dfe8ff', seed = 1 } = {}) {
  const d = V(dir).normalize().multiplyScalar(speed);
  return particles('streak', { origin, box, count, seed, vel: d.toArray(), size: [width, width], stretch: (length - width) / speed, color: [color, color] });
}

// CRACKLE: cracks / rage veins that grow from points[0] along the polyline, jagged, with side branches, REDRAWN ON TWOS (dark core 4 px,
// #cf0e52 4 px each side, 6 px of #f24387 tint (the one halo that is alpha-blended, not added), growing 60-80 px a frame, a new jag every 2 frames). normal = the surface they lie on ([0,1,0] floor, [0,0,1] a wall facing +z).
// speed = metres per second of growth from frame `from`. e.g. crackle([[0, 1, 0.02], [1.8, 1.9, 0.02]], { from: B.rage, normal: [0, 0, 1] })   -> { object, update }
export function crackle(points, { core = '#460005', edge = '#cf0e52', glow = '#f24387', from = 0, speed = 3, step = 2, width = 0.012, normal = [0, 1, 0], jag = 0.12, branches = 2, seed = 1, fps = 30 } = {}) {
  const R = rnd(seed), N = V(normal).normalize(), lines = [];
  const walk = (a, b, u0, depth) => {          // jagged polyline a -> b in the surface plane
    const L = a.distanceTo(b), n = Math.max(2, Math.round(L / 0.22)), side = b.clone().sub(a).cross(N).normalize(), pts = [a];
    for (let i = 1; i <= n; i++) pts.push(a.clone().lerp(b, i / n).addScaledVector(side, i < n ? (R() - 0.5) * 2 * jag * Math.min(L, 1.5) * 0.5 : 0));
    lines.push({ pts, u0 });
    for (let k = 0; k < (depth ? +(depth < 2 && R() < 0.5) : branches); k++) { const i = 1 + Math.floor(R() * (n - 1)), dir = b.clone().sub(a).normalize().applyAxisAngle(N, (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.5));
      walk(pts[i], pts[i].clone().addScaledVector(dir, L * (0.35 + R() * 0.35)), u0 + L * i / n, depth + 1); }
  };
  const P = points.map(V); let u0 = 0; for (let i = 0; i < P.length - 1; i++) { walk(P[i], P[i + 1], u0, 0); u0 += P[i].distanceTo(P[i + 1]); }
  const u = { uHalf: { value: width * 3 }, uReach: { value: 0 }, uTick: { value: 0 }, uA: { value: rgb(core) }, uB: { value: rgb(edge) }, uG: { value: rgb(glow) } };
  const object = ribbon(lines, u, `uniform float uReach; uniform vec3 uA, uB, uG;
void main(){ if(vU > uReach) discard; float d = abs(vS)*6., w = fwidth(d), e = smoothstep(3. + w, 3. - w, d);
  float a = max(e, pow(max(1. - (d - 3.)/3., 0.), 1.5)*.6); gl_FragColor = vec4(mix(uG, mix(uB, uA, smoothstep(1.3 + w, 1.3 - w, d)), e)*a, a); }`,
  { pre: `mv.xyz += n*(hv(aU*37.1 + uTick*13.7) - .5)*${(jag * 0.5).toFixed(4)}*min(aU, 1.);`, width: 'clamp((uReach - aU)/(uHalf*14.), .2, 1.)' });   // the redraw wobble; thin tips
  return { object, update(t, frame) { const k = Math.floor((fr(frame) - from) / step); object.visible = k >= 0; u.uTick.value = k; u.uReach.value = (k + 1) * step * speed / fps; } };
}

// STAR: a 4-point glint for 1-3 frames on the hero metal prop, on its word, or on an impact together with
// particles('sparks') on the same frame. size = tip to tip in metres. e.g. star([0.4, 1.1, 0.2], { from: B.coin })   -> { object, update }
export function star(pos, { from = 0, frames = 2, size = 0.15, color = '#fffffa' } = {}) {
  const object = sprite(size, size, { c: { value: rgb(color) } }, `uniform vec3 c; void main(){ vec2 p = abs(vUv*2. - 1.); float f = sqrt(p.x) + sqrt(p.y), w = fwidth(f), a = smoothstep(1. + w, 1. - w, f);
  gl_FragColor = vec4(c*a + c*pow(max(1. - length(p)*1.6, 0.), 2.)*.7*(1. - a), a); }`, { depthTest: false });
  object.position.set(...pos);
  return { object, update(t, frame) { const i = fr(frame) - from; object.visible = i >= 0 && i < frames; object.material.uniforms.s.value = frames > 1 ? 1 - 0.45 * i / (frames - 1) : 1; } };
}

// BEAM: an additive shaft of light (core #aaa7ff ~70 px on #0f1698, 28 px soft edges: striated window beam).
// It runs from `from` along `dir` for `length` metres, `width` wide, turns about its axis to face the camera, and fades out over its last quarter:
// let it run THROUGH the surface it lands on. Adds color x strength. soft = soft share of the half width; striate = number of stripes along it.
// e.g. beam({ from: [2, 9, -3], dir: [-0.4, -1, 0.2], length: 12, width: 1.4, color: '#b9b4ff', strength: 0.6 })       -> { object, update, set({ strength }) }
export function beam({ from = [0, 5, 0], dir = [0, -1, 0], length = 6, width = 1, color = '#ffe9c4', strength = 0.4, soft = 0.4, striate = 0 } = {}) {
  const a = V(from), u = { uHalf: { value: width / 2 }, uC: { value: rgb(color) }, uK: { value: strength }, uSoft: { value: soft }, uN: { value: striate } };
  const object = ribbon([{ pts: [a, a.clone().addScaledVector(V(dir).normalize(), length)] }], u, `uniform vec3 uC; uniform float uK, uSoft, uN;
void main(){ float d = abs(vS), a = (1. - smoothstep(1. - uSoft, 1., d))*(1. - smoothstep(.75, 1., vU/uLen))*uK;
  if(uN > 0.) a *= mix(.75, 1., smoothstep(.3, .7, abs(fract(vS*uN*.5) - .5)*2.));
  gl_FragColor = vec4(uC*a, 0.); }`);
  return { object, update() {}, set(o) { if (o.strength != null) u.uK.value = o.strength; return this; } };
}

// LIGHTNING: the SKY flashes (V +0.06..+0.10, on-on-half-on-on, then 4 frames of decay, a strike every 38-40 frames). Only the sky: it is drawn right
// after the sky dome and behind everything else. level(frame) -> 0..1 is the same curve, for lighting a lamp or a glow with it.
// e.g. const bolt = lightning([B.storm, B.storm + 39, B.storm + 78]); scene.add(bolt.object)      -> { object, update, level }
export function lightning(frames, { color = '#cfd6ff', strength = 0.08 } = {}) {
  const level = (frame) => { let v = 0; for (const f0 of frames) { const i = fr(frame) - f0; if (i >= 0 && i < 9) v = Math.max(v, i < 5 ? (i === 2 ? 0.5 : 1) : 1 - (i - 4) / 4); } return v; };
  // lit world: additive sprites add LINEAR light, where +0.08 raw is +0.01 on screen. lin = 1 writes the raw value whose linear add lifts a mid sky (0.4) by color x strength on screen
  // (a night sky gets about 1.5 x that, a pale day sky 0.5 x).
  const u = { c: { value: rgb(color) }, k: { value: 0 }, lin: { value: 0 } };
  const object = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), SM({ depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, .9999, 1.); }', fragmentShader: `precision highp float; uniform vec3 c; uniform float k, lin;
vec3 dec(vec3 x){ return pow((x + .055)/1.055, vec3(2.4)); } vec3 enc(vec3 x){ return 1.055*pow(x, vec3(1./2.4)) - .055; }
void main(){ gl_FragColor = vec4(lin > .5 ? enc(dec(.4 + c*k) - dec(vec3(.4))) : c*k, 1.); }` }));
  object.frustumCulled = false; object.renderOrder = -99;
  return { object, level, update(t, frame) { u.k.value = level(frame) * strength; u.lin.value = +!!globalThis.lit; object.visible = u.k.value > 0; } };
}

// SLICK: a soft warm decal on a calmed band of a (level) surface - colour emphasis for a liquid (band 185 px of flat #2028b1 on the sea,
// warm core #eebc6a reaching the band colour 45-60 px out, alpha-blended, fading in over 25-30 frames). path = polyline at the surface height; width = the band.
// calm: null leaves out the flat band. e.g. slick([[0, 0.05, 0], [6, 0.05, 1], [12, 0.05, 0]], { width: 3, from: B.oil })    -> { object, update }
export function slick(path, { width = 2, core = '#eebc6a', calm = '#2028b1', from = 0, fade = 28 } = {}) {
  const pts = smooth(path, path.length * 8), P = [], UV = [], I = [];
  pts.forEach((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).setY(0).normalize(), n = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(width / 2);
    P.push(p.x - n.x, p.y, p.z - n.z, p.x + n.x, p.y, p.z + n.z); UV.push(-1, i / (pts.length - 1), 1, i / (pts.length - 1)); if (i) I.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const u = { uC: { value: rgb(core) }, uB: { value: rgb(calm || core) }, uBand: { value: +!!calm }, uK: { value: 0 } };
  const object = new THREE.Mesh(g, SM({ ...MIX, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: u,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `precision highp float; uniform vec3 uC, uB; uniform float uBand, uK; varying vec2 vUv;
void main(){ float d = abs(vUv.x), e = smoothstep(0., .12, vUv.y)*smoothstep(1., .88, vUv.y), w = pow(max(1. - d/.58, 0.), 1.4)*e, b = (1. - smoothstep(.8, 1., d))*e*uBand*.9, a = max(w, b)*uK;
  gl_FragColor = vec4(mix(uB, uC, w)*a, a); }` }));
  object.frustumCulled = false; object.renderOrder = 13;
  return { object, update(t, frame) { u.uK.value = Math.min(Math.max((frame - from) / fade, 0), 1); object.visible = u.uK.value > 0; } };
}

// REVEAL of a named prop on its word: a pale warm veil sits on the prop for 12 frames and drops in 2 - the prop's colour
// snaps to full saturation on `frame` - then ~18 sparkle dots drift outward for 10 frames. size = the prop's diameter in metres.
// e.g. reveal([1.2, 1.1, 0.3], B.oil, { size: 0.5 })          -> { object, update }
export function reveal(pos, frame, { size = 0.5, color = '#ffe9b0', veil = 12, dots = 18, sparkle = 10, seed = 1 } = {}) {
  const R = rnd(seed), D = Array.from({ length: 24 }, () => [R() * 6.283, 0.55 + R() * 0.5, 0.6 + R() * 0.8, R()]);
  const u = { c: { value: rgb(color) }, uVeil: { value: 0 }, uAge: { value: -1 }, uN: { value: Math.min(dots, 24) }, uD: { value: D.map((d) => new THREE.Vector4(...d)) } };
  const object = sprite(size * 4, size * 4, u, `uniform vec3 c; uniform float uVeil, uAge, uN; uniform vec4 uD[24];
void main(){ vec2 p = (vUv*2. - 1.)*4.; float v = (1. - smoothstep(.75, 1.15, length(p)))*uVeil*.6; vec3 add = vec3(0.); float dot_ = 0.;
  if(uAge >= 0. && uAge < 1.) for(int i = 0; i < 24; i++){ if(float(i) >= uN) break; vec4 d = uD[i]; float r = d.y*(1. + uAge*d.z)*1.5, tw = step(.35, fract(d.w*7. + uAge*3.))*(1. - uAge*uAge);
    float q = length(p - vec2(cos(d.x), sin(d.x))*r)/(.07*(.6 + d.w)); dot_ = max(dot_, step(q, 1.)*tw); add += c*pow(max(1. - q/3., 0.), 2.)*.5*tw; }
  gl_FragColor = vec4(mix(c*v + add*(1. - v), vec3(1.), dot_), max(v, dot_)); }`,
  { vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); mv.xyz *= 1. - ${(size).toFixed(3)}/length(mv.xyz); mv.xy += position.xy; gl_Position = projectionMatrix*mv; }` });   // in front of the prop it veils
  object.position.set(...pos);
  return { object, update(t, f) { const i = fr(f) - frame; u.uVeil.value = i < -veil || i > 1 ? 0 : i >= 0 ? 0.4 * (1 - i) : Math.min(1, (i + veil + 1) / 3); u.uAge.value = i >= 0 && i < sparkle ? i / sparkle : -1; object.visible = i >= -veil && i < sparkle; } };
}

// HAND-IN: an arm reaches in from outside the frame, holds up an instrument, and leaves. prop = any Object3D built at real size
// around its own origin (the hand grips the origin); it is held `dist` metres in front of the lens at `at` (frame fractions: -1..1, x right, y up), so
// nothing in the set may come nearer than that. in / hold / out in frames; visible from..from + in + hold + out. Show the quantity ON the prop (a tinted dial sector).
// e.g. handIn(stopwatch, { from: B.fifteen - 12 })               -> { object, update }      (add object to the scene)
export function handIn(prop, { edge = 'left', from = 0, in: tin = 14, hold = 28, out = tin, at = [-0.45, -0.1], dist = 1.5, color = '#392830' } = {}) {
  const E = { left: [-1, 0], right: [1, 0], top: [0, 1], bottom: [0, -1] }[edge]; if (!E) throw new Error(`handIn edge "${edge}" (have: left, right, top, bottom)`);
  const object = new THREE.Group(), inner = new THREE.Group(), ink = Object.assign(new THREE.MeshBasicMaterial({ color }), { userData: { flat: true } }), r = 0.012 * dist, far = 2.5 * dist;
  const arm = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(E[0] * far * 0.4 - E[1] * 0.12 * dist, E[1] * far * 0.4 - Math.abs(E[0]) * 0.12 * dist, 0), new THREE.Vector3(E[0] * far, E[1] * far, 0));
  const hand = new THREE.Mesh(new THREE.SphereGeometry(r * 1.8, 16, 12), ink); inner.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 24, r, 8), ink), hand, prop); object.add(inner);
  object.matrixAutoUpdate = false;
  return { object, update(t, frame, camera) { const i = frame - from, k = i < tin ? i / tin : i < tin + hold ? 1 : 1 - (i - tin - hold) / out; object.visible = i >= 0 && k > 0; if (!object.visible) return;
    const hh = dist * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect, e = 1 - (1 - k) ** 3, o = (1 - e) * 1.3;      // eased slide from 1.3 frame-halves outside
    inner.position.set((at[0] + E[0] * o * 2) * hw, (at[1] + E[1] * o * 2) * hh, -dist); object.matrix.copy(camera.matrixWorld); object.matrixWorldNeedsUpdate = true; } };
}

// EXPLOSION, the finale device, one camera-facing sheet, a pure function of the frame. pos = the ground point (soft, faceted) or the centre (flat);
// size = its height in metres when formed. Timing: white-out for `whiteOut` frames, fireball at 0.38 x mushroom, mushroom formed `mushroom` frames after `from`
// (3, 6, 16; pass mushroom: 49 for a far, slow one), then it keeps rising slowly; the video ends on it.
//   'soft'    white core -> yellow -> orange fireball -> brown mushroom with a lighter stem; colors = [white, yellow, orange-dust, smoke]
//   'faceted' flat hard-edged polygons with ink lines, redrawn on twos, no glow; colors = [smoke, fire, fire dark, soot]
//   'flat'    a flat radial starburst for 11 frames; colors = [core, rays]. Pair it with particles('debris') and particles('confetti') on the same frame.
// e.g. explosion({ pos: [0, 0, -8], from: FRAMES - 40, size: 7 })               -> { object, update }
const BOOM = { soft: ['#fefefd', '#f7d180', '#d48066', '#87514d'], faceted: ['#e9e3ff', '#f58a2c', '#d93a2e', '#2b2552'], flat: ['#ffffff', '#cdbbe6'] };
export function explosion({ pos = [0, 0, 0], from = 0, size = 6, style = 'soft', whiteOut = 3, mushroom = 16, colors = BOOM[style], ink = '#2c2037', seed = 1 } = {}) {
  if (!BOOM[style]) throw new Error(`unknown explosion style "${style}" (have: ${Object.keys(BOOM).join(', ')})`);
  const c = [0, 1, 2, 3].map((i) => rgb(colors[i] ?? colors.at(-1))), flat = style === 'flat';
  const u = { uAge: { value: -1 }, uMush: { value: mushroom }, uWhite: { value: whiteOut }, c0: { value: c[0] }, c1: { value: c[1] }, c2: { value: c[2] }, c3: { value: c[3] }, uInk: { value: rgb(ink) }, uSeed: { value: seed * 17.3 } };
  const object = sprite(3 * size, 2.6 * size, u, BOOM_FRAG[style]); if (!flat) object.geometry.translate(0, 0.9 * size, 0);
  object.position.set(...pos);
  return { object, update(t, frame) { u.uAge.value = frame - from; object.visible = frame >= from; } };
}
const BOOM_LIB = `uniform float uAge, uMush, uWhite, uSeed; uniform vec3 c0, c1, c2, c3, uInk;
float h2(vec2 p){ p = fract(p*vec2(123.34, 456.21) + uSeed*.013); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
float fbm(vec2 p){ return (.5*vn(p) + .25*vn(p*2.03 + 7.) + .125*vn(p*4.01 + 13.) + .0625*vn(p*8.07 + 3.))/.9375; }
float smin(float a, float b, float k){ float h = clamp(.5 + .5*(b - a)/k, 0., 1.); return mix(b, a, h) - k*h*(1. - h); }
// distance to the fireball -> mushroom at time u (1 = formed); q in units of size, ground at y 0. Returns the cap height in capY.
float body(vec2 q, float u, out float capY, out float capR){ float g = 1. - exp(-3.*u); capY = mix(.17, .72, smoothstep(.3, 1., u)) + .05*clamp(u - 1., 0., 3.); capR = mix(.08, .3, g);
  float cap = (length((q - vec2(0., capY))/vec2(1.4, 1.)) - capR), stem = max(abs(q.x) - (.055 + .05*g)*(1. + .9*smoothstep(.3, 0., q.y)), max(q.y - capY, -q.y - .02));
  float base = (length((q - vec2(0., .03))/vec2(1., .2)) - .4*g)*.2; return smin(smin(cap, stem, .1), base, .05); }
`;
const BOOM_FRAG = {
  soft: BOOM_LIB + `void main(){ vec2 q = (vUv - vec2(.5, .4/2.6))*vec2(3., 2.6); float u = uAge/uMush, g = 1. - exp(-3.*u), capY, capR;
  float d = body(q, u, capY, capR) + (fbm(q*5.5 + vec2(3., -u*1.3)) - .5)*.2*(.35 + g);
  float fl = uAge < uWhite ? 1. : max(1. - (uAge - uWhite + 1.)/3., 0.), rw = .75*min((uAge + 1.)/uWhite, 1.), dw = length(q - vec2(0., .15)) - rw*fl;   // white-out: a clipped ball that fills the shot
  d = min(d, dw + (1. - fl)*.5);
  float a = smoothstep(.03, -.03, d), heat = 1.4*exp(-2.5*u)*(1. + clamp(-d, 0., .25)*4.) - .12 + (fbm(q*9. + vec2(-7., -u*2.2)) - .5)*.9 + (fbm(q*21. + vec2(5., -u*3.)) - .5)*.45 + fl*1.5 + .5*smoothstep(capY - capR*.7, capY - capR*1.6, q.y)*step(.5, u);
  vec3 col = heat > .66 ? mix(c1, c0, clamp((heat - .66)*3., 0., 1.)) : heat > .33 ? mix(c2, c1, (heat - .33)*3.) : mix(c3, c2, clamp(heat*3., 0., 1.));
  col *= mix(mix(.78, 1.1, smoothstep(-.25, .25, (q.y - capY) - q.x*.6)), 1., smoothstep(.2, .6, heat));                 // smoke is lit from the upper left
  vec3 halo = c1*pow(max(1. - max(dw, 0.)/(1.2*rw + .01), 0.), 2.)*.75*fl;                                                // additive, gone 2 frames after the white-out
  gl_FragColor = vec4(col*a + halo*(1. - a), a); }`,
  faceted: BOOM_LIB + `void main(){ vec2 q = (vUv - vec2(.5, .4/2.6))*vec2(3., 2.6), gq = q*8., ci = floor(gq), cc; float u = floor(uAge/2.)*2./uMush, f1 = 9., f2 = 9., hs;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 id = ci + vec2(float(i), float(j)), c = id + .5 + (vec2(h2(id), h2(id + 31.7)) - .5)*.8; float dd = length(gq - c);
    if(dd < f1){ f2 = f1; f1 = dd; cc = c/8.; hs = h2(id + 5.3); } else if(dd < f2) f2 = dd; }
  float H = .2 + min(u, 1.)*.85 + .05*clamp(u - 1., 0., 3.), cx = cc.x - .07*sin(cc.y*5. + 1.);
  float smoke = min(max(abs(cx) - (.17 + .07*sin(cc.y*9.)), max(cc.y - H, -cc.y)), length(vec2(cx, cc.y - H)) - .2);
  float fire = length((cc - vec2(0., .2))/vec2(1.3, 1.)) - .3*smoothstep(.1, .8, u) + (1. - step(.1, u));
  if(min(smoke, fire) > (hs - .5)*.1 || uAge < 0.) discard;
  vec3 col = fire < (hs - .5)*.1 ? mix(hs < .62 ? c1 : c2, vec3(1., .88, .3), step(f1, .22)*step(hs, .62)*.85) : fire < .06 ? c3 : c0*(hs < .3 ? .93 : 1.);
  gl_FragColor = vec4(f2 - f1 < .09 ? uInk : col, 1.); }`,
  flat: BOOM_LIB + `void main(){ vec2 q = (vUv - .5)*vec2(3., 2.6); float k = uAge/(uMush*.7), g = min((uAge + 1.)/3., 1.)*(1. - smoothstep(.75, 1., k)), r = length(q), an = atan(q.y, q.x)/6.2832*13.;
  if(k > 1. || uAge < 0.) discard;
  float id = floor(an), L = (.5 + .75*h2(vec2(id, 3.)))*g, w = abs(fract(an) - .5)*2., ray = step(w, sqrt(max(1. - r/L, 0.))*(.6 + .4*h2(vec2(id, 7.))));
  float core = smoothstep(.16*g + .01, .05*g, r);
  gl_FragColor = vec4(mix(c1*ray, c0, core) + c0*pow(max(1. - r/(.6*g + .01), 0.), 2.)*.6*(1. - max(ray, core)), max(ray, core)); }`,
};
