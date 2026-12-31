// Real-lighting world layer: THE world of the kit (stage.js builds it unless plan.world is 'painted'). One module: sun with 2 cascaded PCF shadow maps (three's SunLight), hemisphere fill whose
// sky colour IS the shadow colour, screen-space AO with a plum tint, procedural sky + clouds + code-generated env map (metal only),
// local glow sprites / lamps, 4x MSAA HDR target, and a flat (unlit, hex-exact) path for the 2D character.
//
// COLOUR MODEL (no tone mapping, clamp + sRGB; everything below is LINEAR, per channel):
//   out = albedo * E(n, lit) * aoTerm,   E = sunE * max(0, n.sunDir) * lit  +  mix(hemi.ground, hemi.sky, 0.5 + 0.5 * n.y)  (+ lamps)
//   sun.color = null (default) auto-balances the sun so that an UP-facing surface in full sun gets E = white:
//     -> top face in sun:   lit hex   = albedo hex
//     -> top face in shade: shade hex = albedo x hemi.sky      (so hemi.sky is the umbra tint: indigo by day)
//   lit.predict(albedoHex, { normal, shadow }) / lit.albedoFor(litHex, { normal, shadow }) / lit.solve({ lit, shade, normal }) do the maths.
//   sun.tint multiplies the auto sun (warm low sun); grade.lift is a black-point lift in sRGB (night: plum blacks). predict / albedoFor include both.
// The frame's alpha channel is the "lit mask": lit materials write their AO weight (1), flat things write 0 and skip AO + grade.
// SHADOWS: shadow.softness is the penumbra radius in METRES (same in both cascades), 16-tap PCF (three's chunk is patched below).
// CONTACT: every addCharacter() darkens the lit world around its feet (post pass, world-space disc) -> the flat figure sits IN the grass.
// SETS: lit.scene is where glow / lamp / gobo / addCharacter and grass.js / shiny.js add their objects. stage.js points it at the group of
//   the set being built (ctx.set(name) -> lit.beginSet(group)); lit.root is the one real scene (sun, fill, sky dome).
// FLAT sRGB SHADERS (fx.js: particles, glows, trails, stars): materials tagged userData.flat are converted by flat() - their raw sRGB output is
//   decoded into this linear target and their blending keeps the lit mask, so they come out hex-exact where opaque. Additive parts add LIGHT
//   (linear), so a halo over a bright ground is weaker than the same sprite in the painted world.
// EMPHASIS: lib/emphasis.js (emphasize / assemble / flashSwap / glint) - drawn by render() after the grade, see there.
// LAMPS: every lit.lamp() light (shiny.lantern / fire / lampPost call it) is shown as the LOOK says (look.lamps: gain, decay, shadows). interior leaves a lamp as authored; day / golden
//   shrink it to a glow on what stands right beside it (x 0.15, decay 2: a fire never tints a sunlit yard); night makes it a small inverse-square pool (x 0.7, decay 2) and lets the
//   2 lamps nearest the camera cast cube shadows (the shadows round the n-th nearest FADE over 0.4 m of distance instead of switching). The night look also has a x 2 moon (hard readable shadows on
//   dirt and grass), stars, moonlit clouds and a moon disc (look.sky.moon / moonAt / stars), and pulls moonlit greens to indigo (grade.shadeGreenTo).
// DAY: the key sun stands on the CAMERA side, 30-50 degrees off the view axis: camera-facing walls and the ground are sunlit, shadows fall across the frame and away, shade is an accent
//   (day frames: luma p50 0.41-0.44, p90 0.69-0.79, 7-13 % of the pixels under V 0.25). lit.lowSun({ camera, target }) aims it for a camera and adds tree shade over the foreground;
//   hemi.ground / ao.tint / grade.shadeTint keep every day shadow cool (a shaded neutral wall is blue above red: #494b57).
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createEmphasisPass } from './emphasis.js';
import { S } from './scale.js';

export const W = 1080 * S, H = 1920 * S;                                        // the render targets' size in pixels (scale.js)
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), l2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
export const hexLin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => s2l(v / 255)); };
export const linHex = (l) => '#' + l.map((v) => Math.round(l2s(clamp(v)) * 255).toString(16).padStart(2, '0')).join('');
const dirOf = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };   // az 0 = +z, 90 = +x

// hemi.sky = measured lit -> umbra ratio of an UP face (paving #ddc6a7 -> #575b68: linear .13/.19/.35).
// hemi.ground = what a VERTICAL face in shade gets besides the sky: (sky + ground) / 2. It is a cool lilac-grey, so a shaded neutral wall lands blue above red by 12-19 / 255
// (measured on the round3 test scene, golden: wall face turned from the sun #404352, cast shadow on a sunlit wall #424551) under a sunlit one at
// V 0.63-0.66 (#a19984 / #a89e88). The old warm ground (#8c8876)
// made shaded stone neutral-to-warm (#575057) and the day's umbra olive-brown (hue 49; aim for 190-220).
const DAY = {
  sun: { az: -42, el: 50, color: null, tint: '#ffffff', intensity: 1 },
  hemi: { sky: '#6579a0', ground: '#8c8494' },
  // hills: height of 3 hazed ridge layers painted on the dome (0 = none), towers: distant castle towers on the far ridge (0 | 1)
  sky: { zenith: '#2f72cf', mid: '#4d88d6', horizon: '#8fb0dc', cloud: '#f4f6fb', cloudShade: '#b4bbdc', clouds: 0.45, stops: [0.2, 0.55], hills: 1, hill: '#4c7a3c', towers: 1,   // stops: sin(elevation) where the gradient reaches mid / zenith
    // night sky features: moon = disc radius in degrees (0 = none) drawn at moonAt [az, el] (null = where the look's sun, i.e. the moonlight, comes from), with a halo that lights the clouds near it; stars = 0..1 density
    moon: 0, moonAt: null, moonColor: '#e6ecff', stars: 0 },
  ao: { radius: 0.6, intensity: 1, tint: '#2c3052' },                                      // indigo, not plum: joints and contact gaps stay on the cool side (was #3a2a55)
  // shadeTint: dark lit pixels are pulled to this hue at their own value (x shadeAmount, fading out by linear max-channel shadeTo) - night: whatever the ground is made of, its unlit part is indigo and only lamp-lit patches stay warm
  // shadeGreenTo: the same limit for GREEN / teal pixels, null = shadeTo - night sets it high: moonlight never shows a green meadow or tree, while lamp-lit grass (olive: red about equal to green) keeps its colour
  // day: the darks are pulled toward a slate blue (was teal #4b6a66 x 0.25, warm darks x 0.3). shadeWarm: the share of the tint that WARM darks get (red over green: wood, rope) - shaded
  // timber stays brown. shadeEarth: x the amount for darks that are neither green nor warm (stone, dirt, paving; capped at 0.95) - a cast shadow on brown dirt lands on slate
  // (#252732, S 0.26; without the tint olive-brown #3f3a2f, at x 1 a dead grey #2e2e2f), shaded stone keeps blue 12-19 over red. Greens get the plain amount, and grass.js undoes
  // most of that on its own blades (its `shadeFix`): shaded grass moves from hue 75-95 to 95-130 and keeps its depth.
  grade: { exposure: 1, gamma: 1, saturation: 1, lift: '#000000', shadeTint: '#4f5c8a', shadeAmount: 0.45, shadeTo: 0.12, shadeGreenTo: null, shadeWarm: 0.5, shadeEarth: 2 },
  contact: { radius: 0.32, strength: 0.85, tint: '#3f5a40' },     // feet darkening: lit world x mix(1, tint, strength) at the centre (#213520-#2c4c19 on #a4cd4b grass)
  // tint multiplies every addCharacter() card (overrides the kit's own tint key) when set; light: 0 = the round-7 light pickup off;
  // shadow: what a card is MULTIPLIED by where a cast shadow takes all of its light (a face #fffefe -> #9895af in the shadow of a bar), receive: 0..1 strength (0 = off)
  character: { tint: null, light: 1, shadow: '#9895af', receive: 1, reach: 2.5 },   // reach: metres within which an occluder shadows a figure (see receiver)
  // aerial perspective: lit pixels further than `start` m fade toward `color` (null = sky.horizon) by max x (1 - exp(-density x metres)); flat things (characters) are not hazed
  haze: { color: null, density: 0.012, start: 10, max: 0.6 },
  // every lit.lamp() light (lanterns, fires) as THIS look shows it: gain x its intensity; decay = fall-off exponent that replaces the lamp's own (null = keep; a replaced lamp keeps
  // its irradiance at LAMP_PIVOT m and falls faster beyond); shadows = how many of them cast shadows: the n lit lamps nearest the camera (true = all, 0 / false = none, null = as each lamp
  // was made). Each one costs 6 shadow passes and a cube map (a texture unit): keep it at 2-3.
  // day / golden: a lamp is a glow on what stands right beside it. Measured with a fire (intensity 0.9) by a sunlit wall: as authored (gain 1) it warmed 17 % of the frame by +23 red and
  // turned the frame's umbra hue from 105 to 78; at x 0.15 with inverse-square fall-off 4 % changes (the flame, its halo and a patch of wall behind it)
  lamps: { gain: 0.15, decay: 2, shadows: null },
};
const LAMP_PIVOT = 0.35;
export const LOOKS = {
  day: DAY,                                                     // high sun from the camera side of a camera that looks along -z (42 degrees off its axis), short shadows, deep blue sky
  // the usual daylight: a warm-white key sun at 32 degrees from the camera side (48 degrees off the axis of a camera that looks along -z; lit.lowSun aims it for any
  // camera), a periwinkle sky with pale clouds, cool shade (shaded wall #404352, cast shadow on a wall #424551) and a hazy distance. gamma 1.1 deepens the mid-tones and the shade
  // without moving the sunlit level (albedos are solved in the day look: build in 'day', then setLook('golden')).
  golden: { ...DAY, sun: { ...DAY.sun, az: -48, el: 32, tint: '#fff5e5', intensity: 1.1 },
    sky: { ...DAY.sky, zenith: '#5672b8', mid: '#6e84bd', horizon: '#a3a8d0', cloud: '#e6e2f2', cloudShade: '#a3a3c6', clouds: 0.5, hill: '#56775a' },   // clouds 0.16-0.2 V over the sky (were #c9c4de / #9191b3: 0.08-0.13, hard to see)
    grade: { ...DAY.grade, gamma: 1.1 }, haze: { color: null, density: 0.012, start: 12, max: 0.6 } },                                              // haze as by day (was 0.016 / 0.72: the far hills went lilac-grey)
  // rooms (props.js room()): bright cool fill = the on-screen colour of walls and floor; the sun through a window is far over white, so its patches burn out to near white with hard edges
  // (floor #8fa3b0 in the fill, #f4fbfd in the window light). Aim the sun through the window: sun.az 90 = from +x, -90 = from -x, 180 = from -z (the back wall).
  interior: { ...DAY, lamps: { gain: 1, decay: null, shadows: null }, grade: { ...DAY.grade, shadeTint: null, shadeAmount: 0 }, sun: { ...DAY.sun, az: 90, el: 40, intensity: 3 }, hemi: { sky: '#b9c3ca', ground: '#a3aeb6' }, ao: { radius: 0.8, intensity: 1, tint: '#2c4460' }, contact: { radius: 0.3, strength: 0.6, tint: '#4a5a6c' }, haze: { ...DAY.haze, density: 0 } },
  night: {                                                      // moon: explicit colour (auto would make moonlit ground white)
    sun: { az: 35, el: 55, color: '#4161a5', tint: '#ffffff', intensity: 2 },   // colour solved from the moonlit wall #354068; x 2: on the kit's dirt and grass (darker than pale paving) a moon shadow must still be <= 0.6 x the ground beside it
    hemi: { sky: '#131939', ground: '#0e122b' },                // indigo fill: warm stone lands on H 225-240 (wall #302f53); shadows deep navy (#16162d)
    sky: { zenith: '#232644', mid: '#414464', horizon: '#70667a', cloud: '#8388b4', cloudShade: '#3b3c60', clouds: 0.4, stops: [0.35, 0.85], hills: 1, hill: '#232a4a', towers: 0,   // moonlit cloud rims over dark bellies, stars, a moon
      moon: 1.9, moonAt: null, moonColor: '#e6ecff', stars: 0.6 },
    ao: { radius: 0.6, intensity: 1, tint: '#1a1536' },
    grade: { exposure: 1, gamma: 1.1, saturation: 1, lift: '#110e1a', shadeTint: '#4a4f8c', shadeAmount: 0.85, shadeTo: 0.2, shadeGreenTo: 0.5, shadeWarm: 1, shadeEarth: 1 },   // plum black point (darkest 5 %: #131019 / #15101b); moonlit and shadowed ground of ANY material lands on indigo (paving lit #3e4460, shadow #171931)
    contact: { radius: 0.3, strength: 0.6, tint: '#3c3a5a' },
    character: { tint: '#f4e0d2' },                             // night heads stay warm cream (#f0d8ca on the kit's #fbf6f5), not lavender-grey
    haze: { color: '#3c4066', density: 0.02, start: 10, max: 0.6 },   // the distance sinks into indigo (far roofs #414566)
    // a lantern is a SMALL inverse-square pool: cream beside it, indigo again about 1.5 lantern heights away (2.6-4.1 % of the frame is warm). It lights what is
    // within about a metre (a wall it hangs on, the ground under a low lantern) and throws shadows there; a post lantern 2 m up leaves only a faint pool - the moon lights the ground
    lamps: { gain: 0.7, decay: 2, shadows: 2 },
  },
};

// ---- shadow filter: three's 5-tap PCF with a radius in texels gives a 4 mm edge in the near cascade. Patch: 16 taps, radius in metres. ----
{ const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment, taps = Array.from({ length: 16 }, (_, i) => `texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( ${i}, 16, phi ) * radius, shadowCoord.z ) )`).join(' + ');
  let b = a.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, `shadow = ( ${taps} ) * 0.0625;`);
  b = b.replace(/sunLightShadow\.shadowRadius,(\s*sunShadowMatrix\[ cascadeOffset \+ i \])/, 'sunLightShadow.shadowRadius * length( vec3( sunShadowMatrix[ cascadeOffset + i ][ 0 ][ 0 ], sunShadowMatrix[ cascadeOffset + i ][ 1 ][ 0 ], sunShadowMatrix[ cascadeOffset + i ][ 2 ][ 0 ] ) ) * sunLightShadow.shadowMapSize.x,$1');
  if (b === a || !b.includes('* 0.0625') || !b.includes('shadowRadius * length')) throw new Error('lit.js: three changed its shadow chunk, update the PCF patch');
  C.shadowmap_pars_fragment = b; }

const FS_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH_GLSL = `uniform sampler2D tDepth; uniform mat4 projInv;
  vec3 viewPos(vec2 uv) { vec4 p = projInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
const AO_FRAG = `precision highp float; varying vec2 vUv; ${DEPTH_GLSL}
  uniform vec2 res; uniform float radius, pxPerM, far;
  void main() {
    vec3 p = viewPos(vUv); if (-p.z > far * 0.9) { gl_FragColor = vec4(1.0); return; }
    vec2 px = 1.0 / res;
    vec3 pr = viewPos(vUv + vec2(px.x, 0.0)), pl = viewPos(vUv - vec2(px.x, 0.0)), pu = viewPos(vUv + vec2(0.0, px.y)), pd = viewPos(vUv - vec2(0.0, px.y));
    vec3 dx = abs(pr.z - p.z) < abs(p.z - pl.z) ? pr - p : p - pl, dy = abs(pu.z - p.z) < abs(p.z - pd.z) ? pu - p : p - pd;
    vec3 n = normalize(cross(dx, dy));
    float rpx = min(radius * pxPerM / -p.z, ${(110 * S).toFixed(1)}), bias = 0.04 * radius + 0.003 * -p.z;
    vec2 tile = mod(floor(gl_FragCoord.xy), 4.0); float k = tile.x + tile.y * 4.0, phi = fract(k * 0.618034) * 6.2831853, occ = 0.0;   // 16 rotations in a 4x4 screen tile: the 4x4 box in the output pass cancels them exactly; identical every frame
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.399963 + phi; vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + fract(k * 0.4142)) / 12.0) * rpx * px;
      vec3 v = viewPos(vUv + o) - p; float d2 = dot(v, v) + 1e-6;
      occ += max(dot(n, v) - bias, 0.0) / sqrt(d2) * max(1.0 - d2 / (radius * radius), 0.0);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - occ / 12.0 * 4.5, 0.3, 1.0)), 1.0);
  }`;
const OUT_FRAG = `precision highp float; varying vec2 vUv; ${DEPTH_GLSL}
  uniform sampler2D tColor, tAO; uniform vec2 res; uniform vec3 aoTint, lift, contactTint, hazeC, shadeT; uniform vec3 hazeK; uniform vec3 shadeK; uniform float shadeW, shadeE; uniform float aoK, exposure, gamma, saturation; uniform mat4 viewInv; uniform vec4 contacts[8];
  vec3 enc(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  void main() {
    vec4 c = texture2D(tColor, vUv); float z = viewPos(vUv).z, ao = 0.0, ws = 0.0;
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {                    // 4x4 depth-aware box = one full rotation tile: removes the AO noise, keeps edges
      vec2 u = vUv + (vec2(float(i), float(j)) - 2.0) / res; float w = 1.0 / (1e-3 + abs(viewPos(u).z - z) / (0.02 * -z + 0.01));
      ao += texture2D(tAO, u).r * w; ws += w;
    }
    ao = pow(ao / ws, aoK);
    vec3 lit = c.rgb * mix(vec3(1.0), mix(aoTint, vec3(1.0), ao), c.a);          // tinted occlusion, weighted by the material's AO weight
    vec3 wp = (viewInv * vec4(viewPos(vUv), 1.0)).xyz; float ck = 0.0;            // feet contact: a soft world-space disc, 0.5 m tall, around each character
    for (int i = 0; i < 8; i++) { vec4 q = contacts[i]; if (q.w > 0.0) ck = max(ck, (1.0 - smoothstep(0.25, 1.0, length(wp.xz - q.xz) / q.w)) * smoothstep(0.55, 0.1, wp.y - q.y) * step(-0.15, wp.y - q.y)); }
    lit *= mix(vec3(1.0), contactTint, ck);
    lit = pow(max(lit * exposure, 0.0), vec3(gamma)); lit = mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, saturation);
    { float y = max(lit.r, max(lit.g, lit.b)), gr = smoothstep(0.05, 0.25, (lit.g - max(lit.r, lit.b)) / max(y, 1e-5)), wm = smoothstep(0.03, 0.2, (lit.r - lit.g) / max(y, 1e-5)), to = mix(shadeK.y, shadeK.z, gr);   // shadeGreenTo for green / teal pixels (moonlit leaves and blades), shadeTo for the rest (lamp light stays warm)
      lit = mix(lit, y * shadeT, min(shadeK.x * mix(1.0, shadeW, wm) * mix(shadeE, 1.0, max(gr, wm)), 0.95) * (1.0 - smoothstep(0.35 * to, to, y))); }   // same V, the tint's hue and saturation; warm darks get shadeWarm of it, darks that are neither green nor warm (stone, dirt, paving) x shadeEarth
    float isLit = min(c.a * 8.0, 1.0);
    vec3 o = lift + enc(lit) * (1.0 - lift); o = mix(o, hazeC, hazeK.z * (1.0 - exp(-max(-z - hazeK.y, 0.0) * hazeK.x)));   // aerial perspective (display space: far things reach the horizon hex)
    gl_FragColor = vec4(mix(enc(c.rgb), o, isLit), 1.0);   // alpha 0 = flat: no AO, no grade, no haze, hex exact
  }`;
const SKY_FRAG = `precision highp float; varying vec3 vDir; uniform vec3 zenith, mid, horizon, cloud, cloudShade, below, hill, sunDir, moonDir, moonC; uniform float clouds, time, hills, towers, env, moonR, stars; uniform vec2 stops;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
  vec3 dec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  void main() {
    vec3 d = normalize(vDir); float e = max(d.y, 0.0);
    vec3 c = e < stops.x ? mix(horizon, mid, e / stops.x) : mix(mid, zenith, min((e - stops.x) / (stops.y - stops.x), 1.0));       // sRGB stops, mixed in sRGB (#3e6cc2 at 25 deg up)
    vec2 q = d.xz / (e + 0.12) * 0.9 + vec2(time * 0.006, 0.0), sq = normalize(sunDir.xz + 1e-4) * 0.22;
    float th = 1.0 - clouds * 0.75, n = fbm(q) + 0.25 * fbm(q * 3.1), k = smoothstep(th, th + 0.12, n) * smoothstep(0.02, 0.12, d.y);
    float top = clamp(0.8 + (n - fbm(q + sq) - 0.25 * fbm((q + sq) * 3.1)) * 5.0 - smoothstep(th + 0.1, th + 0.4, n) * 0.5, 0.0, 1.0);   // white where the cloud thins toward the sun, lilac in the thick middle / far side
    if (stars > 0.0) { vec3 p = d * 70.0, i = floor(p), r = fract(sin(vec3(dot(i, vec3(127.1, 311.7, 74.7)), dot(i, vec3(269.5, 183.3, 246.1)), dot(i, vec3(113.5, 271.9, 124.6)))) * 43758.5453);   // one star in some of the 0.8 deg cells the view ray crosses (fixed to the dome)
      c += step(1.0 - 0.3 * stars, r.x) * smoothstep(0.07 + 0.08 * r.y, 0.02, length(p - i - 0.3 - 0.4 * r.yzx)) * (0.5 + 0.5 * r.z) * (1.0 - k) * smoothstep(0.03, 0.3, d.y) * vec3(0.8, 0.85, 1.0); }
    c = mix(c, mix(cloudShade, cloud, top), k);
    if (moonR > 0.0) { float a = acos(clamp(dot(d, moonDir), -1.0, 1.0)) / moonR, halo = exp(-max(a - 1.0, 0.0) * 0.9);                  // a = angle from the moon in disc radii
      c += moonC * halo * (0.1 + 0.3 * k);                                         // halo: faint on the sky, strong on the clouds beside the moon (lit cloud)
      c = mix(c, moonC * (1.0 - 0.13 * smoothstep(0.4, 0.65, vn(d.xy * 2.6 / moonR + 3.0))), smoothstep(1.0, 0.94, a)); }   // disc with soft grey seas
    if (hills > 0.0) {                                                           // 3 hazed ridge layers + far towers, far -> near (painted on the dome: no parallax, they are kilometres away)
      float az = atan(d.x, d.z), et = d.y / max(length(d.xz), 1e-4); vec2 cs = vec2(cos(az), sin(az));
      for (int i = 0; i < 3; i++) { float fi = float(i), ridge = hills * (0.085 - 0.03 * fi + (0.11 - 0.025 * fi) * (fbm(cs * (2.2 + 1.7 * fi) + 7.3 * fi + 2.0) - 0.45) + 0.012 * vn(cs * (19.0 + 9.0 * fi)));
        vec3 hc = mix(hill * (0.82 + 0.3 * vn(cs * 14.0 + fi * 5.0 + et * 30.0)), horizon, 0.72 - 0.27 * fi);
        if (i == 0 && towers > 0.0) { float cell = floor(az * 2.2 + 0.5), ac = cell / 2.2, r = h(vec2(cell, 3.0)), w = 0.011 + 0.006 * r, tt = hills * 0.085 + 0.035 + 0.03 * r, x = abs(az - ac);
          if (r > 0.45) { if (x < w && et < tt) c = mix(vec3(0.62, 0.6, 0.56) * (az > ac ? 0.82 : 1.0), horizon, 0.62); else if (et >= tt && x < w * 1.5 * (1.0 - (et - tt) / 0.04)) c = mix(vec3(0.72, 0.36, 0.27), horizon, 0.55); } }
        if (et < ridge) c = mix(hc, horizon, 0.25 * smoothstep(ridge, ridge - 0.08, et)); }
    }
    gl_FragColor = vec4(dec(env > 0.5 ? mix(below, c, smoothstep(-0.02, 0.0, d.y)) : c), 0.0);
  }`;
const GLOW_FRAG = `precision highp float; varying vec2 vUv; uniform vec3 core, halo; uniform float span;
  void main() {
    float r = length(vUv - 0.5) * 2.0 * span, d = max(r - 1.0, 0.0);              // r in core radii
    vec3 c = halo * 1.3 * exp(-d * (1.9 + 3.4 * (1.0 - halo))) * smoothstep(span, span * 0.8, r);   // measured lantern halo: per-channel falloff, gone by ~2 core radii
    gl_FragColor = vec4(mix(c, core, smoothstep(1.0, 0.94, r)), 1.0);
  }`;

// createLitWorld({ canvas | renderer, look = 'day' | 'golden' | 'night' | 'interior' | {..LOOKS.day overrides}, shadow: { size = 4096, softness = 0.045 (penumbra radius, m), distance = 60, bias, normalBias = 0.05 }, samples = 4 })
export function createLitWorld(opts = {}) {
  const renderer = opts.renderer ?? new THREE.WebGLRenderer({ canvas: opts.canvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const root = new THREE.Scene(), sh = { size: 4096, softness: 0.045, distance: 60, bias: -0.0002, normalBias: 0.05, ...opts.shadow };
  const sun = new SunLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(sh.size, sh.size); sun.shadow.radius = sh.softness;
  sun.shadow.camera.far = sh.distance; sun.shadow.bias = sh.bias; sun.shadow.normalBias = sh.normalBias;
  const hemi = new THREE.HemisphereLight('#fff', '#000', Math.PI);                 // x PI: three's Lambert BRDF is albedo / PI
  root.add(sun, hemi); let scene = root;                                          // `scene` = where new things go: the root, or the set being built (beginSet)

  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: opts.samples ?? 4, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
  const rtAO = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const U = { tDepth: { value: rt.depthTexture }, projInv: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2(W, H) } };
  const aoPass = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: AO_FRAG, depthTest: false, depthWrite: false, uniforms: { ...U, radius: { value: 0.45 }, pxPerM: { value: 1 }, far: { value: 5000 } } }));
  const outPass = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: OUT_FRAG, depthTest: false, depthWrite: false,
    uniforms: { ...U, tColor: { value: rt.texture }, tAO: { value: rtAO.texture }, aoTint: { value: new THREE.Color() }, aoK: { value: 1 }, exposure: { value: 1 }, gamma: { value: 1 }, saturation: { value: 1 },
      lift: { value: new THREE.Color() }, hazeC: { value: new THREE.Color() }, hazeK: { value: new THREE.Vector3() }, shadeT: { value: new THREE.Vector3(1, 1, 1) }, shadeK: { value: new THREE.Vector3() }, shadeW: { value: 1 }, shadeE: { value: 1 }, contactTint: { value: new THREE.Color() }, viewInv: { value: new THREE.Matrix4() }, contacts: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } } }));
  const contacts = outPass.material.uniforms.contacts.value, feetNow = [];   // the figures updated for THIS picture claim the 8 slots (was: the first 8 ever made, kept stale when their set was not drawn)

  const skyU = { zenith: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, cloudShade: { value: new THREE.Color() }, hill: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3() }, stops: { value: new THREE.Vector2(0.2, 0.55) }, clouds: { value: 0.4 }, hills: { value: 0 }, towers: { value: 0 }, time: { value: 0 },
    moonDir: { value: new THREE.Vector3(0, 1, 0) }, moonC: { value: new THREE.Color() }, moonR: { value: 0 }, stars: { value: 0 } };
  const raw = (u, hex) => u.value.setHex(parseInt(hex.slice(1), 16), THREE.LinearSRGBColorSpace);      // keep the sRGB numbers: the shader mixes in sRGB
  // below the horizon: the visible dome carries on with the horizon colour, the env map gets hemi.ground (metal undersides stay plum-dark)
  const skyMat = (below) => new THREE.ShaderMaterial({ uniforms: { ...skyU, below: below ?? skyU.horizon, env: { value: below ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, fragmentShader: SKY_FRAG,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat()); dome.renderOrder = -100; dome.frustumCulled = false; root.add(dome);
  const envScene = new THREE.Scene(); const envBelow = { value: new THREE.Color() }; envScene.add(new THREE.Mesh(dome.geometry, skyMat(envBelow)));
  const pmrem = new THREE.PMREMGenerator(renderer), envMats = new Set(), envs = new Map(); let env = null, envKey = '';

  let L, sunDir = [0, 1, 0], sunE = [1, 1, 1], A = [0, 0, 0], G = [0, 0, 0];
  const hemiAt = (ny) => A.map((a, i) => G[i] + (a - G[i]) * (0.5 + 0.5 * ny));
  const merge = (a, b) => { for (const k in b) if (!(k in DAY)) throw new Error(`setLook: unknown key "${k}" (have: ${Object.keys(DAY).join(', ')})`); return Object.fromEntries(Object.keys(DAY).map((k) => [k, { ...a[k], ...b?.[k] }])); };
  function setLook(look) {                                                         // a name, or partial overrides of the current look; per shot or per frame (env map rebuilt only when the sky changes)
    if (typeof look === 'string' && !LOOKS[look]) throw new Error(`setLook: unknown look "${look}" (have: ${Object.keys(LOOKS).join(', ')})`);
    L = typeof look === 'string' ? merge(LOOKS[look], {}) : merge(L, look);
    sunDir = dirOf(L.sun.az, L.sun.el); A = hexLin(L.hemi.sky); G = hexLin(L.hemi.ground);
    // auto sun: top face in sun = white; below ~45 deg elevation the sun-facing VERTICAL face is held at white instead (top faces then get less: ask predict())
    const side = hemiAt(0), ch = Math.hypot(sunDir[0], sunDir[2]);
    sunE = (L.sun.color ? hexLin(L.sun.color) : A.map((a, i) => Math.min((1 - a) / Math.max(sunDir[1], 1e-3), (1 - side[i]) / Math.max(ch, 1e-3)))).map((v, i) => v * L.sun.intensity * hexLin(L.sun.tint)[i]);
    sun.position.set(...sunDir); sun.color.setRGB(...sunE); sun.intensity = Math.PI;
    hemi.color.setRGB(...A); hemi.groundColor.setRGB(...G);
    for (const k of ['zenith', 'mid', 'horizon', 'cloud', 'cloudShade', 'hill']) raw(skyU[k], L.sky[k]); raw(envBelow, L.hemi.ground); skyU.clouds.value = L.sky.clouds; skyU.hills.value = L.sky.hills; skyU.towers.value = L.sky.towers; skyU.stops.value.set(...L.sky.stops); skyU.sunDir.value.set(...sunDir);
    raw(skyU.moonC, L.sky.moonColor); skyU.moonR.value = L.sky.moon * Math.PI / 180; skyU.stars.value = L.sky.stars; skyU.moonDir.value.set(...(L.sky.moonAt ? dirOf(...L.sky.moonAt) : sunDir));
    const o = outPass.material.uniforms; o.aoTint.value.set(L.ao.tint); o.aoK.value = L.ao.intensity; o.exposure.value = L.grade.exposure; o.gamma.value = L.grade.gamma; o.saturation.value = L.grade.saturation;
    { const t = hexLin(L.grade.shadeTint ?? '#ffffff'), y = Math.max(...t); o.shadeT.value.set(t[0] / y, t[1] / y, t[2] / y); o.shadeK.value.set(L.grade.shadeTint ? L.grade.shadeAmount : 0, L.grade.shadeTo, L.grade.shadeGreenTo ?? L.grade.shadeTo); o.shadeW.value = L.grade.shadeWarm ?? 1; o.shadeE.value = L.grade.shadeEarth ?? 1; }
    raw(o.lift, L.grade.lift); raw(o.hazeC, L.haze.color ?? L.sky.horizon); o.hazeK.value.set(L.haze.density, L.haze.start, L.haze.max); o.contactTint.value.set(L.contact.tint).lerp(new THREE.Color(1, 1, 1), 1 - L.contact.strength);
    aoPass.material.uniforms.radius.value = L.ao.radius;
    const key = JSON.stringify([L.sky, L.hemi.ground, L.sun.az, L.sky.moon && !L.sky.moonAt ? L.sun.el : 0]);
    if (key !== envKey && envMats.size) { envKey = key;                           // one env map per sky, kept: a dissolve alternates two looks every frame (a look arc makes one per frame: the oldest is dropped)
      if (!envs.has(key)) { if (envs.size >= 8) { const old = envs.keys().next().value; envs.get(old).dispose(); envs.delete(old); } envs.set(key, pmrem.fromScene(envScene, 0, 0.1, 1000).texture); }
      env = envs.get(key); for (const m of envMats) m.envMap = env; }
  }
  setLook(typeof opts.look === 'string' ? opts.look : 'day'); if (opts.look && typeof opts.look === 'object') setLook(opts.look);   // overrides start from day

  // ---- colour mapping helpers (linear model above + grade) ----
  const E = ({ normal = [0, 1, 0], shadow = false } = {}) => { const nl = Math.max(0, normal[0] * sunDir[0] + normal[1] * sunDir[1] + normal[2] * sunDir[2]); return hemiAt(normal[1]).map((h, i) => h + (shadow ? 0 : sunE[i] * nl)); };
  const grade = (c) => { const g = c.map((v) => Math.max(v * L.grade.exposure, 0) ** L.grade.gamma), y = 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2]; return g.map((v) => y + (v - y) * L.grade.saturation); };
  const liftS = () => { const n = parseInt(L.grade.lift.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => v / 255); };
  const predict = (albedo, o) => { const e = E(o), k = liftS(); return '#' + grade(hexLin(albedo).map((a, i) => a * e[i])).map((v, i) => Math.round((k[i] + l2s(clamp(v)) * (1 - k[i])) * 255).toString(16).padStart(2, '0')).join(''); };
  // albedo for a wanted on-screen hex (exact when grade is neutral); clipped = the look cannot reach it (albedo would exceed 1)
  const albedoFor = (hex, o) => { const e = E(o), k = liftS(), n = parseInt(hex.slice(1), 16), a = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v, i) => s2l(clamp((v / 255 - k[i]) / (1 - k[i]))) ** (1 / L.grade.gamma) / L.grade.exposure / e[i]); return { hex: linHex(a), clipped: a.some((v) => v > 1.001) }; };
  // one albedo cannot hit an arbitrary lit AND shade hex: the shade is albedo x ambient. -> the albedo for `lit`, the shade it will give,
  // and the hemi.sky that would make `shade` exact for that normal (feed measured pairs in, average, put it in the look)
  const solve = ({ lit, shade, normal = [0, 1, 0] }) => { const a = albedoFor(lit, { normal }), al = hexLin(a.hex), k = 0.5 + 0.5 * normal[1];
    return { albedo: a.hex, clipped: a.clipped, shade: predict(a.hex, { normal, shadow: true }), hemiSkyForShade: shade && linHex(hexLin(shade).map((s, i) => (s / al[i] - G[i] * (1 - k)) / Math.max(k, 1e-3))) }; };

  // ---- materials ----
  // any built-in lit material (or a lights: true ShaderMaterial that includes <dithering_fragment>): writes its AO weight into the lit mask
  function patch(m, { ao = 1 } = {}) {
    m.defines = { ...m.defines, LIT_AO: ao.toFixed(3) };                           // a define: part of the program key
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = LIT_AO;'); };
    m.customProgramCacheKey = () => 'lit|' + (prev ? prev.toString() : '');
    return m;
  }
  // material({ color: albedo hex | lit: wanted hex on `normal` in sun, roughness, metalness, ao: AO weight 0..1, env: reflections, ...three params })
  // matte (default) = MeshLambertMaterial: exactly albedo x E. roughness / metalness given = MeshStandardMaterial (+ sky env map when metal).
  function material({ color, lit: want, normal, ao = 1, roughness, metalness, env: useEnv, ...rest } = {}) {
    const hex = want ? albedoFor(want, { normal }).hex : color ?? '#888', pbr = roughness != null || metalness != null;
    const m = pbr ? new THREE.MeshStandardMaterial({ color: hex, roughness: roughness ?? 1, metalness: metalness ?? 0, ...rest }) : new THREE.MeshLambertMaterial({ color: hex, ...rest });
    if (useEnv ?? metalness > 0) { envMats.add(m); envKey = ''; setLook({}); }
    return patch(m, { ao });
  }
  // unlit things (character cards, UI-like sprites, kit MeshBasicMaterial props): keep their colour, write 0 into the lit mask
  // A ShaderMaterial tagged userData.flat (fx.js) writes raw sRGB: its output is decoded to linear here and its blend mode is rebuilt so that
  // alpha only ever REMOVES lit mask (paint over) or leaves it (additive). Premultiplied mixes (alpha 1 = paint, 0 = add) are exact at both ends.
  function flatMaterial(m) {
    if (m.userData.flatDone) return m; m.userData.flatDone = true; m.toneMapped = false;
    if (m.isShaderMaterial && m.userData.flat) {
      const add = m.blending === THREE.AdditiveBlending, pre = m.blending === THREE.CustomBlending;
      if (!/void\s+main\s*\(\s*\)/.test(m.fragmentShader)) throw new Error('lit.flat: no "void main()" in a flat shader');
      m.fragmentShader = m.fragmentShader.replace(/void\s+main\s*\(\s*\)/, 'void flatMain()') + `
        vec3 flatDec(vec3 c) { c = max(c, 0.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
        void main() { flatMain(); vec4 c = gl_FragColor; ${pre ? 'float a = clamp(c.a, 0.0, 1.0); gl_FragColor.rgb = mix(flatDec(c.rgb), flatDec(c.rgb / max(a, 1e-3)) * a, a);' : 'gl_FragColor.rgb = flatDec(c.rgb);'} }`;
      Object.assign(m, { blending: THREE.CustomBlending, blendSrc: pre ? m.blendSrc : THREE.SrcAlphaFactor, blendDst: add ? THREE.OneFactor : pre ? m.blendDst : THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, needsUpdate: true });
    } else if (m.transparent) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: m.premultipliedAlpha ? THREE.OneFactor : THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }); else patch(m, { ao: 0 });
    return m;
  }
  const flat = (object) => { object.traverse((o) => { for (const m of [o.material].flat()) if (m) flatMaterial(m); }); return object; };

  // ---- flat character in the lit world ----
  const mods = [], lamps = [], _r = new THREE.Vector3(), characters = [], shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };                    // characters: { feet(frame) -> [x, z, radius, strength] } per addCharacter (grass.js darkens and parts its blades round them)
  // ---- what light a flat figure takes ----
  // key = the screen direction toward the sun / moon, pulled toward the TWO strongest lamps at the figure's chest by their levels (a lamp each side -> the key points up between them);
  // band = skin x lavender ratio (0.917, 0.89, 0.927) x 0.97 x mix(1, hemi.sky / max, 0.05) (measured band / fill per channel: day 0.88 / 0.85 / 0.90, night 0.87 / 0.86 / 0.94, lamp 0.91 / 0.90 / 0.95);
  // body edge x 0.9 of that; lamp level = (E_lamp - 0.05) / 0.35, E_lamp = I / d^decay x colour luma; warm cast = the two levels summed (max 1). no rim stroke (it read as a stray amber arc)
  const _warm = new THREE.Color('#f4e0d2'), _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _ch = new THREE.Vector3(), _lp = new THREE.Vector3();
  function charLight(ch, frame, camera, S) {
    const on = L.character.light ?? 1; if (!(on > 0)) { ch.lightLevel = 0; return null; }
    const p = ch.probe(frame); _ch.set(p.feet[0], p.feet[1] + 0.62 * p.up, p.feet[2]);
    _cr.set(1, 0, 0).applyQuaternion(camera.quaternion); _cu.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const top = [];                                                                // [E, screen x, screen y] of the two strongest lamps
    for (const l of lamps) { if (!l.lit() || !shown(l.p)) continue; const P = l.p; P.getWorldPosition(_lp); const d = Math.max(_lp.distanceTo(_ch), 0.25);
      let E = P.intensity / d ** P.decay * (0.2126 * P.color.r + 0.7152 * P.color.g + 0.0722 * P.color.b); if (P.distance > 0) E *= clamp(1 - (d / P.distance) ** 4) ** 2;
      _lp.sub(_ch); top.push([E, _lp.dot(_cr), _lp.dot(_cu)]); top.sort((a, b) => b[0] - a[0]); top.length = Math.min(top.length, 4); }
    // the 2nd and 3rd strongest lamps share the second slot near a tie (a hard swap turned the figure's key in one frame): weight 1 / 0.5 at the tie / 0
    { const t = top.length > 2 ? (top[1][0] + top[2][0]) / 2 : 0, cap = top.length > 3 ? top[3][0] : 0;
      for (const l of top) l[3] = t > 0 ? clamp(0.5 + (l[0] - t) / (0.2 * t)) * clamp((l[0] - cap) / (0.1 * t)) : 1; }
    const sx = sunDir[0] * _cr.x + sunDir[1] * _cr.y + sunDir[2] * _cr.z, sy = sunDir[0] * _cu.x + sunDir[1] * _cu.y + sunDir[2] * _cu.z, sl = Math.hypot(sx, sy), ks = clamp(sl / 0.35);
    const flip = S?.facing === 'right' ? -1 : 1; let kx = -0.37 * flip * (1 - ks) + (sl > 1e-3 ? sx / sl : 0) * ks, ky = 0.93 * (1 - ks) + (sl > 1e-3 ? sy / sl : 0) * ks;   // no clear key: the old fixed band
    const lv = top.map(([E, x, y, w]) => (Math.hypot(x, y) > 1e-3 ? clamp((E - 0.05) / 0.35) * on * w : 0)), sum = lv.reduce((a, b) => a + b, 0); ch.lightLevel = Math.min(1, sum);
    if (sum > 0) { const w0 = 1 - Math.min(1, Math.max(...lv)); let ax = kx * w0, ay = ky * w0;   // weighted sum of unit directions: the base key keeps what the strongest lamp leaves
      top.forEach(([, x, y], i) => { const n = Math.hypot(x, y) || 1; ax += x / n * lv[i]; ay += y / n * lv[i]; }); if (Math.hypot(ax, ay) > 0.05) { kx = ax; ky = ay; } else { kx = 0; ky = 1; } }
    const kl = Math.hypot(kx, ky) || 1;
    const hs = hexLin(L.hemi.sky).map(l2s), hm = Math.max(...hs, 1e-3), band = hs.map((v, i) => [0.917, 0.89, 0.927][i] * 0.97 * (1 + (v / hm - 1) * 0.05));   // the kit's lavender ratio (#e6dbe3 / #fbf6f5) x 0.97, 5 % toward the ambient hue
    return { x: kx / kl, y: ky / kl, band, body: band.map((v) => v * 0.9) };
  }
  // ---- the flat card RECEIVES cast shadows. A multiply overlay on the card samples the sun / lamp shadow maps (no 3D shading: one flat colour per pixel).
  // Only NEAR occluders count: each pixel's lookup starts `selfOff` metres toward the light (its own caster cards stand inside the figure: nothing nearer shadows it), and a
  // second one `reach` metres (look.character.reach, 2.5) up the same ray: blocked at the first and open at the second = something between = a near occluder. (A per-figure
  // reach test at the chest was tried: a window's far edge then laid a full shadow on a head whose chest was in the sun patch.) A room's walls or a building far up-sun leave the figure
  // white (figures in a room's fill or a big shade stay white; a shadow ACROSS a figure comes from something next to it).
  // share = light blocked near / light that reaches the reach point (luma of sun + lamps by distance + hemi + ambient); card x mix(1, look.character.shadow, min(1, 1.25 x share) x receive).
  // shortcut: a prop held within ~0.5 m of the body casts nothing on it.
  const RECV_V = `#include <common>
    #include <shadowmap_pars_vertex>
    varying vec2 vUv; varying vec3 vView, vWorld;
    void main() { vUv = uv;
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      #include <worldpos_vertex>
      #include <shadowmap_vertex>
      vView = mvPosition.xyz; vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; }`;
  const RECV_F = `uniform sampler2D map; uniform vec3 umbra, sunW; uniform float amount, selfOff, reach; varying vec2 vUv; varying vec3 vView, vWorld;
    #include <common>
    #include <packing>
    #include <bsdfs>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    #if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
      #if defined( SHADOWMAP_TYPE_PCF )
        float sunAt(sampler2DShadow sm, SunLightShadow s, int idx, vec3 wp) {
      #else
        float sunAt(sampler2D sm, SunLightShadow s, int idx, vec3 wp) {
      #endif
        vec4 swp = vec4(wp + vSunShadowWorldNormal * s.shadowNormalBias, 1.0); float vd = vSunShadowWorldPosition.w, sh = 1.0; int co = idx * SUN_LIGHT_CASCADES;
        for (int i = SUN_LIGHT_CASCADES - 1; i >= 0; i--) { vec4 c = sunShadowCascade[co + i];
          if (vd >= c.x && vd < c.y) { float cs = getShadow(sm, s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, sunShadowMatrix[co + i] * swp); sh = mix(cs, sh, smoothstep(c.z, c.y, vd)); } }
        return sh; }
    #endif
    void main() {
      float a = texture2D(map, vUv).a; if (a < 0.02) discard;
      float tot = lum(ambientLightColor), blk = 0.0;
      #if NUM_HEMI_LIGHTS > 0
        for (int i = 0; i < NUM_HEMI_LIGHTS; i++) tot += 0.5 * lum(hemisphereLights[i].skyColor + hemisphereLights[i].groundColor);
      #endif
      #if NUM_SUN_LIGHTS > 0
        for (int i = 0; i < NUM_SUN_LIGHTS; i++) tot += lum(sunLights[i].color);
      #endif
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) tot += lum(pointLights[i].color) * getDistanceAttenuation(length(pointLights[i].position - vView), pointLights[i].distance, pointLights[i].decay);
      #endif
      #ifdef USE_SHADOWMAP
        float e, mn, mf;
        #if NUM_SUN_LIGHT_SHADOWS > 0
          #pragma unroll_loop_start
          for (int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i++) { e = lum(sunLights[i].color);
            mn = sunAt(sunShadowMap[i], sunLightShadows[i], UNROLLED_LOOP_INDEX, vWorld + sunW * selfOff); mf = sunAt(sunShadowMap[i], sunLightShadows[i], UNROLLED_LOOP_INDEX, vWorld + sunW * reach);
            tot -= e * (1.0 - mf); blk += e * max(mf - mn, 0.0); }
          #pragma unroll_loop_end
        #endif
        #if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
          PointLightShadow pls; vec4 pc; vec3 pn; float pl, nr;
          #pragma unroll_loop_start
          for (int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i++) { pls = pointLightShadows[i]; pc = vPointShadowCoord[i]; pl = length(pc.xyz); pn = pc.xyz / max(pl, 1e-4);
            e = lum(pointLights[i].color) * getDistanceAttenuation(length(pointLights[i].position - vView), pointLights[i].distance, pointLights[i].decay);
            nr = pls.shadowCameraNear + 0.05;                                       // lookups stay outside the shadow camera's near range
            mn = getPointShadow(pointShadowMap[i], pls.shadowMapSize, pls.shadowIntensity, pls.shadowBias, pls.shadowRadius, vec4(pc.xyz - pn * clamp(pl - nr, 0.0, selfOff), pc.w), pls.shadowCameraNear, pls.shadowCameraFar);
            mf = pl - nr <= reach ? 1.0 : getPointShadow(pointShadowMap[i], pls.shadowMapSize, pls.shadowIntensity, pls.shadowBias, pls.shadowRadius, vec4(pc.xyz - pn * reach, pc.w), pls.shadowCameraNear, pls.shadowCameraFar);   // a lamp nearer than reach: nothing is 'far'
            tot -= e * (1.0 - mf); blk += e * max(mf - mn, 0.0); }
          #pragma unroll_loop_end
        #endif
      #endif
      float d = clamp(1.25 * blk / max(tot, 1e-4), 0.0, 1.0) * amount * a;
      gl_FragColor = vec4(mix(vec3(1.0), umbra, d), 1.0); }`;
  function receiver(card) {
    const m = new THREE.ShadowMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });   // card x colour; the lit mask (alpha) is kept
    const u = { map: { value: card.material.map }, umbra: { value: new THREE.Color() }, amount: { value: 0 }, selfOff: { value: 0.5 }, reach: { value: 2.5 }, sunW: { value: new THREE.Vector3() } };
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = RECV_V; sh.fragmentShader = RECV_F; }; m.customProgramCacheKey = () => 'charRecv'; m.userData.flatDone = true;   // lit.flat() over a group must not rebuild its blend
    const r = new THREE.Mesh(card.geometry, m); r.receiveShadow = true; r.frustumCulled = false; r.renderOrder = card.renderOrder; r.userData.u = u; card.add(r);   // same renderOrder and place as the card: drawn right after it
    return r;
  }
  // lit.addCharacter(createCharacter({ ...PRESETS.x, shadow: false }), { sink: 0.06 }) -> the character; return it from build() like any character.
  // kit createCharacter(): card stays unlit and hex-exact, is depth-tested (grass in front hides the feet), and a copy of the drawing (feet on the
  // drawn feet, body turned to the sun: warp in addCharacter) casts a real shadow into the shadow maps. Create the character with { shadow: false } (a kit shadow mesh is hidden anyway).
  // contact: radius factor of the feet-darkening disc (x look.contact.radius x character scale; 0 = none, max 8 characters with one).
  // shadowFat: metres the cast shadow's silhouette is widened (0 = the exact drawing: thin legs then throw almost no shadow).
  // sink: metres the figure stands below its `pos` (0.06 in a meadow: blade tips cross the shins; keep 0 on hard ground).
  // look.character.tint (night) multiplies the card and wins over the kit's own `tint` key.
  // floorShadow: { dir: [x, z] the way the shadow falls on the floor (default: away from the look's sun), length: metres of shadow per metre of figure (0.75),
  //   color: '#5b5a8e' (what the floor is MULTIPLIED by: the set's shade colour), y: 0.012 } -> the figure's own silhouette laid on the floor from its feet, hard-edged, darkening
  //   whatever is there (carpet pattern, a sun patch). For a room lit by lamps, where the sun shadow map gives a flat card no body shadow (9 lamps wash each other's shadows out,
  //   and the card is edge-on to most of them): name ONE key direction per set and give every figure of the set the same one. It lies on the floor plane only (furniture hides it).
  // light (default true): the flat drawing takes the set's light - its shade band and body shade on the side away from the key (sun / moon, or the nearest
  //   two strongest lamps), band colour from the look's ambient (hemi.sky) and a warm cast under lamps. false = the old fixed drawing.
  // receive (default true): shadows of bars, posts, props and other figures fall ACROSS the drawing (see receiver above); false = the old card that never darkens.
  // SHADOW-DETACHED (render.mjs --probe): metres between the drawn feet and where the figure's shadows start. Every opaque foot column of the CURRENT drawing, on the
  // visible card, against the same texel of each caster card pushed along each shadow-casting light (sun, shadowing lamps) onto the ground, and of the floorShadow.
  // -> null (hidden) | { gap, what, stale: a shadow mesh drawing another texture than the card }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _g = new THREE.Vector3(), _w = new THREE.Vector3(), _fw = new THREE.Vector3();   // shadowGap / atUV scratch
  function atUV(mesh, u, v, out) {                                               // the mesh's world point at texture (u, v): a PlaneGeometry of any segment counts, positions as they are now
    const P = mesh.geometry.attributes.position, T = mesh.geometry.attributes.uv, nx = (mesh.geometry.parameters.widthSegments ?? 1) + 1, c = Math.min(Math.floor(u * (nx - 1)), nx - 2), f = u * (nx - 1) - c; let lo = -1, hi = -1;
    for (let i = 0; i < P.count; i += nx) { const tv = T.getY(i); if (tv <= v && (lo < 0 || tv > T.getY(lo))) lo = i; if (tv >= v && (hi < 0 || tv < T.getY(hi))) hi = i; }
    if (lo < 0) lo = hi; if (hi < 0) hi = lo; const row = (i, o) => o.fromBufferAttribute(P, i + c).lerp(_g.fromBufferAttribute(P, i + c + 1), f);
    row(lo, out); row(hi, _w); const dv = T.getY(hi) - T.getY(lo); out.lerp(_w, dv > 1e-6 ? (v - T.getY(lo)) / dv : 0); return out.applyMatrix4(mesh.matrixWorld);
  }
  function shadowGap(ch, card, frame, tree, casters, fs) {
    const p = ch.probe(frame); if (!p.visible || !tree() || !card.visible) return null;
    ch.object.updateMatrixWorld(true); const cv = card.material.map.image, H = card.geometry.parameters.height, W = card.geometry.parameters.width;
    const yf = card.worldToLocal(_fw.set(...p.feet)).y, vf = 0.5 + yf / H, row = Math.round((1 - vf) * cv.height), band = Math.round(0.15 * cv.width / 3.84);   // 3.84 heads across the card
    const px = cv.getContext('2d').getImageData(0, Math.max(0, row - band), cv.width, Math.min(band + 2, cv.height - Math.max(0, row - band))), us = [];
    for (let x = 0; x < cv.width; x += 4) for (let y = 0; y < px.height; y++) if (px.data[(y * cv.width + x) * 4 + 3] > 128) { us.push((x + 0.5) / cv.width); break; }
    const lights = []; if (sun.intensity > 0) lights.push((P) => P.sub(_a.set(...sunDir).multiplyScalar((P.y - p.feet[1]) / sunDir[1])));
    for (const l of lamps) if (l.p.castShadow && l.p.shadow.intensity > 0 && shown(l.p)) { const Lp = l.p.getWorldPosition(new THREE.Vector3()); if (Lp.y > p.feet[1] + 0.05) lights.push((P) => { const r = (Lp.y - p.feet[1]) / Math.max(Lp.y - P.y, 1e-3); return P.sub(Lp).multiplyScalar(r).add(Lp); }); }   // a lamp at or under the floor throws no figure shadow on it
    const shadows = [...casters.filter((c) => c.castShadow).flatMap((c) => lights.map((f) => [c === casters[0] ? 'cast' : 'cast2', f])), ...(fs && fs.visible ? [['floorShadow', null]] : [])];
    let gap = 0, what = '', stale = [...casters, fs].some((m) => m && (m.material.map ?? m.material.uniforms?.map.value) !== card.material.map);
    for (const u of us) { card.localToWorld(_b.set((u - 0.5) * W, yf, 0));
      for (const [name, f] of shadows) { const S = atUV(name === 'floorShadow' ? fs : name === 'cast' ? casters[0] : casters[1], u, vf, new THREE.Vector3()); if (f) f(S);
        const d = Math.hypot(S.x - _b.x, S.z - _b.z); if (d > gap) { gap = d; what = name; } } }
    return { gap: +gap.toFixed(3), what, stale, tol: +(0.08 * p.size / (ch.stateAt?.(frame).pose.headScale ?? 1)).toFixed(3) };
  }
  function addCharacter(ch, { castShadow = true, contact = 1, sink = 0, shadowFat = 0.04, floorShadow = null, light = true, receive = true } = {}) {
    ch.object.position.y -= sink;
    const card = ch.object.children[0]; flat(card);
    for (const c of ch.object.children.slice(1)) c.visible = false;               // the kit's painted ground shadow
    const rc = receive ? receiver(card) : null;
    // (shadows beside the feet): the casters and the floorShadow are ONE warped copy of the card, rewritten every frame (warp below).
    const gp = card.geometry.parameters, grid = new THREE.PlaneGeometry(gp.width, gp.height, 12, 160), base = grid.attributes.position.array.slice();   // fine grid: each cell stays nearly a parallelogram (no zigzag in the texture across a cell's diagonal)
    const caster = new THREE.Mesh(grid, new THREE.MeshBasicMaterial({ map: card.material.map, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
    caster.castShadow = castShadow; caster.frustumCulled = false; const caster2 = caster.clone(); ch.object.add(caster, caster2); scene.add(ch.object);   // two copies shadowFat apart: the 3 cm legs would vanish in the penumbra
    const inner = ch.update.bind(ch), tree = () => { for (let o = ch.object; o; o = o.parent) if (!o.visible) return false; return true; };
    let fs = null; if (floorShadow) { const o = floorShadow === true ? {} : floorShadow;
      fs = new THREE.Mesh(grid.clone(), new THREE.ShaderMaterial({ uniforms: { map: { value: card.material.map }, col: { value: new THREE.Color(o.color ?? '#5b5a8e') } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,   // floor x col; the lit mask (alpha) is kept
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform sampler2D map; uniform vec3 col; varying vec2 vUv; void main(){ if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(col, 1.0); }' }));
      fs.frustumCulled = false; fs.renderOrder = 9; fs.userData.o = o; ch.object.add(fs); }
    const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _o = new THREE.Vector3(), _t = new THREE.Vector3(), _pp = new THREE.Vector3(), _xb = new THREE.Vector3();
    // warp: the drawing laid out from the feet `o` with height along `up` (metres per metre of drawing). Its right runs along `xf` (the visible card's right) at the feet and turns to `xb`
    // (across the light) by the hips (1.3 heads up): every foot casts from exactly where it is drawn, the body keeps its full width toward the light (a card edge-on to it casts a line)
    const warp = (geo, o, xf, xb, up, k, yOff, D) => { const P = geo.attributes.position;
      for (let i = 0; i < P.count; i++) { const a = base[3 * i], b = base[3 * i + 1] + yOff, t = Math.min(Math.max((b / D - 0.1) / 1.2, 0), 1);
        _xb.copy(xf).lerp(xb, t * t * (3 - 2 * t)).normalize(); _t.copy(o).addScaledVector(_xb, a * k).addScaledVector(up, b * k); P.setXYZ(i, _t.x, _t.y, _t.z); }
      P.needsUpdate = true; geo.computeBoundingSphere(); };
    if (light && ch.lightBy) ch.lightBy((frame, camera, S) => charLight(ch, frame, camera, S));
    characters.push({ ch, feet(frame) { const p = ch.probe(frame); return [p.feet[0], p.feet[2], 0.34 * card.scale.x, p.visible && tree() ? 1 : 0]; } });
    ch.update = (t, frame, camera) => { card.material.color.set('#ffffff'); inner(t, frame, camera);     // the stage calls it (once per pass: the look may differ between the two passes of a dissolve)
      const p = ch.probe(frame), k = card.scale.x, D = p.size / k;                                  // D: metres per head of the unscaled drawing
      _x.set(1, 0, 0).applyQuaternion(card.quaternion); _y.set(0, 1, 0).applyQuaternion(card.quaternion); _o.set(...p.feet).sub(ch.object.position);   // the card's right / up, the feet (object space)
      const yOff = _t.copy(card.position).sub(_o).dot(_y) / k;                                                                                       // the quad's centre is that far above the feet
      _pp.set(sunDir[2], 0, -sunDir[0]); if (_pp.lengthSq() < 1e-6) _pp.copy(_x); _pp.normalize(); if (_pp.dot(_x) < 0) _pp.negate();             // across the sun, on the drawing's side
      warp(caster.geometry, _o, _x, _pp, _y, k, yOff, D);
      for (const [c, s] of [[caster, 0.5], [caster2, -0.5]]) { c.position.copy(_pp).multiplyScalar(s * shadowFat); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1); }   // two copies shadowFat apart, across the light: the 3 cm legs would vanish in the penumbra
      if (rc) { const u = rc.userData.u, off = 0.25 * card.geometry.parameters.width * card.scale.x + shadowFat; u.umbra.value.set(L.character.shadow ?? '#9895af'); u.amount.value = L.character.receive ?? 1; u.selfOff.value = off; u.reach.value = Math.max(L.character.reach ?? 2.5, off + 0.1); u.sunW.value.set(...sunDir); }
      if (L.character.tint) card.material.color.set(L.character.tint);
      else if (light && ch.lightLevel > 0) card.material.color.lerp(_warm, 0.5 * ch.lightLevel);           // under a lamp a daylight-white figure warms toward the night cream
      if (fs) { const o = fs.userData.o, len = o.length ?? 0.75, d = o.dir ?? [-sunDir[0], -sunDir[2]], n = Math.hypot(d[0], d[1]) || 1;           // the drawing laid flat along `dir` from the feet
        _y.set(d[0] / n * len, 0, d[1] / n * len); _x.y = 0; if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); _x.normalize(); _pp.set(-_y.z, 0, _y.x).normalize(); if (_pp.dot(_x) < 0) _pp.negate();
        warp(fs.geometry, _o.setY(_o.y + (o.y ?? 0.012)), _x, _pp, _y, k, yOff, D); fs.visible = card.visible; }
      if (contact > 0) { if (p.visible && tree()) feetNow.push([p.feet[0], p.feet[1] + sink, p.feet[2], L.contact.radius * contact * card.scale.x]); } };
    ch.shadowGap = (frame) => shadowGap(ch, card, frame, tree, [caster, caster2], fs); ch.shadowMeshes = [caster, caster2, fs].filter(Boolean);   // meshes: for the probe's selftest
    return ch;
  }

  // ---- local light effects (no full-frame bloom: none measured) ----
  // glow(pos, { radius: core radius in metres, core, halo }): additive billboard with the measured lantern profile (halo gone by ~2 core radii)
  function glow(pos, { radius = 0.12, core = '#fefcf1', halo = '#ffe98f', span = 3.2 } = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * radius * span, 2 * radius * span), new THREE.ShaderMaterial({ uniforms: { core: { value: new THREE.Color(core) }, halo: { value: new THREE.Color(halo) }, span: { value: span } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    m.position.set(...pos); m.renderOrder = 19; scene.add(m); mods.push({ update(t, f, camera) { m.quaternion.copy(camera.quaternion); } });   // 19: before the character cards (20) - a glow never draws over a flat character
    return m;
  }
  // lamp(pos, { color, intensity: irradiance (x white) on a facing surface 1 m away, distance: cut-off, glow: core radius | 0, castShadow })
  // pool on a surface d metres away: albedo x color x intensity x cos / d^2 (x three's distance window)
  function lamp(pos, { color = '#ffb46a', intensity = 1.2, distance = 7, glow: g = 0.12, castShadow = false, ...glowOpts } = {}) {
    const p = new THREE.PointLight(color, intensity * Math.PI, distance, 2); p.position.set(...pos); p.shadow.mapSize.set(1024, 1024); p.shadow.bias = -0.002; p.shadow.radius = 3; scene.add(p);
    // the look owns gain, fall-off and shadows (look.lamps): three reads these three properties every frame, callers keep WRITING their own values (shiny.lantern / fire do)
    let I = p.intensity, D = p.decay, C = castShadow; const st = { p, rank: Infinity, sk: 1, lit: () => I > 0 }; lamps.push(st);
    const casts = () => { const n = L.lamps.shadows; return n == null ? C : n === true ? st.rank < Infinity : st.sk > 0; };   // (three's shadow camera starts 0.5 m from the light: a lantern's own frame casts nothing)
    Object.defineProperties(p, { intensity: { get: () => I * L.lamps.gain * (L.lamps.decay == null ? 1 : LAMP_PIVOT ** (L.lamps.decay - D)), set: (v) => { I = v; } },
      decay: { get: () => L.lamps.decay ?? D, set: (v) => { D = v; } }, castShadow: { get: () => I > 0 && casts(), set: (v) => { C = v; } } });
    return { light: p, glow: g ? glow(pos, { radius: g, ...glowOpts }) : null };
  }

  // gobo({ at: [x, z], kind: 'trees' | 'wall', count = 3, spread = 7, height = 5.5, seed = 1 }): INVISIBLE shadow casters placed up-sun so that
  // their shadow falls on `at` (follows the look's sun; tree crowns sway with t). 'trees' = dappled crowns + trunk bands across `spread` metres,
  // 'wall' = one straight shadow edge through `at`. They sit height / tan(sun elevation) metres toward the sun: keep that < shadow.distance.
  function gobo({ at = [0, 0], kind = 'trees', count = 3, spread = 7, height = 5.5, seed = 1 } = {}) {
    let sd = seed * 7919 + 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), crowns = [];
    const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.frustumCulled = false; g.add(m); return m; };
    if (kind === 'wall') add(new THREE.BoxGeometry(spread * 6, height, 0.5), 0, -height / 2, 0);      // top edge at the group origin -> the shadow edge passes through `at`
    else for (let i = 0; i < count; i++) { const x = ((i + 0.5) / count - 0.5) * spread + (rnd() - 0.5) * spread / count * 0.6, z = (rnd() - 0.5) * 3, r = 0.13 * height;   // crowns narrower than their spacing: at low sun the shadows stretch into bands along the sun
      add(new THREE.CylinderGeometry(0.13, 0.2, height, 8), x, -height / 2, z);
      for (let j = 0; j < 9; j++) crowns.push(add(new THREE.IcosahedronGeometry(r * (0.4 + 0.45 * rnd()), 1), x + (rnd() - 0.5) * 1.5 * r, (rnd() - 0.4) * 1.6 * r, z + (rnd() - 0.5) * 2.2 * r)); }
    for (const c of crowns) c.userData = { x: c.position.x, ph: rnd() * 6.283 };
    scene.add(g); mods.push({ update(t) { const ch = Math.max(Math.hypot(sunDir[0], sunDir[2]), 1e-3), d = height * ch / Math.max(sunDir[1], 0.05);
      g.position.set(at[0] + sunDir[0] / ch * d, height, at[1] + sunDir[2] / ch * d); g.rotation.y = Math.atan2(sunDir[0], sunDir[2]);
      for (const c of crowns) c.position.x = c.userData.x + 0.06 * Math.sin(t * 1.3 + c.userData.ph); } });
    return g;
  }

  // lowSun({ camera: [x, y, z], target: [x, y, z] (the subject), side = -1 (sun on the camera's left; 1 = right), key = 40, el = 32, bands = 2, at: [x, z] | null, apply = true,
  //          off, wall }) -> { az, el, look, gobo }: daylight staging for ONE camera in one call. The KEY sun stands on the camera
  //   side, `key` degrees off the view axis (30-50; 0 = flat frontal light, 90 = pure side light), `el` degrees up: every face turned to the camera is sunlit, each figure and prop
  //   throws its shadow across the frame and away from the camera, faces turned to the far side are the cool shade accent. `bands` invisible trees (lit.gobo) lay tree shade over the
  //   lawn between camera and subject, 60 % of the way (0 = none; `at` moves it) - an accent: the subject stays in the sun.
  //   off (legacy, degrees): the old BACK-side sun, `off` degrees from straight behind the subject (el then defaults to 22; wall: [height, metres behind the target] turns it sideways
  //   until a backdrop's shadow stops short of the subject). It leaves every camera-facing face in shade (measured: luma p90 0.48, 27 % of the pixels under V 0.25):
  //   use it only for a set NAMED '..lowsun..' / '..sunset..', never as the daylight of a video.
  //   apply = false only returns the look ({ sun: { az, el } }) - for a set that is switched later. Call it LAST in a set, after setLook('golden') (or 'day').
  function lowSun({ camera, target, side = -1, el = null, key = 40, off = null, wall = null, bands = 2, at = null, apply = true } = {}) {
    const back = off != null; el ??= back ? 22 : 32; if (!back) off = 180 - key;   // key sun: `key` degrees off the view axis ON THE CAMERA SIDE = 180 - key from straight behind the subject
    const xz = (p) => p.length > 2 ? [p[0], p[2]] : p, c = xz(camera), t = xz(target), d = Math.hypot(t[0] - c[0], t[1] - c[1]) || 1, v = [(t[0] - c[0]) / d, (t[1] - c[1]) / d];
    if (wall && back) off = Math.max(off, Math.acos(Math.min(1, 0.65 * wall[1] * Math.tan(el * Math.PI / 180) / wall[0])) * 180 / Math.PI);
    const o = off * Math.PI / 180, sx = v[0] * Math.cos(o) - side * v[1] * Math.sin(o), sz = v[1] * Math.cos(o) + side * v[0] * Math.sin(o);   // view direction turned toward the camera's left / right
    const look = { sun: { az: Math.atan2(sx, sz) * 180 / Math.PI, el } }; if (apply) setLook(look);
    const k = back ? 0.5 : 0.6, g = back ? { spread: bands * 2, height: 2.4 } : { spread: bands * 2, height: 4.2 };   // back sun: small crowns 2 m apart, each a band about 1 m deep; key sun: crowns of 0.2-0.5 m radius whose shadows run from the camera's side across the lawn
    return { ...look.sun, look, gobo: bands > 0 ? gobo({ at: at ?? [c[0] + v[0] * d * k, c[1] + v[1] * d * k], kind: 'trees', count: bands, seed: 3, ...g }) : null };
  }

  // arc({ from, to, set, look: { grade: { saturation: 0.6 }, sky: { zenith: '#232644' }, ... } }) -> stage module: the look runs from what it is to `look`
  // between the two frames and stays (numbers, hex colours and number lists are interpolated; `set` = only while that set is drawn). The kit's grade ramp.
  function arc({ from = 0, to = from, set = null, look }) {
    const mixHex = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
    const mix = (a, b, k) => typeof b === 'number' && typeof a === 'number' ? a + (b - a) * k : Array.isArray(b) ? b.map((v, i) => mix(a[i], v, k)) : typeof b === 'string' && typeof a === 'string' && b[0] === '#' ? mixHex(a, b, k) : k >= 0.5 ? b : a;
    return { update(t, frame, camera, s) { if (set != null && s !== set) return; const k = to > from ? clamp((frame - from) / (to - from)) : frame >= from ? 1 : 0; if (k <= 0) return;
      setLook(Object.fromEntries(Object.entries(look).map(([g, o]) => [g, Object.fromEntries(Object.entries(o).map(([key, v]) => [key, mix(L[g][key], v, k)]))]))); } };
  }
  const emph = createEmphasisPass(renderer, W, H, rt.depthTexture, rt.texture, sun, characters);   // characters: their flat cards' depth (what stands in front of a lit part stays on top)
  function update(t, frame, camera) {
    skyU.time.value = t; dome.position.copy(camera.position); dome.scale.setScalar(camera.far * 0.9 / 100);
    for (const m of mods) m.update(t, frame, camera);
    for (const l of lamps) { l.rank = Infinity; l.sk = 0; }                       // look.lamps.shadows = n: the n lit lamps of the visible set that are nearest the camera
    const ls = lamps.filter((l) => l.lit() && shown(l.p)).map((l) => [l, l.p.getWorldPosition(_r).distanceTo(camera.position)]).sort((a, b) => a[1] - b[1]), n = L.lamps.shadows;
    ls.forEach(([l], i) => { l.rank = i; });
    // (the camera at z 0.200 m stood as far from the back pendant as from the front one for ONE frame; the hard rank swapped their shadows and the
    // frame went 1.7 / 255 darker): the shadows of the lamps round the n-th fade by distance instead of switching - weight 1 well inside the n nearest, 0.5 at the
    // threshold t between the n-th and (n+1)-th, 0 past the (n+2)-th; continuous in the camera position, so no single-frame pop (at most n + 1 casters)
    const SWAP = 0.4;                                                              // m: the distance band over which a lamp's shadow fades in / out
    if (typeof n === 'number' && n > 0) { const t = ls.length > n ? (ls[n - 1][1] + ls[n][1]) / 2 : Infinity, cap = ls.length > n + 1 ? ls[n + 1][1] : Infinity;
      for (const [l, d] of ls) l.sk = clamp(0.5 + (t - d) / SWAP) * clamp((cap - d) / SWAP); }
    for (const [l] of ls) l.p.shadow.intensity = typeof n === 'number' ? l.sk : 1;
  }
  function render(camera) {
    camera.updateMatrixWorld(); U.projInv.value.copy(camera.projectionMatrixInverse); outPass.material.uniforms.viewInv.value.copy(camera.matrixWorld);
    aoPass.material.uniforms.pxPerM.value = camera.projectionMatrix.elements[5] * H / 2; aoPass.material.uniforms.far.value = camera.far;
    contacts.forEach((c, i) => (feetNow[i] ? c.set(...feetNow[i]) : c.set(0, 0, 0, 0))); feetNow.length = 0;   // shortcut: more than 8 figures in one picture -> the first 8 updated get contact
    const ev = emph.drain();                                                       // emphasis events of this frame (lib/emphasis.js)
    renderer.setRenderTarget(rt); renderer.render(root, camera);
    renderer.setRenderTarget(rtAO); aoPass.render(renderer);
    renderer.setRenderTarget(ev.length ? emph.target : null); outPass.render(renderer);
    if (ev.length) emph.render(ev, camera);                                        // finished picture + emphasised parts + halo -> canvas
  }
  return { THREE, renderer, root, depthTexture: rt.depthTexture, characters, get scene() { return scene; }, beginSet(group) { scene = group ?? root; }, sun, hemi, get look() { return L; }, get sunDir() { return sunDir; }, setLook, arc, lowSun, material, patch, flat, flatMaterial, addCharacter, lamp, glow, gobo, update, render, predict, albedoFor, solve, irradiance: E,
    debug: { ao: () => rtAO.texture } };
}
