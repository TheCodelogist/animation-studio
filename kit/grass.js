// Grass, flowers, bushes, leafy trees and far hills of the lit world. Everything is geometry generated in code; no textures except
// one small half-float mask (grass presence / flatten / ground height) rasterised from shapes.
//
//   import { grass, foliage, hills, sdf } from 'kit/grass.js';
//   const g = grass(lit, { area: [-20, -20, 20, 20], clear: [{ path: [[-20, -2], [20, -2]], width: 2.4 }, { circle: [1, 0.4, 0.5], contact: 0.3 }], contacts: [ch.object.children[0]] });
//   const f = foliage(lit, { items: [{ kind: 'tree', pos: [4, 0, -6], height: 5 }, { kind: 'bush', pos: [-3, 0, -4] }] });
//   return [g, f];          // both have update(t, frame, camera): wind is a function of t, LOD a function of the camera
//
// GRASS = individual ribbon blades (tapered to a point, bent along a circular arc, one flat tone per blade), instanced per tile.
//   blades: thin ones (`width`) mixed with a `broad` share, growing in tufts (`clump`) on a tuft / hollow height field (`tuft`).
//   colour: `tones` are the ON-SCREEN hexes of a blade in full sun in the day look (build in the day look, then setLook); in shade the core
//             gives albedo x hemi.sky, times `ambient` at the canopy top falling to `ambientLow` at the roots.
//             `sheen` = the scattered pale-yellow highlight blades.
//   self-shadow feel: (1) albedo ramps to `gap` toward the ground (height AO); (2) each blade is wholly sunlit or wholly in its neighbours'
//             shade (binary per blade): P(sunlit) = exp(-selfShadow x depth-below-canopy x cot(sun el)^2.5) x (1 - tuft shade), decided by
//             a per-blade hash -> noon: mostly lit; low sun: only the tall blades catch light. A shaded blade keeps `selfSun` of the sun and `selfTint`
//             of the sky; (3) tufts shade the blades down-sun of them (`tuft.shade`: two steps toward the sun over the tuft height field) and the hollows
//             between tufts are short and get less sky -> dark gaps between clumps; (4) the soil gets no direct light under the blades (`ground.cover`).
//             Deterministic, no shadow-map noise. Measured in the golden look (sun el 24-26).
//   lamps: point lights (lit.lamp, lanterns, fires) are taken out of three's light sum and given their own per-blade model (`lamp`): not dimmed by the
//             sun's / moon's self-shadow, tall blades lit and deep ones a coin toss (blade detail in the pool), part of the lamp's own hue (a warm cast).
//   real shadows from props / characters are received PER BLADE (sampled at the blade's middle) -> the edge is binary per blade.
//   LOD: blades are stored in random order; a tile at distance d draws the first N x (near/d)^falloff of them and every blade is widened
//             by (d/near)^(falloff/2), so blades stay ~5 px wide and resolvable to the horizon (no noise-texture fallback). Fades are smooth;
//             far away the ground takes the meadow tone and the per-blade lit/shade choice becomes its average (no sparkle).
//   mask: `include` (grass only inside), `clear` (no grass: paths, prop feet) and `flatten` (pressed down) shapes; borders are ragged tufts.
//   feet: the kit character card is depth-tested by the core, so blades in front of the feet hide them; pass a `flatten` circle where it stands.
//   contact: blades (roots most) darken toward `contactTint` and fall into self-shade around things standing in the grass. Static: every `flatten`
//             shape, `contact` shapes ({ circle | box | path, edge = 0.35, amount = 1 }) and `clear` shapes carrying `contact: metres` (a band outside
//             a wall base / post). Moving: `contacts` / g.setContacts([...]) - up to 8 of [x, z, r = 0.35, strength = 1] | () => that | Object3D
//             (kit character: ch.object.children[0]), read every frame. With no `contacts` given, every lit.addCharacter() figure that is on screen is one.
//   shade: measured umbra on grass is ~0.3 of the lit V and GREEN (#263b20), so `ambient` < the core's sky fill in blue.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hexLin } from './lit.js';

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sstep = (a, b, x) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };

// THE shape format of the kit (grass include / clear / flatten / contact, surfaces.js track() and stones({ mask })):
// signed distance (metres, + outside) to { circle: [x, z, r] } | { path: [[x, z], ...], width } | { box: [x, z, w, d, rotY = 0] }
export function sdf(s, x, z) {
  if (s.circle) return Math.hypot(x - s.circle[0], z - s.circle[1]) - s.circle[2];
  if (s.box) { const [cx, cz, w, d, r = 0] = s.box, c = Math.cos(r), n = Math.sin(r), lx = Math.abs((x - cx) * c - (z - cz) * n) - w / 2, lz = Math.abs((x - cx) * n + (z - cz) * c) - d / 2;
    return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0); }
  let best = Infinity; const p = s.path;
  for (let i = 0; i + 1 < p.length; i++) { const ax = p[i][0], az = p[i][1], bx = p[i + 1][0] - ax, bz = p[i + 1][1] - az, u = Math.min(Math.max(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0), 1);
    best = Math.min(best, Math.hypot(x - ax - bx * u, z - az - bz * u)); }
  return best - (s.width ?? 1) / 2;
}

const NOISE = `
  float gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`;

// lit.js' post pass pulls dark pixels toward grade.shadeTint at their own value: c' = mix(c, max(c) x T, w), w = shadeAmount x (1 - smoothstep(0.35 x shadeTo, shadeTo, max(c))),
// in the graded (gamma) space. This is its inverse (max(c) is kept by the tint, so w is known from the wanted colour); blue cannot go below 0, so a strong tint is only partly undone.
const UNSHADE = `uniform vec4 gShade; uniform vec2 gShadeTo;
  vec3 gUnshade(vec3 c) { vec3 d = pow(max(c, 0.0), vec3(gShadeTo.y)); float y = max(d.r, max(d.g, d.b)), w = gShade.w * (1.0 - smoothstep(0.35 * gShadeTo.x, gShadeTo.x, y));
    return pow(max((d - w * y * gShade.rgb) / (1.0 - w), 0.0), vec3(1.0 / gShadeTo.y)); }`;
// one function builds a blade vertex (or, GRASS_MODE 1, a flower-head vertex at the blade tip); the lit and the depth material both call it
const BLADE = `
  attribute vec3 aRoot;    // x, z in the tile (centred), rank 0..1 (LOD order)
  attribute vec4 aShape;   // yaw, length m, base lean rad, bend rad
  attribute vec4 aRand;    // tone 0..1, rnd, phase 0..1, width m
  uniform sampler2D gMask; uniform vec4 gArea, gWind, gLod, gShape; uniform vec3 gCam; uniform vec4 gSelf; uniform float gTime;
  uniform vec3 gTones[4], gGap, gDry, gPatchCol, gPetal[3], gContact, gSunH; uniform vec4 gVar, gOcc[8], gSheen, gTuft;
  ${NOISE}
  float gTf(vec2 p) { return smoothstep(0.25, 0.75, gn(p * gTuft.x + 11.3)); }   // 0 = hollow between tufts, 1 = tuft
  float gTfH(float tf) { return mix(1.0 - gTuft.y, 1.0 + 0.25 * gTuft.y, tf); }   // blade length there: hollows are short, tufts barely taller than the meadow
  vec3 gBlade(vec2 st, out vec3 sP, out vec3 col, out vec3 nrm, out vec3 sunlit) {
    vec3 rootL = vec3(aRoot.x, 0.0, aRoot.y), rw = (modelMatrix * vec4(rootL, 1.0)).xyz;
    vec4 mk = texture2D(gMask, (rw.xz - gArea.xy) * gArea.zw);
    rootL.y += mk.b; rw.y += mk.b;
    float d = distance(rw, gCam), far = max(d / gLod.x, 1.0), keep = pow(far, -gLod.w), fadeFar = smoothstep(1.0, 4.0, far);
    float vis = clamp((keep - aRoot.z) / (0.25 * keep), 0.0, 1.0);
    float pres = smoothstep(0.5, 0.72, mk.r + (gn(rw.xz * 2.6) - 0.5) * 0.9 * step(0.001, mk.r) * step(mk.r, 0.999));   // ragged tufts at borders
    float patchH = mix(1.0 - gVar.x, 1.0 + gVar.x, gn(rw.xz * gVar.z + 31.7)), patchC = gn(rw.xz * gVar.z * 0.6 + 7.3), tf = gTf(rw.xz);
    float occ = mk.a; for (int i = 0; i < 8; i++) occ = max(occ, gOcc[i].w * (1.0 - smoothstep(0.3, 1.0, distance(rw.xz, gOcc[i].xy) / max(gOcc[i].z, 1e-3))));   // contact darkening: static (mask) + moving feet
    float flatn = mk.g, grow = vis * pres * (1.0 - 0.6 * flatn) * mix(0.55, 1.0, smoothstep(0.5, 1.0, mk.r));
    float canopy = gShape.x * patchH * (1.0 - 0.6 * flatn) * 0.62 + 1e-3;                 // local canopy height, metres
    float L = aShape.y * patchH * gTfH(tf) * grow * min(1.0 + 0.2 * (far - 1.0), gLod.z);
    float wid = aRand.w * min(pow(far, gLod.w * 0.5), gLod.y) * mix(0.5, 1.0, vis) * step(0.001, grow);
    float a0 = aShape.z + flatn * 0.9, da = aShape.w + flatn * 0.4, t = GRASS_MODE == 1 ? 1.0 : st.y, a = a0 + da * t, am = a0 + da * 0.5;
    vec3 dir = vec3(sin(aShape.x), 0.0, cos(aShape.x)), up = vec3(0.0, 1.0, 0.0);
    vec3 p = rootL + L / da * (dir * (cos(a0) - cos(a)) + up * (sin(a) - sin(a0)));       // arc of constant length
    vec3 pm = rootL + L / da * (dir * (cos(a0) - cos(am)) + up * (sin(am) - sin(a0)));
    vec3 tg = dir * sin(a) + up * cos(a);
    // wind (function of t): a travelling gust along the wind, a slower cross wave, and a per-blade flutter
    mat3 rot = mat3(modelMatrix); vec3 wl = vec3(gWind.x, 0.0, gWind.y) * rot, wc = vec3(-wl.z, 0.0, wl.x); float ph = aRand.z * 6.2831853, w = gTime * gWind.w;
    float sway = gWind.z * (0.35 + 0.55 * sin(dot(rw.xz, gWind.xy) * 0.9 - w * 1.7) + 0.3 * sin(dot(rw.xz, vec2(0.83, 1.31)) * 0.7 - w * 2.6 + ph * 0.3) + 0.2 * sin(w * 5.3 + ph));
    float cross_ = gWind.z * 0.35 * sin(w * 3.7 + ph * 2.0 + dot(rw.xz, gWind.yx) * 1.3);
    vec3 push = wl * sway + wc * cross_;
    p += push * (L * t * t) - up * (0.5 * dot(push, push) * L * t * t); pm += push * (L * 0.25);
    vec3 camL = (gCam - modelMatrix[3].xyz) * rot, toCam = normalize(camL - p), side = normalize(cross(tg, toCam) + 1e-4 * dir);
    #if GRASS_MODE == 1
      vec3 sx = normalize(cross(up, toCam)), sy = cross(toCam, sx); float hs = gShape.z * min(pow(far, gLod.w * 0.5), gLod.y) * vis * pres;
      p += (sx * st.x + sy * st.y) * hs + toCam * 0.004;
      float pk = aRand.x * 2.999; col = mix(gPetal[int(pk)], gPetal[2] * vec3(1.0, 0.75, 0.2), step(length(st), 0.3));
    #else
      p += side * (st.x * 0.5 * wid * (0.72 + 0.28 * smoothstep(0.0, 0.22, t)) * (1.0 - pow(t, 1.5)));
      float k = aRand.x * 2.999; int i0 = int(k); col = mix(gTones[i0], gTones[i0 + 1], fract(k));
      col = mix(col, gPatchCol, patchC * gVar.y) * mix(1.0 - gVar.w, 1.0 + gVar.w, gn(rw.xz * gVar.z * 1.7 + 3.1));
      if (aRand.y > 1.0 - gSelf.z) col = gDry;
      float shn = step(fract(aRand.y * 7.77 + aRand.x * 3.31), gSheen.w) * smoothstep(0.05, 0.3, t);
      float h = (p.y - rootL.y) / canopy + 0.5 * flatn; sunlit.y = mix(gSelf.w, 1.0, smoothstep(0.15, 0.95, h)) * (1.0 - 0.5 * occ) * mix(gTuft.w, 1.0, tf);
      col = mix(gGap, col, max(smoothstep(-0.05, gShape.w, h), 0.75 * fadeFar)) * (1.0 + 0.1 * smoothstep(0.45, 1.0, t)) * (1.0 + 0.1 * smoothstep(0.5, 1.5, d / gLod.x)) * mix(vec3(1.0), gContact, occ * (1.0 - 0.45 * smoothstep(0.4, 1.3, h)));   // far away the gaps close up (measured: mid-distance grass is brighter)   // height AO: roots sink into the gap colour
    #endif
    // binary per-blade self-shadow: depth of the blade's middle below the canopy, along the sun
    float depth = max(1.0 - (pm.y - rootL.y) / canopy, 0.0) * (1.0 - flatn);
    // tufts shade what stands down-sun of them: two steps toward the sun over the tuft height field (the light / dark pattern between clumps)
    float mh = pm.y - rootL.y, tsh = 0.0;
    for (int i = 0; i < 2; i++) { float du = i == 0 ? 0.12 : 0.32; tsh = max(tsh, smoothstep(0.0, 0.05, canopy * 1.3 * gTfH(gTf(rw.xz + gSunH.xy * du)) - mh - du * gSunH.z)); }
    float hsh = fract(aRand.z * 7.31 + aRand.y * 3.77);
    sunlit.z = mix(gSelf.w, 1.0, smoothstep(-0.04, 0.04, mix(1.0, 0.4, depth) - fract(hsh * 5.13 + 0.37))) * (1.0 - 0.5 * occ);   // lamp light: tall blades catch it, deep ones are a coin toss
    float pLit = exp(-gSelf.x * depth * gSelf.y) * (1.0 - 0.75 * occ) * (1.0 - gTuft.z * tsh * (1.0 - flatn)); sunlit.x = mix(smoothstep(-0.04, 0.04, pLit - hsh), pLit, fadeFar);
    #if GRASS_MODE == 0
      col = mix(col, gSheen.rgb, 0.8 * shn * sunlit.x * (1.0 - fadeFar));   // the glint only on a blade that is in the sun
    #endif   // far: the average, so the horizon does not sparkle
    #if GRASS_MODE == 1
      sunlit = vec3(1.0);
    #endif
    sP = (modelMatrix * vec4(pm, 1.0)).xyz;
    nrm = normalize(up + gShape.y * dir);
    return p;
  }`;

// three's light loop with the point lights' share of the diffuse kept apart (gPoint): lamps get their own per-blade model
const LIGHTS = (() => { const c = THREE.ShaderChunk.lights_fragment_begin, at = '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )';
  if (c.split(at).length !== 2 || c.indexOf('NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )') > c.indexOf(at)) throw new Error('grass.js: three changed its light loop, update the lamp patch');
  return c.replace(at, 'vec3 gPoint = reflectedLight.directDiffuse;\n' + at); })();

function bladeGeo(seg) {
  const pos = [], idx = [];
  for (let i = 0; i < seg; i++) pos.push(-1, i / seg, 0, 1, i / seg, 0);
  pos.push(0, 1, 0);
  for (let i = 0; i + 1 < seg; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
  idx.push(2 * seg - 2, 2 * seg - 1, 2 * seg);
  return { pos: new THREE.Float32BufferAttribute(pos, 3), idx };
}
function discGeo(n = 6) {
  const pos = [0, 0, 0], idx = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2831853; pos.push(Math.cos(a), Math.sin(a), 0); idx.push(0, 1 + i, 1 + (i + 1) % n); }
  return { pos: new THREE.Float32BufferAttribute(pos, 3), idx };
}

export const GRASS_DEFAULTS = {
  area: [-20, -20, 20, 20],            // [minX, minZ, maxX, maxZ] metres
  seed: 1,
  density: 800,                        // blades per m2 at full LOD
  length: [0.28, 0.6], width: [0.007, 0.016],   // metres (kit character: head 0.55 m, figure ~1 m)
  broad: { share: 0.4, width: [0.011, 0.02] },   // share of the blades that are broad (8-14 px blades among 3-5 px ones at 1 m = 500 px); false = thin only
  tuft: { scale: 2.5, height: 0.4, shade: 0.5, hollow: 0.8 },   // clumps ~1/scale m across: blade length x (1 - height) in the hollows .. (1 + height / 4) on a tuft; a tuft shades the blades down-sun of it (x shade); sky light left in the hollows
  gapHeight: 0.62,                     // share of the canopy height over which a blade rises out of the `gap` colour (lower = flatter-toned blades, darker gaps only at the roots)
  lean: 0.55,                          // 0.2 = upright tufts, 0.55 = fanning tufts, 0.85 = bent, crossing meadow
  clump: 0.85, clumpSize: 9, clumpRadius: [0.04, 0.11], clumpVar: 0.3,   // share of blades growing in tufts, blades per tuft, tuft radius m
  tones: ['#8aae4e', '#a2c45c', '#b8d66c', '#cce282'],   // on-screen hex of a sunlit blade in the DAY look, dark -> light (golden's low sun lands them on #6f8236-#98a658)
  gap: '#385032',                      // what blades sink into near the ground (on-screen hex in sun; in self-shade it lands on #1e3013-#2d421b)
  sheen: { color: '#ece8a8', share: 0.12 },  // share of the blades that are yellow highlight blades when the sun is on them (brightest 10 %: #a69a65 / #b0a360)
  dry: '#c3b86a', dryShare: 0.004,     // a few straw blades
  patch: { color: '#92b852', amount: 0.3, height: 0.3, value: 0.07, scale: 0.3 },   // large-scale hue / height / value patches (scale = 1/metres)
  ambient: [1.15, 0.98, 0.7],          // x hemi light on the canopy top (measured umbra tips #3d5433, patch mean #263b20: green, ~0.3 of lit V)
  ambientLow: 0.6,                     // ... falling to this share at the roots (only the top blades see the sky)
  selfShadow: 0.34,                   // 0 = every blade sunlit; higher = more blades in their neighbours' shade (grows as the sun gets low)
  selfTint: [0.33, 0.44, 0.42],      // sky light left on a self-shadowed blade (cool dark green: darks are hue 90-106, the lit blades 70-78)
  selfSun: [0.24, 0.32, 0.31],       // SUN light left on a self-shadowed blade (lower = darker gaps inside a sunlit patch; grass in a cast shadow is not changed by it)
  shadeFix: 1,                         // share of the look's DAY grade.shadeTint (it greys and cools every dark pixel in the post pass) that blades and soil undo beforehand, so the darks stay
                                     // the green they are without it (darks: saturation 0.56-0.62). 0 = leave the meadow to the grade. Night (grade.shadeGreenTo set) is never undone
  lamp: { gain: 3.5, warm: 0.65 },      // lit.lamp() / lanterns on the blades: x gain (3.5: the night look's lamps fall off fast - look.lamps - and gain 1 leaves no pool on the grass at all); warm 0 = albedo x light (olive under an orange lamp), 1 = the lamp's own hue at the blade's value
  tilt: 0.45,                          // how much a blade's lean turns its lighting normal (per-blade tone variety from the sun direction)
  wind: { dir: [1, 0.35], strength: 0.16, speed: 1 },   // strength ~ tip sway as a share of blade length
  lod: { near: 7, falloff: 1.7, maxWiden: 40, maxLengthen: 1.5 },   // full density within `near` m; beyond: count x (near/d)^falloff, width x (d/near)^(falloff/2)
  flowers: { density: 0.5, size: 0.008, colors: ['#f6f3ea', '#f3d54e', '#e7a3c6'], height: 1.2 },   // per m2; false = none
  include: null, clear: [], flatten: [], contact: [], contacts: [], contactTint: [0.3, 0.42, 0.3],   // shapes, each may carry `edge` (soft border m, default 0.45) and, for flatten, `amount` (0..1, default 1)
  heightAt: null,                      // (x, z) -> ground height m
  tile: 8, maskRes: 0.2,
  ground: { soil: '#7c8c34', dirt: '#9c7f52', pebble: '#b59868', cover: 0.9 },   // simple lit ground under the meadow (dirt where there is no grass); cover = share of the direct light the blades keep off the soil (it is seen by the blue sky only, hence the warm soil albedo); false = bring your own
  castShadow: false,                   // real shadow-map casting by blades (onto ground / props); blades themselves use the self-shadow model
  ao: 0.3,
};

export function grass(lit, options = {}) {
  const o = { ...GRASS_DEFAULTS, ...options, patch: { ...GRASS_DEFAULTS.patch, ...options.patch }, wind: { ...GRASS_DEFAULTS.wind, ...options.wind }, lod: { ...GRASS_DEFAULTS.lod, ...options.lod },
    broad: options.broad === false ? { share: 0 } : { ...GRASS_DEFAULTS.broad, ...options.broad }, tuft: { ...GRASS_DEFAULTS.tuft, ...options.tuft }, lamp: { ...GRASS_DEFAULTS.lamp, ...options.lamp },
    flowers: options.flowers === false ? null : { ...GRASS_DEFAULTS.flowers, ...options.flowers }, ground: options.ground === false ? null : { ...GRASS_DEFAULTS.ground, ...options.ground } };
  const [x0, z0, x1, z1] = o.area, SX = x1 - x0, SZ = z1 - z0, rnd = mulberry(o.seed * 7919 + 13), group = new THREE.Group();
  const ambE = hexLin(lit.look.hemi.sky).map((h, i) => 1 + h * (o.ambient[i] - 1));           // the extra ambient is divided out of the albedo so `tones` stay the on-screen hexes in sun
  const alb = (hex) => new THREE.Color().setRGB(...hexLin(lit.albedoFor(hex).hex).map((c, i) => c / ambE[i]));          // on-screen hex in day sun -> linear albedo
  const hAt = o.heightAt ?? (() => 0);

  // ---- mask: R presence, G flatten, B ground height ----
  const mw = Math.min(1024, Math.ceil(SX / o.maskRes)), mh = Math.min(1024, Math.ceil(SZ / o.maskRes)), md = new Uint16Array(mw * mh * 4), hf = THREE.DataUtils.toHalfFloat;
  let hMin = Infinity, hMax = -Infinity;
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
    const x = x0 + (i + 0.5) / mw * SX, z = z0 + (j + 0.5) / mh * SZ; let p = 1, f = 0, c = 0;
    if (o.include) { p = 0; for (const s of o.include) p = Math.max(p, sstep(0, s.edge ?? 0.45, -sdf(s, x, z))); }
    for (const s of o.clear) { const d = sdf(s, x, z); p = Math.min(p, sstep(0, s.edge ?? 0.45, d)); if (s.contact) c = Math.max(c, 1 - sstep(0, s.contact, d)); }
    for (const s of o.flatten) f = Math.max(f, (s.amount ?? 1) * (1 - sstep(0, s.edge ?? 0.45, sdf(s, x, z))));
    c = Math.max(c, f); for (const s of o.contact) c = Math.max(c, (s.amount ?? 1) * (1 - sstep(0, s.edge ?? 0.35, sdf(s, x, z))));
    const h = hAt(x, z); hMin = Math.min(hMin, h); hMax = Math.max(hMax, h);
    md.set([hf(p), hf(f), hf(h), hf(c)], (j * mw + i) * 4);
  }
  const mask = new THREE.DataTexture(md, mw, mh, THREE.RGBAFormat, THREE.HalfFloatType); mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;

  const wl = Math.hypot(...o.wind.dir) || 1, meanLen = (o.length[0] + o.length[1]) / 2;
  const U = {
    gMask: { value: mask }, gArea: { value: new THREE.Vector4(x0, z0, 1 / SX, 1 / SZ) }, gCam: { value: new THREE.Vector3(0, 2, 8) }, gTime: { value: 0 },
    gWind: { value: new THREE.Vector4(o.wind.dir[0] / wl, o.wind.dir[1] / wl, o.wind.strength, o.wind.speed) },
    gLod: { value: new THREE.Vector4(o.lod.near, o.lod.maxWiden, o.lod.maxLengthen, o.lod.falloff) },
    gShape: { value: new THREE.Vector4(meanLen, o.tilt, o.flowers?.size ?? 0, o.gapHeight) },
    gSelf: { value: new THREE.Vector4(o.selfShadow, 0.77, o.dryShare, o.ambientLow) },
    gVar: { value: new THREE.Vector4(o.patch.height, o.patch.amount, o.patch.scale, o.patch.value) },
    gTones: { value: o.tones.map(alb) }, gGap: { value: alb(o.gap) }, gDry: { value: alb(o.dry) }, gPatchCol: { value: alb(o.patch.color) },
    gPetal: { value: (o.flowers?.colors ?? ['#fff', '#fff', '#fff']).map(alb) }, gAmb: { value: new THREE.Vector3(...o.ambient) }, gContact: { value: new THREE.Vector3(...o.contactTint) }, gOcc: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, gSelfTint: { value: new THREE.Vector3(...o.selfTint) }, gSelfSun: { value: new THREE.Vector3(...o.selfSun) }, gLamp: { value: new THREE.Vector2(o.lamp.gain, o.lamp.warm) },
    gTuft: { value: new THREE.Vector4(o.tuft.scale, o.tuft.height, o.tuft.shade, o.tuft.hollow) }, gSunH: { value: new THREE.Vector3(1, 0, 1) }, gShade: { value: new THREE.Vector4(1, 1, 1, 0) }, gShadeTo: { value: new THREE.Vector2(0.12, 1) }, gSheen: { value: new THREE.Vector4(...alb(o.sheen?.color ?? '#ffffff').toArray(), o.sheen?.share ?? 0) },
  };
  const material = (mode) => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.defines = { GRASS_MODE: mode };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vGCol, vGSun;' + BLADE)
        .replace('#include <beginnormal_vertex>', 'vec3 gSP, gN; vec3 gP = gBlade(position.xy, gSP, vGCol, gN, vGSun); vec3 objectNormal = gN;')
        .replace('#include <begin_vertex>', 'vec3 transformed = gP;')
        .replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\n worldPosition.xyz = gSP;\n#endif\n#include <shadowmap_vertex>');   // shadows are looked up once per blade
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vGCol, vGSun; uniform vec3 gAmb, gSelfTint, gSelfSun; uniform vec2 gLamp; ' + UNSHADE)
        .replace('#include <opaque_fragment>', 'outgoingLight = gUnshade(outgoingLight);\n#include <opaque_fragment>')
        .replace('#include <lights_fragment_begin>', LIGHTS)
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vGCol;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')   // both faces lit alike: a blade is one flat tone
        .replace('reflectedLight.directDiffuse + reflectedLight.indirectDiffuse', '(reflectedLight.directDiffuse - gPoint) * mix(gSelfSun, vec3(1.0), vGSun.x) + reflectedLight.indirectDiffuse * gAmb * vGSun.y * mix(gSelfTint, vec3(1.0), vGSun.x)'
          + ' + gPoint / max(diffuseColor.rgb, vec3(1e-4)) * mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), gLamp.y) * gLamp.x * vGSun.z');   // lamps: not dimmed by the SUN's self-shadow, and partly the lamp's own hue (a warm pool, not olive)
    };
    return lit.patch(m, { ao: o.ao });
  };
  const depthMaterial = (mode) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.defines = { GRASS_MODE: mode };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BLADE).replace('#include <begin_vertex>', 'vec3 gSP, gC, gN, gS; vec3 transformed = gBlade(position.xy, gSP, gC, gN, gS);'); };
    return m; };

  // ---- one tile of blades (random LOD order), shared by every tile mesh; tiles are turned in 90 degree steps so the repeat does not read ----
  const T = o.tile, N = Math.round(o.density * T * T), wrap = (v) => v - T * Math.round(v / T);
  const gen = (n, flower) => {
    const root = new Float32Array(n * 3), shape = new Float32Array(n * 4), rand = new Float32Array(n * 4);
    const nc = Math.max(1, Math.round(n * o.clump / o.clumpSize)), clumps = Array.from({ length: nc }, () => [(rnd() - 0.5) * T, (rnd() - 0.5) * T, o.clumpRadius[0] + (o.clumpRadius[1] - o.clumpRadius[0]) * rnd(), 1 - o.clumpVar + 2 * o.clumpVar * rnd(), rnd()]);
    for (let i = 0; i < n; i++) {
      let x, z, yaw = rnd() * 6.2831853, hk = 1, out = rnd(), tone = rnd();
      if (!flower && rnd() < o.clump) { const c = clumps[Math.floor(rnd() * nc)], a = rnd() * 6.2831853; out = Math.sqrt(rnd()); x = c[0] + Math.cos(a) * c[2] * out; z = c[1] + Math.sin(a) * c[2] * out; hk = c[3] * (1.1 - 0.3 * out); tone = Math.min(Math.max(c[4] + (tone - 0.5) * 0.5, 0), 1);   // a tuft has its own height and tone
        yaw = Math.atan2(Math.cos(a), Math.sin(a)) + (rnd() - 0.5) * 2.4 + (out < 0.3 ? rnd() * 6.28 : 0); }   // blades fan out of the tuft
      else { x = (rnd() - 0.5) * T; z = (rnd() - 0.5) * T; }
      const lean = flower ? 0.15 : o.lean, u = rnd();
      root.set([wrap(x), wrap(z), (i + rnd()) / n], i * 3);
      shape.set([yaw, (o.length[0] + (o.length[1] - o.length[0]) * rnd()) * hk * (flower ? o.flowers.height : 1), lean * (0.15 + 0.9 * out * rnd()) + 0.03, lean * (0.5 + 2.0 * u * u) + 0.06], i * 4);
      rand.set([tone, rnd(), rnd(), flower ? o.width[0] * 0.6 : (rnd() < o.broad.share ? o.broad.width : o.width).reduce((a, b) => a + (b - a) * rnd())], i * 4);
    }
    return { aRoot: new THREE.InstancedBufferAttribute(root, 3), aShape: new THREE.InstancedBufferAttribute(shape, 4), aRand: new THREE.InstancedBufferAttribute(rand, 4) };
  };
  const sphere = new THREE.Sphere(new THREE.Vector3(0, (hMin + hMax) / 2 + 0.3, 0), T * 0.7072 + 1 + (hMax - hMin) / 2);
  const geo = (base, attrs, count) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', base.pos); g.setAttribute('normal', base.pos); g.setIndex(base.idx);   // dummy normal attribute: without one three switches to flat shading
    for (const k in attrs) g.setAttribute(k, attrs[k]); g.instanceCount = count; g.boundingSphere = sphere; return g; };
  const attrs = gen(N, false), hi = bladeGeo(5), lo = bladeGeo(2), levels = [];
  for (let k = 0, c = N; c >= 6; k++, c = Math.round(N * 2 ** (-k / 2))) levels.push({ count: c, geo: geo(k >= 6 ? lo : hi, attrs, c) });
  const mat = material(0), dep = depthMaterial(0), tiles = [];
  let fStem = null, fHead = null, matH = null, depH = null;
  if (o.flowers?.density > 0) { const fa = gen(Math.max(1, Math.round(o.flowers.density * T * T)), true), n = fa.aRoot.count; fStem = geo(lo, fa, n); fHead = geo(discGeo(), fa, n); matH = material(1); depH = depthMaterial(1); }
  const add = (g, m, d, x, z, r) => { const me = new THREE.Mesh(g, m); me.position.set(x, 0, z); me.rotation.y = r; me.receiveShadow = true; me.castShadow = o.castShadow; me.customDepthMaterial = d; group.add(me); return me; };
  for (let tz = Math.floor(z0 / T); tz * T < z1; tz++) for (let tx = Math.floor(x0 / T); tx * T < x1; tx++) {
    const cx = (tx + 0.5) * T, cz = (tz + 0.5) * T, r = Math.floor(rnd() * 4) * Math.PI / 2;
    tiles.push({ cx, cz, mesh: add(levels[0].geo, mat, dep, cx, cz, r), level: 0 });
    if (fStem) { add(fStem, mat, dep, cx, cz, r); add(fHead, matH, depH, cx, cz, r); }
  }

  // ---- ground under the meadow: dark soil where grass grows, dirt with flat pebbles elsewhere ----
  if (o.ground) {
    const seg = o.heightAt ? Math.min(256, Math.ceil(Math.max(SX, SZ) / 0.5)) : 1, pg = new THREE.PlaneGeometry(SX, SZ, seg, seg); pg.rotateX(-Math.PI / 2); pg.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    if (o.heightAt) { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hAt(p.getX(i), p.getZ(i))); pg.computeVertexNormals(); }
    const gm = new THREE.MeshLambertMaterial(); gm.defines = { GRASS_GROUND: 1 };
    const GU = { gMask: U.gMask, gArea: U.gArea, gCam: U.gCam, gLod: U.gLod, gMeadow: { value: alb(o.ground.far ?? o.tones[1]) }, gSoil: { value: alb(o.ground.soil) }, gDirt: { value: alb(o.ground.dirt) }, gPebble: { value: alb(o.ground.pebble) }, gCover: { value: o.ground.cover }, gShade: U.gShade, gShadeTo: U.gShadeTo };
    gm.onBeforeCompile = (s) => { Object.assign(s.uniforms, GU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vGW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vGW; uniform sampler2D gMask; uniform vec4 gArea; uniform vec3 gSoil, gDirt, gPebble, gMeadow, gCam; uniform vec4 gLod; uniform float gCover; ${UNSHADE} ${NOISE}`)
        .replace('#include <color_fragment>', `float gp = texture2D(gMask, (vGW.xz - gArea.xy) * gArea.zw).r; gp = smoothstep(0.35, 0.6, gp + (gn(vGW.xz * 2.6) - 0.5) * 0.9 * step(0.001, gp) * step(gp, 0.999));
          vec2 gc = vGW.xz * vec2(5.0, 7.0), gi = floor(gc); vec2 gf = fract(gc) - 0.5 - (vec2(gh(gi), gh(gi + 9.1)) - 0.5) * 0.6;
          float peb = step(gh(gi + 3.3), 0.3) * step(length(gf * vec2(1.0, 1.6)), 0.12 + 0.12 * gh(gi + 5.7));          // sparse flat pebbles
          vec3 dirt = mix(gDirt * mix(0.9, 1.05, gn(vGW.xz * 1.3 + 4.0)) * mix(0.94, 1.0, gn(vGW.xz * 9.0)), gPebble, peb * 0.8);
          float gFar = smoothstep(1.0, 4.0, distance(vGW, gCam) / gLod.x), gCov = gp * (1.0 - gFar) * gCover;
          diffuseColor.rgb = mix(dirt, mix(gSoil, gMeadow * 0.92, gFar), gp);`)
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse', 'vec3 outgoingLight = reflectedLight.directDiffuse * (1.0 - gCov)')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, gUnshade(outgoingLight), gp);\n#include <opaque_fragment>'); };   // the blades keep sun, moon and lamps off the soil: by night the gaps go black, by day they keep the sky's fill
    const gmesh = new THREE.Mesh(pg, lit.patch(gm)); gmesh.receiveShadow = true; group.add(gmesh);
  }
  lit.scene.add(group);

  const far = Math.SQRT1_2 * T, _w = new THREE.Vector3();
  // moving contact blobs (feet): entries are [x, z, radius = 0.35, strength = 1] | () => that | an Object3D (its world position; for a kit character pass ch.object.children[0])
  let contacts = o.contacts;
  const setOcc = (frame) => { const list = contacts.length || !lit.characters ? contacts : lit.characters.map((c) => c.feet(frame)).filter((e) => e[3] > 0).slice(0, 8); if (list !== contacts) { U.gOcc.value.forEach((v, i) => { const e = list[i]; if (e) v.set(e[0], e[1], e[2], e[3]); else v.set(0, 0, 1, 0); }); return; }   // default: every lit.addCharacter() figure
    if (contacts.length > 8) throw new Error('grass: at most 8 moving contacts (use static `contact` shapes for props)');
    U.gOcc.value.forEach((v, i) => { let e = contacts[i]; if (!e) return v.set(0, 0, 1, 0); if (typeof e === 'function') e = e(); if (e.isObject3D) { e.getWorldPosition(_w); e = [_w.x, _w.z]; } v.set(e[0], e[1], e[2] ?? 0.35, e[3] ?? 1); }); };
  return { object: group, uniforms: U, mask, levels, tiles, options: o, setContacts(list) { contacts = list; },
    // per frame: wind time, camera for LOD / blade facing, sun height for the self-shadow model, and each tile's instance count
    update(t, frame, camera) {
      U.gTime.value = t; U.gCam.value.copy(camera.position); setOcc(frame);
      { const g = lit.look.grade, on = g.shadeTint && g.shadeGreenTo == null, t = hexLin(g.shadeTint ?? '#ffffff'), y = Math.max(...t);   // a look that sets shadeGreenTo (night) WANTS green things tinted: the meadow then takes the tint in full
        U.gShade.value.set(t[0] / y, t[1] / y, t[2] / y, on ? Math.min(g.shadeAmount * o.shadeFix, 0.95) : 0); U.gShadeTo.value.set(g.shadeTo, g.gamma); } { const sy = Math.min(Math.max(lit.sunDir[1], 0.05), 0.999); U.gSelf.value.y = (Math.sqrt(1 - sy * sy) / sy) ** 2.5;
        const ch = Math.hypot(lit.sunDir[0], lit.sunDir[2]) || 1; U.gSunH.value.set(lit.sunDir[0] / ch, lit.sunDir[2] / ch, sy / Math.sqrt(1 - sy * sy)); }   // cot(elevation)^2.5: shadow length through the canopy
      for (const ti of tiles) {
        const d = Math.max(Math.hypot(camera.position.x - ti.cx, camera.position.z - ti.cz) - far, 0), keep = Math.min(1, (o.lod.near / Math.max(d, 1e-3)) ** o.lod.falloff);
        let k = 0; while (k + 1 < levels.length && levels[k + 1].count >= keep * N) k++;
        if (k !== ti.level) { ti.level = k; ti.mesh.geometry = levels[k].geo; }
      }
    },
    blades(camera) { let n = 0; for (const ti of tiles) n += levels[ti.level].count; return n; },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// FOLIAGE: bushes, broadleaf trees and conifers. A crown is a handful of overlapping LOBES. Each lobe is a closed lumpy ball (the leaf mass:
// no sky shows through a crown) with rounded leaf cards lying on its surface (the leafy silhouette and texture). Ball and cards share ONE
// smooth lighting normal - the lobe's outward direction, pulled toward the crown's and bent upward by `lift` - so the sun draws clear light
// and shade volumes over the whole crown instead of per-card confetti; undersides and the crown's middle sink to `inner` (leaf AO, toward
// teal). Leaves and balls cast and receive real shadows and take the look's haze. Trunks / limbs are tapered cylinders.
// Three draw calls: leaf cards, leaf mass, wood.
//   foliage(lit, { items: [{ kind: 'tree' | 'conifer' | 'bush', pos: [x, y, z], height, seed, tones, density }], ...FOLIAGE_DEFAULTS })
export const FOLIAGE_DEFAULTS = {
  seed: 1,
  tones: { tree: ['#4f9a2c', '#6fbb35', '#8fd43f', '#a5e04c'], conifer: ['#2c6a3a', '#377a40', '#448a45', '#56994a'], bush: ['#4a8a2a', '#64a534', '#7dbb3e', '#93cc49'] },   // on-screen hex of a sunlit leaf
  inner: 0.3,                          // albedo multiplier under a lobe and deep inside a crown (leaf AO; shifted toward teal)
  lift: 0.35,                          // 0 = a crown shades like a ball, 1 = every leaf lit like a top face (crowns are two-tone: lime in sun, teal where shadowed)
  bark: '#9a8468',
  leaf: 1,                             // leaf size multiplier
  density: 1,                          // leaf count multiplier
  lumps: 0.2,                          // how lumpy a lobe is (share of its radius)
  wind: { strength: 0.12, speed: 1 },
  ao: 0.5,
};
const ICO = new THREE.IcosahedronGeometry(1, 2).attributes.position.array;   // unit ball as plain triangles
const lumpK = (x, y, z, s) => Math.sin(x * 3.7 + s) * Math.sin(y * 4.3 + s * 1.7) + 0.5 * Math.sin(z * 6.1 + s * 2.3) * Math.sin(x * 5.3 - s);   // -1.5..1.5, smooth over the ball
export function foliage(lit, options = {}) {
  const o = { ...FOLIAGE_DEFAULTS, ...options, tones: { ...FOLIAGE_DEFAULTS.tones, ...options.tones }, wind: { ...FOLIAGE_DEFAULTS.wind, ...options.wind } };
  const alb = (hex) => hexLin(lit.albedoFor(hex).hex), M = [], C = [], NR = [], limbs = [], mass = { pos: [], nrm: [], col: [] };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  const limb = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize())); g.translate(a.x, a.y, a.z); limbs.push(g); };
  // one lobe of a crown: centre c, radius r (y x squash), inside the crown (crownC, crownR); `count` leaf cards of `size` metres on it
  const lobe = (rnd, c, r, crownC, crownR, pal, squash, size, count) => {
    const seed = rnd() * 50;
    // for the unit direction (x, y, z): point on the lumpy surface -> p, lighting normal -> n; returns the albedo multiplier there (continuous: top and outer shell 1, underside and crown middle `inner`)
    const at = (x, y, z, k = 1) => { const rr = r * k * (1 + o.lumps * lumpK(x, y, z, seed)); p.set(c.x + x * rr, c.y + y * rr * squash, c.z + z * rr);
      n.set(x, y / squash, z).normalize().multiplyScalar(0.6).addScaledVector(v.subVectors(p, crownC).normalize(), 0.4).normalize().multiplyScalar(1 - o.lift); n.y += o.lift; n.normalize();
      return o.inner + (1 - o.inner) * sstep(-0.8, 0.3, y) * (0.4 + 0.6 * sstep(0.3, 0.95, v.subVectors(p, crownC).length() / crownR)); };
    const tint = (t, sh) => { const k = t * 2.999, i = Math.floor(k), f = k - i, kd = (1 - sh) / (1 - o.inner + 1e-6), tl = [1 - 0.3 * kd, 1, 1 + 0.5 * kd]; return pal[i].map((a, j) => (a + (pal[i + 1][j] - a) * f) * sh * tl[j]); };
    for (let i = 0, a = ICO; i < a.length; i += 3) { const sh = at(a[i], a[i + 1], a[i + 2], 0.9); mass.pos.push(p.x, p.y, p.z); mass.nrm.push(n.x, n.y, n.z); mass.col.push(...tint(0.35 + 0.2 * lumpK(a[i + 2] * 2.3, a[i] * 2.3, a[i + 1] * 2.3, seed + 9), sh * 0.9)); }   // the mass sits just under the cards, a shade darker
    for (let i = 0; i < count; i++) {
      v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); const x = v.x, y = v.y, z = v.z, sh = at(x, y, z, 0.94 + 0.16 * rnd());
      v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().lerp(s.set(x, y, z), 0.6).normalize(); q.setFromUnitVectors(Z, v).multiply(q2.setFromAxisAngle(Z, rnd() * 6.2831853));   // cards lie on the surface, loosely
      const sz = size * (0.75 + 0.5 * rnd()); M.push(m4.compose(p, q, s.set(sz * (0.8 + 0.2 * rnd()), sz, 1)).toArray());
      C.push(tint(rnd(), sh * (0.92 + 0.16 * rnd()))); NR.push([n.x, n.y, n.z, rnd()]);
    }
  };
  for (const [ii, it] of (o.items ?? []).entries()) {
    const kind = it.kind ?? 'tree', rnd = mulberry((it.seed ?? ii + 1) * 2654435761 + o.seed * 97), P = new THREE.Vector3(...(it.pos ?? [0, 0, 0])), pal = (it.tones ?? o.tones[kind]).map(alb);
    const H = it.height ?? (kind === 'bush' ? 0.9 : kind === 'conifer' ? 5 : 4.5), dn = o.density * (it.density ?? 1);
    const size = H * (kind === 'bush' ? 0.11 : kind === 'conifer' ? 0.045 : 0.05) * o.leaf, cards = (r) => Math.round(34 * dn * (r / size) ** 2);
    if (kind === 'bush') {
      const nb = 3 + Math.floor(rnd() * 3), R = H * 0.75, cc = P.clone().add(v.set(0, H * 0.3, 0));
      for (let b = 0; b < nb; b++) { const a = rnd() * 6.2831853, d = R * 0.5 * Math.sqrt(rnd()), r = H * (0.42 + 0.2 * rnd()); lobe(rnd, new THREE.Vector3(P.x + Math.cos(a) * d, P.y + r * 0.6, P.z + Math.sin(a) * d), r, cc, R * 1.05, pal, 0.85, size, cards(r)); }
    } else if (kind === 'conifer') {
      const R = H * 0.22, tiers = 7;
      limb(P, P.clone().add(v.set(0, H * 0.9, 0)), H * 0.03, H * 0.006);
      for (let i = 0; i <= tiers; i++) { const u = i / tiers, top = i === tiers, r = top ? R * 0.2 : R * (1 - 0.8 * u) * (0.92 + 0.16 * rnd()), c = new THREE.Vector3(P.x + (rnd() - 0.5) * r * 0.2, P.y + H * (0.2 + 0.72 * u), P.z + (rnd() - 0.5) * r * 0.2);
        lobe(rnd, c, r, new THREE.Vector3(P.x, c.y - r * 0.5, P.z), r * 1.1, pal, top ? 1.7 : 0.6, size, cards(r)); }   // stacked skirts, each lit on top and dark underneath; a pointed tip
    } else {
      const lean = new THREE.Vector3((rnd() - 0.5) * 0.3, 1, (rnd() - 0.5) * 0.3), fork = P.clone().addScaledVector(lean, H * (0.3 + 0.1 * rnd())), crownC = P.clone().addScaledVector(lean, H * 0.7), crownR = H * 0.36;
      limb(P, fork, H * 0.035, H * 0.022);
      const nb = 7 + Math.floor(rnd() * 3), r0 = crownR * 0.55; lobe(rnd, crownC.clone().add(v.set(0, crownR * 0.12, 0)), r0, crownC, crownR * 1.25, pal, 0.85, size, cards(r0)); limb(fork, crownC, H * 0.02, H * 0.008);
      for (let b = 0; b < nb; b++) { const a = b / nb * 6.2831853 + rnd() * 0.8, up = rnd() * 1.3 - 0.5, d = crownR * (0.5 + 0.4 * rnd()), r = crownR * (0.3 + 0.22 * rnd());
        const c = new THREE.Vector3(crownC.x + Math.cos(a) * d, crownC.y + up * crownR * 0.55, crownC.z + Math.sin(a) * d);
        limb(fork, c, H * 0.014, H * 0.005); lobe(rnd, c, r, crownC, crownR * 1.25, pal, 0.8, size, cards(r)); }   // lobes overlap into one rounded mass; the limbs show only below it
    }
  }
  const group = new THREE.Group(), U = { gTime: { value: 0 }, gLeafWind: { value: new THREE.Vector2(o.wind.strength, o.wind.speed) } };
  if (M.length) {
    const lp = [], li = []; [[-1.0, 0.85], [0, 1], [1.0, 0.8]].forEach(([a, l], k) => {               // one card = three rounded leaves fanning out of its foot (round silhouette, a point at each tip)
      const c = Math.cos(a), sn = Math.sin(a), b = lp.length / 3, pt = (u, sd) => lp.push(sn * l * u + c * sd, c * l * u - sn * sd - 0.35, 0.002 * k);
      pt(0, 0); pt(0.3, 0.2); pt(0.65, 0.23); pt(1, 0); pt(0.65, -0.23); pt(0.3, -0.2); li.push(b, b + 5, b + 1, b + 1, b + 5, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 3); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setIndex(li);
    lg.setAttribute('normal', new THREE.Float32BufferAttribute(lp.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); lg.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(NR.flat()), 4));
    const lm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); lm.defines = { GRASS_LEAF: 1 };
    lm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 aN; uniform float gTime; uniform vec2 gLeafWind;')
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * aN.xyz;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += gLeafWind.x * (position.y + 0.5) * sin(gTime * gLeafWind.y * (2.2 + 2.0 * aN.w) + aN.w * 40.0);');   // shortcut: the flutter is not in the shadow pass (leaf shadows stay still), add a depth material if leaves ever flap visibly
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    const leaves = new THREE.InstancedMesh(lg, lit.patch(lm, { ao: o.ao }), M.length), col = new THREE.Color();
    for (let i = 0; i < M.length; i++) { leaves.setMatrixAt(i, m4.fromArray(M[i])); leaves.setColorAt(i, col.setRGB(...C[i])); }
    leaves.castShadow = leaves.receiveShadow = true; leaves.frustumCulled = false; group.add(leaves);
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mass.pos, 3)); mg.setAttribute('normal', new THREE.Float32BufferAttribute(mass.nrm, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(mass.col, 3));
    const ball = new THREE.Mesh(mg, lit.patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { ao: o.ao })); ball.castShadow = ball.receiveShadow = true; ball.frustumCulled = false; group.add(ball);
  }
  if (limbs.length) { const wood = new THREE.Mesh(mergeGeometries(limbs), lit.material({ lit: o.bark })); wood.castShadow = wood.receiveShadow = true; group.add(wood); }
  lit.scene.add(group);
  return { object: group, leaves: M.length, update(t) { U.gTime.value = t; } };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// HILLS: real far geometry (parallax when the camera travels). Rings of rolling ridges round the scene, each lit by the sun (slopes show light and
// shade), patched with darker woodland, sprinkled with distant tree crowns and hazed toward the look's horizon colour - plus a plain in the meadow
// tone that carries the ground out to the first ridge. No shadows, one draw call for the land, one for the trees.
//   hills(lit, { inner: 45 (m, where the first ridge starts), outer: 420, layers: 3, height: [7, 18, 38] (m, per layer), lit: meadow hex, forest: hex, haze: [0.04, 0.12, 0.25] (per layer, ON TOP of the look's own distance haze), spurs: 0.55 (relief of the side ridges, 0 = smooth rolls),
//               clear: 0.5 (share of the LOOK's distance haze taken back off the hills, so far ridges keep colour and shading; 0 = hazed like everything else),
//               trees: 4500, plain: true, y: -0.04, seed, center: [x, z] }) -> { object, update }     (return it from build like grass / foliage)
export function hills(lit, { inner = 45, outer = 420, layers = 3, height = [7, 18, 38], lit: hex = '#93bd4b', forest = '#3f7d36', haze = [0.04, 0.12, 0.25], trees = 4500, spurs = 0.55, clear = 0.5, plain = true, y = -0.04, seed = 1, center = [0, 0] } = {}) {
  const rnd = mulberry(seed * 4099 + 3), A = hexLin(lit.albedoFor(hex).hex), F = hexLin(lit.albedoFor(forest).hex), pos = [], col = [], hz = [], idx = [], group = new THREE.Group();
  const waves = Array.from({ length: layers }, () => Array.from({ length: 7 }, (_, k) => [2 + k + Math.floor(rnd() * 2), rnd() * 6.283, (0.5 + rnd()) / (k + 2)]));
  const ridge = (i, th) => { let s = 0, n = 0; for (const [k, ph, a] of waves[i]) { s += a * Math.sin(k * th + ph); n += a; } return 0.55 + 0.45 * s / n * 1.8; };            // periodic in the angle: the ring closes
  const patch = (th, r) => Math.sin(th * 9 + r * 0.045 + seed) * Math.sin(th * 5.3 - r * 0.031 + 1.7 * seed) + 0.5 * Math.sin(th * 23 + r * 0.11);                      // woodland where > 0.25
  // spurs: sharp-crested side ridges running down each slope (two sizes), so the sun draws light and shade faces instead of one smooth roll
  const crest = (i, th, u) => { const a = 1 - Math.abs(Math.sin(th * (11 + 4 * i) + 1.4 * Math.sin(u * 4 + i) + seed)), b = 1 - Math.abs(Math.sin(th * (29 + 6 * i) - 2.1 * u + 2 * seed)); return 0.65 * a * a + 0.35 * b * b; };   // 0 gully .. 1 crest
  const hAt = (i, th, u) => (height[i] ?? height.at(-1)) * Math.max(ridge(i, th), 0.12) * Math.sin(Math.PI * Math.min(u * 1.25, 1)) ** 1.3 * (1 + spurs * (crest(i, th, u) - 0.4));
  const rOf = (i, u) => inner + (outer - inner) * ((i + u * 1.35) / (layers + 0.35)) ** 1.5, NT = 384, NR = 20;
  for (let i = 0; i < layers; i++) { const base = pos.length / 3;
    for (let b = 0; b <= NR; b++) for (let a = 0; a <= NT; a++) { const th = a / NT * 6.2831853, u = b / NR, r = rOf(i, u), k = sstep(0.1, 0.45, patch(th, r)) * 0.85, t = (0.92 + 0.16 * Math.sin(th * 13 + r * 0.07)) * (0.8 + 0.3 * crest(i, th, u));
      pos.push(center[0] + Math.sin(th) * r, y + hAt(i, th, u) - (b === 0 ? 0.5 : 0), center[1] + Math.cos(th) * r); col.push(...A.map((c, j) => (c + (F[j] - c) * k) * t)); hz.push((haze[i] ?? haze.at(-1)) * (0.75 + 0.25 * u)); }
    for (let b = 0; b < NR; b++) for (let a = 0; a < NT; a++) { const p = base + b * (NT + 1) + a; idx.push(p, p + NT + 1, p + 1, p + 1, p + NT + 1, p + NT + 2); } }   // wound so the normals point UP (when they pointed down, the near slopes were culled and nothing was sunlit)
  if (plain) { const base = pos.length / 3, N = 64, R = rOf(0, 0.12); pos.push(center[0], y, center[1]); col.push(...A); hz.push(0);
    for (let a = 0; a <= N; a++) { const th = a / N * 6.2831853; pos.push(center[0] + Math.sin(th) * R, y, center[1] + Math.cos(th) * R); col.push(...A); hz.push(haze[0] * 0.7); if (a < N) idx.push(base, base + 1 + a, base + 2 + a); } }
  const U = { gHaze: { value: new THREE.Color() }, gHazeS: { value: new THREE.Color() }, gLookHaze: { value: new THREE.Vector4() } }, mat = (o) => { const m = new THREE.MeshLambertMaterial(o); m.defines = { GRASS_HILLS: 1 };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float aHaze; varying float vHaze;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHaze = aHaze;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vHaze; uniform vec3 gHaze, gHazeS; uniform vec4 gLookHaze;')
        // the look's post pass will mix this pixel toward its haze colour by k (display space): pre-stretch the pixel away from that colour so that only (1 - clear) of k is left
        .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, gHaze, vHaze);
          { float k = gLookHaze.z * (1.0 - exp(-max(vViewPosition.z - gLookHaze.y, 0.0) * gLookHaze.x)), st = (1.0 - k * (1.0 - gLookHaze.w)) / max(1.0 - k, 0.05);
            vec3 e = pow(max(outgoingLight, 0.0), vec3(1.0 / 2.2)); outgoingLight = pow(max(gHazeS + (e - gHazeS) * st, 0.0), vec3(2.2)); }
          #include <opaque_fragment>`); };
    return lit.patch(m, { ao: 0.15 }); };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aHaze', new THREE.Float32BufferAttribute(hz, 1)); g.setIndex(idx); g.computeVertexNormals();
  const land = new THREE.Mesh(g, mat({ vertexColors: true })); land.frustumCulled = false; group.add(land);
  if (trees > 0) {                                                               // many small overlapping crowns = a bumpy woodland canopy on the dark patches
    const tg = new THREE.IcosahedronGeometry(1, 1), tp = tg.attributes.position, tn = [], tc = [], n = trees, hs = new Float32Array(n), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), yy = tp.getY(i), z = tp.getZ(i), d = 1 + 0.22 * lumpK(x, yy, z, seed), l = Math.hypot(x, yy + 0.7, z), sh = 0.5 + 0.5 * sstep(-0.7, 0.4, yy);   // a lumpy crown, smooth-shaded, dark underneath
      tp.setXYZ(i, x * d, yy * d, z * d); tn.push(x / l, (yy + 0.7) / l, z / l); tc.push(sh, sh, sh); }
    tg.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); const im = new THREE.InstancedMesh(tg, mat({ vertexColors: true }), n);
    for (let t = 0; t < n * 8 && k < n; t++) { const i = Math.floor(rnd() * Math.min(layers, 2)), th = rnd() * 6.2831853, u = (i ? 0.08 : 0.3) + 0.6 * rnd(), r = rOf(i, u); if (patch(th, r) < 0.3 - 0.25 * rnd() * rnd()) continue;
      const s = (0.45 + 0.65 * rnd()) * (1 + 0.8 * i); o.position.set(center[0] + Math.sin(th) * r, y + hAt(i, th, u) + s * (0.5 + 0.6 * rnd()), center[1] + Math.cos(th) * r); o.scale.set(s * (1 + 0.5 * rnd()), s * (0.75 + 0.45 * rnd()), s * (1 + 0.5 * rnd())); o.rotation.y = rnd() * 6.28; o.updateMatrix();
      im.setMatrixAt(k, o.matrix); im.setColorAt(k, c.setRGB(...F.map((v) => v * (0.75 + 0.4 * rnd())))); hs[k++] = (haze[i] ?? haze.at(-1)) * (0.75 + 0.25 * u); }
    im.count = k; tg.setAttribute('aHaze', new THREE.InstancedBufferAttribute(hs, 1)); im.frustumCulled = false; group.add(im); }
  lit.scene.add(group);
  return { object: group, update() { const L = lit.look, hc = L.haze.color ?? L.sky.horizon; U.gHaze.value.setRGB(...hexLin(L.sky.horizon)); U.gHazeS.value.setHex(parseInt(hc.slice(1), 16), THREE.LinearSRGBColorSpace); U.gLookHaze.value.set(L.haze.density, L.haze.start, L.haze.max, clear); } };
}
