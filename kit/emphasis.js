// EMPHASIS on the lit world (aim for ~14 events a minute, active in ~20 % of the frames).
// The part being talked about LIGHTS UP (warm gold, a glow round its exact outline) at the moment something is DONE to it (the verb: bolted, wrapped, strapped, lit).
// Only small hero props / parts in close-up - never people, crowds, buildings, landscape. The rest of the frame never dims; no pulsing,
// no arrows, no outlines. Everything is a pure function of the frame; callers pass wordFrame(caps, 'bolted') as `on`.
//
//   emphasize(object, { mode, on, ... })  -> stage module          assemble(parts, { at })  -> stage module
//   flashSwap(mesh, material, { at })     -> stage module          glint(pos, { at })       -> { object, update }  (add .object to the scene)
//
// HOW: a screen-space pass of the lit world (lit.js render). The emphasised object is drawn once more with a small shader that reads the
// FINISHED picture (after shadows, AO and grade, in display sRGB) under each of its pixels
// and writes the emphasised colour; then a screen-blended gold glow hugs its silhouette. So it works on any material (Lambert, Standard,
// surfaces.js, shiny.js metal), in sun and in shade; pixels farther than its light are bit-identical to the plain frame.
// Hidden parts stay hidden: depth-tested against the scene (to 0.5 mm: the shaft of a pin inside a grip is not drawn), and masked by the lit mask where a flat thing (a character) stands in front.
// THE LIT GOLD:
// every event RECOLOURS the part to warm gold, whatever it was: black arrowhead -> #e8be73, copper rings -> #f6d07e .. #fcefc6, grey-violet track
// V .45 -> #edd274, violet rail -> #faf4d3. lift, ramp and glow now share that ladder, chosen by the part's MEAN luma: dark -> `emissive` #e6b65e, mid -> `mid` #f0c060,
// light / paper -> `pale` #f7cc6e (parts end at S .37-.51); times each pixel's own luma against the mean (ink, numbers, crosses, grooves keep their contrast; above the mean -> the rim #ffe9b0);
// never darker than the plain pixel. tintAmount: 0 (or glow cream: false) = the old OWN-HUE lift (V x gainV, at least +0.18, paler when it cannot rise).
// THE GLOW: the part's silhouette blurred tight (5 px) and wide (18 px, x its size factor 0.7..2.5), screen-blended in gold #ffc75c at strength 2.0 (was 1.3), plus on a LIGHT ground the gold laid on at the ground's own V (halo.tint 0.8): about +0.5 V at
// 6 px on a dark ground, +0.3 at 12-20 px, gone by ~50 px; nothing on the part itself, nothing inside holes of its outline
// (digits standing in front of a lit panel, the notches of a leaf), so it follows the exact shape. Pixels outside part + glow stay bit-identical.
// saturated ladder, less rim, glow strength 2.0 sized by the part's short side (0.7..2.5),
// gold tint on a light ground (halo.tint, V kept), glow level = level^2.
// the glow is never drawn on the part's WHOLE silhouette (drawn without
// the depth test: digits or a hand standing on it are never painted over - a hole at the part's END had a blurred coverage under 0.5); each pixel keeps its ratio to its
// zone (ink stays as much darker than its ground, x^1.5 under 0.5, no floor), a dark zone is squared (under V 0.45), no sheen on ink; check.change is
// measured on the body (ink excluded).
// the part is a LIGHT - hot near-white in its middle, saturated gold to its edges
// (HOT x (1 - (1 - T / HOT)^E)), a cream-to-gold haze, and a small light in front of it that warms what is round it (x its own colour, by 3D distance and N.L, gone by 2 r).
// So pixels round the part change within ~2 x its size (not only in the halo band); nothing ever gets darker.
// WHAT IS IN FRONT STAYS ON TOP: a pixel nearer than
// the part (character cards - their depth drawn here -, arms, hands, held props, other props) takes none of its recolour, soft edge, haze or bloom; it keeps its colour and ink
// and only RECEIVES its warm light (its ink none). check.front = that mask.
// SELF-CHECK: each event is measured once on its peak frame against the plain picture (the part's mean change, the lit patch in % of the frame); below VISIBLE it
// warns on the console and the numbers land in META (meta.json emphasis[i].check = { frame, part: px, share: % of the frame, change, v: [before, after], box: the part's screen box [x0, y0, x1, y1] in image pixels, sil: its whole silhouette as bits, ok, warn }).
// LIGHT FROM THE SET (`light: false` = uniform): the far side of the part (from the key sun) gets x0.88 of the change; on onset ONE soft sheen sweeps across it over 20 frames.
//
// Travelling gold glow along a rope / string: fx.js trail(points, { color: '#f0d085', halo: '#5a3a06', head: (f) => (f - on) / 20 }).
// Hero prop ~1.6x brighter in the payoff shot: emphasize(prop, { on, gainV: 1.6, onsetFrames: 14, until: <cut>, tintAmount: 0, halo: false }).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { star } from './fx.js';
import { S } from './scale.js';

export const HEAT = ['#341367', '#6b069a', '#b912be', '#d5339a', '#e4525d', '#e77744', '#e9a53c', '#ecc936'], HEAT_TOP = '#fff2cf';   // cold -> hot
const MODES = { lift: 0, ramp: 1, glow: 2, heat: 3 };
export const VISIBLE = { change: 0.15, share: 0.001 };   // the visibility floor at peak: mean change of the part's pixels (largest channel, 0..1) and lit patch (pixels changed by over 15 / 255) as a share of the frame
// per mode: onset / hold / release in frames. the part goes from its plain colour to the lit gold in 3-6 frames
// (small parts 5-6, a long track 3), stays lit while the action lasts (16-30 f) and lets go in 3-16 f.
// Kit: a smoothstep in over 5 frames (no one-frame pop), held 18, out over 9.
const DEFAULTS = {
  lift: { onsetFrames: 5, hold: 18, releaseFrames: 9, gainV: 1.7 },                          // any part: recoloured to the lit gold ladder x its own shading / ink (tintAmount 0 = the old own-hue lift)
  ramp: { onsetFrames: 5, hold: 18, releaseFrames: 9, emissive: '#e6b65e' },                 // dark metal: the same ladder, plus a pale rim at grazing angles
  glow: { onsetFrames: 5, hold: 18, releaseFrames: 9, soft: 3, gainV: 1.9 },                 // holes, bindings, pins: the same ladder (cream: false = own hue), ~3 px soft edge
  heat: { onsetFrames: 6, hold: 1e9, releaseFrames: 12, halo: false },                       // ONLY for things physically heating / energised over seconds
};
// THE GLOW round the part: a gold bloom that follows the silhouette - the part's coverage blurred twice
// (a tight sigma `tight` px and a wide one `wide` px, x the part's size factor 0.7..2.5), screen-blended in `color` at `strength`: +0.5 V at 6 px from the edge on a
// dark ground, about +0.3 at 12-20 px, gone by 40-50 px; on a bright ground it adds little (screen). `px` = the total reach in pixels (about 2.5 x the wide sigma).
const HALO = { tight: 5, wide: 18, color: '#ffc75c', hot: '#fff0cc', strength: 2.0, tint: 0.8 };   // hot = the haze's colour right on the outline (gold farther out)
// THE LIGHT THE PART THROWS: spill = its strength at the part (x the level; 0 = none), reach = its radius x the part's half box diagonal, color = what it adds to a surface x that surface's own colour
const SPILL = { strength: 1.5, reach: 0.65, color: '#ffc46a' };   // strength 1.3 -> 1.8, tint = the gold laid on a LIGHT ground where screen cannot add (V kept)
const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return Math.sign(x) * y; };
const raw = (hex) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };   // display sRGB numbers, no colour management
const SHARED = { tFinal: { value: null }, tMask: { value: null }, tDepth: { value: null }, tPart: { value: null }, tLoc: { value: null }, tWide: { value: null }, res: { value: new THREE.Vector2(1080, 1920) }, projInv: { value: new THREE.Matrix4() } };
const ACTIVE = []; let hasPass = false, warned = false, checking = false;
const MASK = typeof location !== 'undefined' && new URLSearchParams(location.search).get('emphmask') === '1';   // ?emphmask=1: the parts' coverage in magenta on black (for measuring)

const VERT = `varying vec3 vN, vP, vW, vWp;
  void main() {
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    vN = transformedNormal; vP = mvPosition.xyz; vW = mat3(modelMatrix) * objectNormal; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  }`;
const FRAG = `precision highp float; varying vec3 vN, vP, vW, vWp; uniform vec4 rimY;
  uniform sampler2D tFinal, tMask, tDepth, tPart, tLoc, tWide; uniform vec2 res; uniform mat4 projInv;
  uniform vec3 depK; uniform float k, gainV, gainS, tintK, heatT, fl, cream, gHalf, sweep, sheenK, gradK; uniform vec4 gBox; uniform vec3 tint, emissive, mid, pale, rim, top, heat[8];
  vec3 toHsv(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0), p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)), q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x); }
  vec3 toRgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
  float shoulder(float g) { return g < 0.8 ? g : 1.0 - 0.2 * exp((0.8 - g) / 0.2); }   // exact up to 0.8, then a soft approach to 1: a bright part never clips to a flat patch
  float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
  #ifdef RIM
  // RIM heat (the outline burns, not the whole part): the heat front climbs the part from world y rimY.x to rimY.y over rampFrames; behind it each height
  // ramps through the colours over rimY.z of the length. Only the grazing faces take it (1 - N.V)^rimY.w: the silhouette and the flutes burn, the body facing the lens keeps its metal.
  float rimW(out float hl) { float s = clamp((vWp.y - rimY.x) / max(rimY.y - rimY.x, 1e-4), 0.0, 1.0); hl = clamp((heatT * (1.0 + rimY.z) - s) / rimY.z, 0.0, 1.0);
    float nv = abs(dot(normalize(vN + 1e-6), normalize(-vP))); return clamp(1.3 * pow(1.0 - nv, rimY.w), 0.0, 1.0) * smoothstep(0.0, 0.15, hl); }
  #endif
  void main() {
    vec2 uv = gl_FragCoord.xy / res;
  #if MODE == 8
    gl_FragColor = vec4(1.0); return;                                            // the part's WHOLE silhouette, also where something nearer covers it (the digits standing on the cheque's panel)
  #elif MODE == 10
    gl_FragColor = vec4(-vP.z, 0.0, 0.0, 1.0); return;                           // the part's distance from the lens (blurred by the pass: the part's depth round each pixel)
  #endif
    vec4 q = projInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0);
    if (-vP.z > -q.z / q.w * 1.0005 + 0.0005 + min(1.5 * fwidth(vP.z), 0.004)) discard;     // behind lit geometry (0.5 mm + 0.05 % + the slope inside the pixel, at most 4 mm: the part of a pin that is sunk INTO a grip is not drawn through the wood as a ghost)
    vec3 c = texture2D(tFinal, uv).rgb, o;
    float m = clamp(texture2D(tMask, uv).a, 0.0, 1.0);                           // lit mask: 0 where a flat thing (character, smoke, caption-like sprite) covers the part
  #if MODE == 9
  #ifdef RIM
    float hl9, w9 = rimW(hl9); gl_FragColor = vec4(c * m * w9, m * w9); return;   // the glow's coverage = the burning rim only
  #endif
    gl_FragColor = vec4(c * m, m);                                               // first pass: the plain colour, blurred by the pass into the part's own mean
  #else
    // mc = the part's own PLAIN colour, blurred about 190 px wide: the mean of the whole part and of the parts lit with it (five beads of which one lies in the
    // lamp light take ONE decision; a roll with a dark underside does not come out in two colours)
    vec4 pm = texture2D(tPart, uv); vec3 mc = pm.a > 1e-5 ? pm.rgb / pm.a : c;
    float v = max(c.r, max(c.g, c.b)), sh = sqrt((v + 0.08) / (max(mc.r, max(mc.g, mc.b)) + 0.08));   // the pixel's own shading against that mean, at half contrast
  #if MODE != 3
    // THE LIT LADDER : every event recolours the part toward warm gold whatever it was (black arrowhead -> #e8be73,
    // copper rings -> #f6d07e..#fcefc6, grey-violet track -> #edd274, violet rail -> #faf4d3): a dark part -> 'emissive' (gold), a mid one -> 'mid', a light / paper
    // one -> 'pale'. Times the pixel's own shading and ink against the part's mean (luma ratio): numbers, crosses, grooves keep their contrast; above the mean -> the rim.
    // the ZONE (the part's own colour blurred over the tight glow sigma, 4-12 px) takes
    // the gold, and each pixel keeps its own ratio to that zone (dl): a staff line or a stem on a sheet that clips to the gold stays as much darker than the sheet as it was
    vec4 tl = texture2D(tLoc, uv); float lc = luma(c), ll = tl.a > 1e-3 ? luma(tl.rgb / tl.a) : lc;
    float y = luma(mc), rr = (lc + 0.03) / (0.8 * y + 0.03), rz = (max(ll, lc) + 0.03) / (0.8 * y + 0.03), dl = min((lc + 0.03) / (ll + 0.03), 1.0);   // against 0.8 x the mean: the body of the part (not only its brightest pixels) reaches the gold - measured cores sit at V .93-1.0
    vec3 dp = abs(pale - mc), dm = abs(mid - mc); float fp = max(dp.r, max(dp.g, dp.b)), fm = max(dm.r, max(dm.g, dm.b));
    vec3 pl = mix(pale, mid, smoothstep(0.0, 0.1, fm - fp));
    vec3 T = mix(mix(emissive, mid, smoothstep(0.18, 0.5, y)), pl, smoothstep(0.5, 0.8, y));
    float zi = min(rz, 1.0), ri = zi * mix(zi, 1.0, smoothstep(0.6, 1.0, zi)) * dl * mix(sqrt(dl), 1.0, smoothstep(0.5, 0.8, dl));   // ink (dl under 0.5) x dl^1.5; paper grain and shading untouched   // a dark ZONE under 0.6 of the body (thick digits on a plate) is squared: it stays under V 0.45
    // THE PART IS A LIGHT: its energy E grows from the outline (1.0, the ladder gold) to the core (4.65) and
    // with the zone's own shading; the colour is HOT x (1 - (1 - T / HOT)^E): E = 1 is the ladder gold T, a low E a deeper saturated gold at the edge, a high E runs
    // to the near-white HOT (never pure white; a part that is near-white already (mean luma .95) runs only to E 1.3: white paper going to near-white is no change - the self-check floor) - the hottest pixels are V 1.0 S .01-.18 on 6-47 % of the part, the rest gold S .3-.5
    float cw = mix(tl.a, texture2D(tWide, uv).a, depK.x), dep = clamp((cw - depK.y) / (depK.z - depK.y), 0.0, 1.0), hz = clamp(rz / 1.25, 0.0, 1.3), E = (1.0 + mix(3.65, 0.3, smoothstep(0.6, 0.95, y)) * pow(dep, 1.5)) * hz * hz;   // the coverage blurred WIDE (the glow's sigma): 0.5 on the outline, ~1 in the middle of a part - the heat sits in the middle, not in a 5 px rim
    vec3 HOT = vec3(1.0, 0.95, 0.8), Tg = HOT * (1.0 - pow(max(1.0 - T / HOT, 0.004), vec3(E)));
    vec3 dh = abs(Tg * ri - c); Tg = mix(T, Tg, smoothstep(0.12, 0.3, max(dh.r, max(dh.g, dh.b))));   // where hot would hardly change the plain pixel (a lamp-lit cream chart screen: hot is near its own colour) it stays gold
    vec3 lit = mix(Tg * ri, rim, clamp((rr - 1.0) * 0.6, 0.0, 0.35));   // less rim (was x1.5, up to 0.8): a pale part's body at rr ~1.25 took 0.375 of the rim and came out cream, not gold
    // own hue (tintAmount 0 / glow cream: false): V x gainV with a soft shoulder, at least +0.18 V; a part that cannot rise goes paler
    vec3 h = toHsv(c); float g = max(shoulder(max(h.z * gainV, h.z + 0.18 * fl)), h.z), lost = fl * clamp((h.z + 0.18 - g) / 0.18, 0.0, 1.0);
    vec3 own = toRgb(vec3(h.x, clamp(h.y * gainS, 0.0, 1.0), g)); own = mix(own, max(own, rim * g), 0.7 * lost);
    o = mix(own, lit, tintK);
  #if MODE == 1
    float nv = abs(dot(normalize(vN + 1e-6), normalize(-vP)));
    o = mix(o, rim * dl, 0.9 * pow(1.0 - nv, 2.5) * tintK);                     // pale rim at grazing angles (metal), times the own shading: ink on a slanted plate stays dark
  #endif
    o *= max(1.0, mix(1.0, v / max(max(o.r, max(o.g, o.b)), 1e-4), smoothstep(0.5, 0.75, dl)));   // the body is never darker than its plain pixel; INK may be (gold has less luma than the cream it replaces - ink held at its old V lost 40 % of its contrast on the notebook)
  #else
    float ht = clamp(heatT, 0.0, 1.0), rw = 1.0;
  #ifdef RIM
    rw = rimW(ht);
  #endif
    float x = ht * 7.0; vec3 hc = heat[0];
    for (int i = 0; i < 7; i++) hc = mix(hc, heat[i + 1], clamp(x - float(i), 0.0, 1.0));
    o = mix(hc, top, ht * smoothstep(0.5, 0.9, normalize(vW + 1e-6).y));      // up faces go pale when hot
  #endif
  #if MODE == 3
    gl_FragColor = vec4(mix(c, o, k * rw) * m, m);
  #else
    // light from the set: gt = +1 on the edge of the part's screen box that faces the key sun, -1 on the far edge
    float gt = clamp(dot(gl_FragCoord.xy - gBox.xy, gBox.zw) / gHalf, -1.0, 1.0);
    float gw = mix(0.88, 1.0, smoothstep(-1.0, 1.0, gt));                         // a recolour never overshoots its target colour: the far side gets x0.88 of it
    vec3 r = clamp(mix(c, o, k * mix(1.0, gw, gradK)), 0.0, 1.0);
    vec3 hr = toHsv(r), hmc = toHsv(mc); float warm = (1.0 - smoothstep(0.045, 0.09, abs(fract(0.11 - hmc.x + 0.5) - 0.5))) * smoothstep(0.08, 0.2, hmc.y);   // the part's mean within 16 deg of cream (none beyond 32: on a red stamp the cream sheen moved the hue 36 deg and failed emphasis-ab) and not grey
    vec3 sc = mix(toRgb(vec3(hr.x, hr.y * 0.45, 1.0)), vec3(1.0, 0.95, 0.82), max(warm, tintK));   // the sheen: warm cream on a warm part, a pale own hue on a cold / grey one
    float band = exp(-pow((gt - sweep) / 0.5, 2.0)) * smoothstep(2.2, 1.4, abs(sweep));   // a wider, softer band (0.5 of the half box, was 0.3) that fades in and out at the box ends
    r = min(r + sc * sheenK * band * k * smoothstep(0.2, 0.8, hr.z), vec3(1.0));   // none on the part's own ink, weaker in its shadows (was 0.4 + 0.6 V - the sheen lifted ink)
    gl_FragColor = vec4(r * m, m);
  #endif
  #endif
  }`;

// emphasize(object, { mode: 'lift' | 'ramp' | 'glow' | 'heat', on, lead = 2, onsetFrames, hold | until, releaseFrames,
//                     gainV = 1.7 (glow 1.9; max 2; own-hue only), gainS = 1, tintAmount = 1 (0 = own hue), emissive = '#e6b65e', mid = '#f0c060', pale = '#f7cc6e', rim = '#ffe9b0',
//                     halo: { tight: 5, wide: 18 (px at 1080 wide, x the size factor), color: '#ffc75c', strength: 2.0, tint: 0.8, px: total reach in pixels } | false, soft (px, 3 for glow),
//                     ramp = HEAT, top = HEAT_TOP, rampFrames = 90 (heat), burn: { from, to (world y the heat front climbs), tail = 0.35, power = 1.5 } (heat only: the outline burns, the body keeps its metal; the glow hugs the burning rim),
//                     floor = true (minimum +0.18 of an own-hue lift, minimum glow for a tiny part), light = true, sheen = 0.1 (0.25 metal / glass; 0 = none), sheenFrames = 20,
//                     cream (glow): false = own hue (as tintAmount: 0) })
// on = the frame of the caption word; the effect starts `lead` frames before it (measured: 3 before .. 4 after; pass lead: 0 for a hit).
// Level 0 -> 1 over onsetFrames (5, smoothstep; 1-2 = a hit flash, linear), stays for `hold` frames (18; measured 8-30 while the action lasts)
// or up to frame `until` (burning / lit parts: the cut), then falls in releaseFrames (9, smoothstep; measured 3-16).
// -> { update, level(frame), emphasis: { mode, from, to, mesh, check } }   check = the self-check, filled in when the peak frame has been drawn (not for heat)
export function emphasize(object, o = {}) {
  const mode = o.mode ?? 'lift'; if (!(mode in MODES)) throw new Error(`emphasize: unknown mode "${mode}" (have: ${Object.keys(MODES).join(', ')})`);
  if (!object?.isObject3D) throw new Error('emphasize(object, ...) needs a THREE.Object3D (a paint.js material? that is the legacy kit/paint.js emphasize)');
  if (o.on == null) throw new Error('emphasize() needs the frame `on` (wordFrame of the verb)');
  const p = { lead: 2, gainV: 1.5, gainS: 1, tint: '#f0d998', emissive: '#e6b65e', mid: '#f0c060', pale: '#f7cc6e', rim: '#ffe9b0', soft: 0, floor: true, ramp: HEAT, top: HEAT_TOP, rampFrames: 90, ...DEFAULTS[mode], ...o };
  const tintK = p.tintAmount ?? (p.cream === false ? 0 : 1);   // 1 = the lit gold ladder (the default), 0 = the old own-hue lift / glow
  if (!(p.gainV >= 1 && p.gainV <= 2)) throw new Error(`emphasize: gainV ${p.gainV} (1..2: the lift is subtle, the measured maximum is 2.0)`);
  if (!(p.ramp.length >= 2 && p.ramp.length <= 8)) throw new Error('emphasize: ramp needs 2..8 colours');
  const halo = p.halo === false ? null : { ...HALO, ...DEFAULTS[mode].halo, ...o.halo };
  const from = p.on - p.lead, off = p.until ?? from + p.onsetFrames + p.hold, to = off + p.releaseFrames;
  if (!(off > from)) throw new Error(`emphasize: until ${off} is not after its start ${from}`);
  let shiny = mode === 'ramp'; object.traverse((m) => { for (const t of [m.material].flat()) if (t && (t.metalness >= 0.5 || t.transparent)) shiny = true; });
  const sheen = p.light === false ? 0 : p.sheen ?? (shiny ? 0.25 : 0.1);
  const RIMH = typeof o.burn === 'object' && o.burn;   // the heat-rim option `burn` (p.rim is the rim COLOUR of lift / ramp)
  const u = { ...SHARED, rimY: { value: new THREE.Vector4(0, 1, 0.35, 1.5) }, depK: { value: new THREE.Vector3(1, 0.5, 0.97) }, k: { value: 0 }, gainV: { value: p.gainV }, gainS: { value: p.gainS }, tintK: { value: tintK }, heatT: { value: 0 }, fl: { value: p.floor ? 1 : 0 }, cream: { value: p.cream == null ? -1 : +p.cream }, tint: { value: raw(p.tint) }, emissive: { value: raw(p.emissive) }, mid: { value: raw(p.mid) }, pale: { value: raw(p.pale) },
    gHalf: { value: 1 }, sweep: { value: 9 }, sheenK: { value: sheen }, gradK: { value: p.light === false ? 0 : 1 }, gBox: { value: new THREE.Vector4(0, 0, 0, 1) }, rim: { value: raw(p.rim) }, top: { value: raw(p.top) }, heat: { value: Array.from({ length: 8 }, (_, i) => raw(p.ramp[Math.min(i, p.ramp.length - 1)])) } };
  const material = new THREE.ShaderMaterial({ defines: { MODE: MODES[mode], ...(RIMH && { RIM: 1 }) }, uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending });
  if (RIMH) { if (mode !== 'heat') throw new Error('emphasize: burn is a heat-mode option'); u.rimY.value.set(RIMH.from, RIMH.to, RIMH.tail ?? 0.35, RIMH.power ?? 1.5);
    material.userData.plain = new THREE.ShaderMaterial({ defines: { MODE: 9, RIM: 1 }, uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending }); }   // its own first pass: the glow hugs the burning rim
  const ease = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); }, sharp = p.onsetFrames <= 2;   // smoothstep in and out (a 1-2 frame onset stays a hit: assemble / flashSwap)
  const rise = (f) => { const x = Math.min(1, (f - from + 1) / p.onsetFrames); return sharp ? x : ease(x); };
  const level = (frame) => { const f = Math.round(frame); return f < from ? 0 : f < off ? rise(f) : rise(off - 1) * (sharp ? Math.max(0, 1 - (f - off + 1) / (p.releaseFrames + 1)) : ease(1 - (f - off + 1) / (p.releaseFrames + 1))); };
  const rec = { mode, from, to, mesh: object.name || object.uuid }, peak = Math.min(from + p.onsetFrames - 1, off - 1); let check = null;   // peak = the first frame at full level
  // SELF-CHECK (not for heat: a ramp over seconds shows nothing on its first frames, by design). The pass measures the event when its peak frame is drawn and writes rec.check.
  // READING rec.check before that (render.mjs reads window.META after the last frame) draws the peak frame first - never in the middle of a render, so no picture depends on it.
  if (mode !== 'heat') Object.defineProperty(rec, 'check', { enumerable: true, set(c) { check = c; }, get() {
    if (!check && !checking && hasPass && typeof window !== 'undefined' && window.renderAt && peak >= 0 && peak < (window.FRAMES ?? Infinity)) {
      checking = true; try { window.renderAt(peak / (window.FPS ?? 30)); } finally { checking = false; }
      if (!check) flag(rec, { frame: peak, part: 0, share: 0, change: 0, ok: false });        // its set is not on screen then, or the part is switched off
    }
    return check ?? undefined; } });
  return { level, emphasis: rec,
    update(t, frame) {
      const k = level(frame); if (k <= 0) return;
      for (let a = object; a; a = a.parent) if (!a.visible) return;                // a part of a set that is not on screen
      if (!hasPass) { if (!warned) console.warn('emphasize(): no lit world on this page (plan.world "painted"?) - nothing is drawn'); warned = true; return; }
      u.k.value = k; u.sweep.value = 2.0 - 4 * (Math.round(frame) - from) / (p.sheenFrames ?? 20); u.heatT.value = Math.min(1, Math.max(0, (Math.round(frame) - from + 1) / p.rampFrames));
      ACTIVE.push({ object, material, k, halo, spill: p.spill === false || mode === 'heat' ? 0 : p.spill ?? SPILL.strength, soft: p.soft, floor: !!p.floor, rec, frame: Math.round(frame), measure: mode !== 'heat' && !check && Math.round(frame) === peak });
    } };
}

// ASSEMBLY FLASH: each part flashes for `flash` frames (3-4) on the frame it is attached, then settles over `decay` frames (7-15). The flash is the glow mode:
// pale gold `color` on a warm part and on a dark one (mean V under ~0.3), a paler version of its own hue on a cold one (steel, navy cloth); the part ends at V 0.8+ (floor: false = x`gainV` only).
// at = [frame per part] | first frame (then one part every `every` frames). appear: the part is invisible before its frame.
export function assemble(parts, { at, every = 3, flash = 4, decay = 10, color = '#f0d085', appear = true, halo, gainV, floor, cream } = {}) {
  if (at == null) throw new Error('assemble() needs `at`: a frame per part, or the first frame');
  const frames = parts.map((_, i) => Array.isArray(at) ? at[i] : at + i * every);
  if (frames.some((f) => f == null)) throw new Error(`assemble: ${parts.length} parts but ${at.length} frames`);
  const ev = parts.map((part, i) => emphasize(part, { mode: 'glow', emissive: color, on: frames[i], lead: 0, onsetFrames: 1, hold: flash - 1, releaseFrames: decay, soft: 0, halo, ...(gainV && { gainV }), ...(floor != null && { floor }), cream }));
  return { emphasis: ev.map((e) => e.emphasis), frames,
    update(t, frame, camera, set) { parts.forEach((part, i) => { if (appear) part.visible = Math.round(frame) >= frames[i]; ev[i].update(t, frame, camera, set); }); } };
}

// FLASH-THEN-SWAP: the part flashes (glow mode: cream on a warm or a dark material, pale own hue on a cold one) for `flash` frames (3-4) from frame `at` and comes out of the flash as its installed material.
export function flashSwap(mesh, material, { at, flash = 4, color = '#fff8ac', release = 2, halo, floor, cream } = {}) {
  if (at == null) throw new Error('flashSwap() needs the frame `at`');
  const before = mesh.material, ev = emphasize(mesh, { mode: 'glow', emissive: color, on: at, lead: 0, onsetFrames: 1, hold: flash - 1, releaseFrames: release, soft: 0, halo, cream, ...(floor != null && { floor }) });
  return { emphasis: ev.emphasis, update(t, frame, camera, set) { mesh.material = Math.round(frame) > at ? material : before; ev.update(t, frame, camera, set); } };
}

// GLINT: a 1-frame 4-point star, `px` pixels tip to tip (measured 30-60) whatever the distance, on a metal tip. Add .object to the scene (or a set).
export function glint(pos, { at, px = 45, frames = 1, color = '#fffae1' } = {}) {
  if (at == null) throw new Error('glint() needs the frame `at`');
  const s = star(pos, { from: at, frames, size: 1, color }), w = new THREE.Vector3();
  return { object: s.object, update(t, frame, camera) { s.update(t, frame); if (!s.object.visible) return;
    const depth = -s.object.getWorldPosition(w).applyMatrix4(camera.matrixWorldInverse).z;
    s.object.material.uniforms.s.value *= px * S * 2 * depth * Math.tan(camera.fov * Math.PI / 360) / SHARED.res.value.y; } };
}

function flag(rec, check) {
  rec.check = check; if (check.ok) return;
  console.warn(check.warn = `[emphasis] ${rec.mode} "${rec.mesh}" (from frame ${rec.from}) is below the visibility floor on its peak frame ${check.frame}: ` + (!check.part ? 'the part is not drawn there (hidden behind something, off the frame, or not visible yet)'
    : `the part changes by ${check.change.toFixed(2)} (floor ${VISIBLE.change}) and the lit patch is ${check.share.toFixed(3)} % of the frame (floor ${100 * VISIBLE.share} %)` +
      (check.change < VISIBLE.change ? ' - the part is already as pale as the emphasis colour, or floor / gainV were turned down' : ' - the part is too small on screen or its halo is off: come closer, or leave `halo` and `floor` alone')));
}

// ---- the pass (used by lit.js; one per lit world) ----
const FS_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export function createEmphasisPass(renderer, W, H, depthTexture, maskTexture, sun, characters = []) {   // sun: the key light (its position = the direction TO it); none = from the upper left; characters: lit.characters (their cards' depth)
  SHARED.tDepth.value = depthTexture; SHARED.tMask.value = maskTexture; SHARED.res.value.set(W, H); hasPass = true;
  const final = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), rtE = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), rtS = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthBuffer: false });
  const small = () => new THREE.WebGLRenderTarget(W / 4, H / 4, { depthBuffer: false, type: THREE.HalfFloatType }), rtA = small(), rtB = small(), rtW = small();   // half float: the mean of a dark part under a thin coverage
  const rtF = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), rtP = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), rtZ = small();   // the character cards' distance, the parts' (nearest wins in both), the parts' blurred
  const wide = () => new THREE.WebGLRenderTarget(Math.ceil(W / 32), Math.ceil(H / 32), { depthBuffer: false, type: THREE.HalfFloatType }), rtC = wide(), rtD = wide();
  SHARED.tFinal.value = final.texture; SHARED.tPart.value = rtC.texture; SHARED.tLoc.value = rtA.texture; SHARED.tWide.value = rtW.texture;   // rtA: the parts' plain colour blurred tight (the zone round each pixel)
  const sil = new THREE.ShaderMaterial({ defines: { MODE: 8 }, uniforms: SHARED, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  const zmat = new THREE.ShaderMaterial({ defines: { MODE: 10 }, uniforms: SHARED, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending });
  // a flat character card writes no depth (it is transparent): drawn here once more, its distance where its drawing is (alpha 0.5+), nearest card wins
  const cardZ = new Map(), zOf = (map) => cardZ.get(map) ?? cardZ.set(map, new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vz; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vz = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float vz; void main() { if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(vz, 0.0, 0.0, 1.0); }' })).get(map);
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const plain = new THREE.ShaderMaterial({ defines: { MODE: 9 }, uniforms: SHARED, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending });
  const quad = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: 'precision highp float; varying vec2 vUv; uniform sampler2D t;' + fragmentShader, uniforms: { t: { value: null }, ...uniforms }, depthTest: false, depthWrite: false }));
  const down = quad('uniform vec2 px; void main() { gl_FragColor = 0.25 * (texture2D(t, vUv + px) + texture2D(t, vUv - px) + texture2D(t, vUv + vec2(px.x, -px.y)) + texture2D(t, vUv - vec2(px.x, -px.y))); }', { px: { value: new THREE.Vector2(1 / W, 1 / H) } });
  const down8 = quad('uniform vec2 px; void main() { vec4 a = vec4(0.0); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) a += texture2D(t, vUv + px * (vec2(float(i), float(j)) - 1.5) * 2.0); gl_FragColor = a / 16.0; }', { px: { value: new THREE.Vector2(4 / W, 4 / H) } });   // 8 x 8 texels of the quarter-size target -> 1
  // taps ONE texel apart (wider steps leave a comb round a part of a few texels, and the tiny halo's logarithm shows it), sigma `s` texels, cut at 3 sigma (s <= 8)
  const blur = quad(`uniform vec2 d; uniform float s; void main() { vec4 a = vec4(0.0); float n = 0.0; for (int i = -${24 * S}; i <= ${24 * S}; i++) { float w = exp(-float(i * i) / (2.0 * s * s)); a += w * texture2D(t, vUv + d * float(i)); n += w; } gl_FragColor = a / n; }`, { d: { value: new THREE.Vector2() }, s: { value: 1 } });
  // picture x (1 - coverage) + emphasised colour, then the halo: added OUTSIDE the part only (the part itself keeps its exact emphasised colour)
  // picture x (1 - coverage) + emphasised colour, then THE GLOW: added OUTSIDE the part only (the part itself keeps its exact emphasised colour)
  // THE LIGHT IT THROWS: up to 4 events per frame each put a small warm light just in front of their part (view space xyz, w = the part's radius, m);
  // every pixel round it is lit by it as a surface: its own colour x (1 + gold x level x r^2 / (d^2 + r^2) x (0.35 + 0.65 N.L)), fading out between r and 2 r (a bounded light: the lit patch stays a patch). d is the 3D distance
  // from the depth buffer (a wall 0.5 m behind a 10 cm ticket gets ~4 %, the hand beside it nearly all of it); a flat figure (lit mask 0, no depth) is taken at the
  // light's own depth, facing the lens. Multiply, never add: a dark thing stays dark, a pale hand or paper warms - it reads as light falling, not as paint.
  const comp = quad(`uniform sampler2D tE, tB, tW, tS, tD, tM, tF, tZ, tP; uniform vec2 px; uniform float soft, haloK, tiny, aOut, maskOut, haloT, spillK; uniform vec3 haloC, hotC, spillC; uniform mat4 projInv; uniform vec4 lp[4]; uniform float lk[4];
    vec3 vpos(vec2 uv) { vec4 q = projInv * vec4(uv * 2.0 - 1.0, texture2D(tD, uv).x * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
    vec3 ray(vec2 uv, float z) { vec4 q = projInv * vec4(uv * 2.0 - 1.0, 0.0, 1.0); vec3 r = q.xyz / q.w; return r * (z / r.z); }
    void main() { vec4 e = texture2D(tE, vUv), e0 = e; vec3 p = texture2D(t, vUv).rgb;
      if (soft > 0.0) { vec2 d = px * soft * 0.375; e = 0.2 * (e + texture2D(tE, vUv + d) + texture2D(tE, vUv - d) + texture2D(tE, vUv + vec2(d.x, -d.y)) + texture2D(tE, vUv - vec2(d.x, -d.y))); }
      // the silhouette blurred tight and wide (1 on the edge, 0.5 at 0.7 sigma): it follows the part's exact shape - no box, no blob
      float bT = texture2D(tB, vUv).a, bW = texture2D(tW, vUv).a, h = 0.45 * min(2.0 * bT, 1.0) + 0.55 * min(2.0 * bW, 1.0);
      // tiny: the blurred coverage of a part smaller than the blur is a faint Gaussian whose height follows its AREA. Its logarithm is a parabola that ends about 2 sigma
      // from the part whatever the area (0.5 -> 1, 0.002 -> 0): a 17 px bead, a 30 px one and a coin seen edge-on get about the same patch
      h = mix(h, smoothstep(0.0, 1.0, log2(max(bW, 1e-5) / 0.002) / 7.97), tiny) * (1.0 - e.a);
      h *= 1.0 - texture2D(tS, vUv).a;                                              // never over the part's own silhouette: what covers it (its own ink, digits, a hand) keeps its contrast (a hole at the part's END has a blurred coverage under 0.5: the "6" and "$" of the cheque went gold)
      h *= 1.0 - smoothstep(0.5, 0.68, max(bT, bW));                                // only OUTSIDE the silhouette: a hole inside it (digits standing in front of a lit panel, a notch of a leaf) is not filled with glow
      // soft = the COVERAGE is blurred. Inside the part every pixel keeps its own emphasised colour (a 1 px shadow line survives); its soft edge never darkens and at most doubles.
      // (a part that becomes MUCH brighter does not fade to its own plain colour along its inner edge: a black bead would keep a black outline)
      // WHAT IS IN FRONT STAYS ON TOP: a pixel nearer than the part (a character
      // card - its depth drawn by this pass, tF -, an arm, a hand, a held prop, any lit thing) by over 1 cm + 1 % takes none of its recolour, soft edge or haze; it only RECEIVES its light (the spill below)
      vec4 fz = texture2D(tF, vUv), pz = texture2D(tZ, vUv), pp = texture2D(tP, vUv); float zc = fz.a > 0.5 ? fz.r : 1e9;
      float zp = texture2D(tS, vUv).a > 0.5 && pp.a > 0.5 ? pp.r : pz.r / max(pz.a, 1e-6);   // the part's own distance: exact on its silhouette (under the hand too), blurred as wide as its glow round it
      float front = smoothstep(1.0, 2.0, (zp - min(-vpos(vUv).z, zc)) / (0.01 + 0.0025 * zp)) * (1.0 - e0.a) * smoothstep(0.002, 0.01, pz.a);   // nearer by 1 cm + 0.25 % (2 cm at 4 m: a pencil lying on the page is not, the hand holding it is) .. twice that; never the part itself, nor where the blurred depth runs thin (half float: a seam on the next month sheet)
      h *= 1.0 - front;
      vec3 ec = e0.rgb / max(e0.a, 1e-4); float ea = mix(e.a, 1.0, smoothstep(0.2, 0.45, max(ec.r, max(ec.g, ec.b)) - max(p.r, max(p.g, p.b))));
      vec3 o = mix(mix(clamp(p * (1.0 - e.a) + e.rgb, p, p * 2.0), p * (1.0 - ea) + ec * ea, e0.a), p, front);
      // the glow is SCREEN-blended: on a dark ground it adds almost its full gold (V .23 -> .73 at 6 px), on a bright one it cannot clip or darken
      float fig = 1.0 - clamp(texture2D(tM, vUv).a, 0.0, 1.0), sil = texture2D(tS, vUv).a, sp = 0.0;   // fig: a flat figure covers this pixel
      if (spillK > 0.0 && sil * (1.0 - front) < 0.5) { vec3 P = vpos(vUv), Px = vpos(vUv + vec2(px.x, 0.0)) - P, Py = vpos(vUv + vec2(0.0, px.y)) - P, N = normalize(cross(Px, Py) + vec3(0.0, 0.0, 1e-6));
        if (dot(N, -P) < 0.0) N = -N;
        for (int i = 0; i < 4; i++) { if (lk[i] <= 0.0) continue; vec3 Q = mix(P, ray(vUv, fz.a > 0.5 ? -fz.r : lp[i].z), fig), L = lp[i].xyz - Q; float d2 = dot(L, L), r2 = lp[i].w * lp[i].w;
          float nl = mix(0.35 + 0.65 * max(dot(N, L * inversesqrt(d2 + 1e-8)), 0.0), 0.35 + 0.65 * max(L.z * inversesqrt(d2 + 1e-8), 0.0), fig);
          sp += lk[i] * r2 / (d2 + r2) * (1.0 - smoothstep(r2, 4.0 * r2, d2)) * nl; }
        sp *= mix(1.0, smoothstep(0.2, 0.45, max(o.r, max(o.g, o.b))), front);   // on what stands in front its ink outline stays ink (a black hand does not go brown)
        o = min(o * (1.0 + spillC * spillK * sp), max(o, vec3(1.0))); }
      // the haze is HOT (pale cream) on the outline and gold farther out - light scattered in the air round a bright thing
      float ga = clamp(haloK * h, 0.0, 1.0); vec3 hc = mix(haloC, hotC, smoothstep(0.35, 0.95, min(2.0 * bT, 1.0) * (1.0 - e.a))); vec3 sg = o + (1.0 - o) * hc * ga; float sv = max(sg.r, max(sg.g, sg.b));
      // on a LIGHT ground screen adds almost nothing (V .85 -> .9): lay the glow's gold on it at the ground's own V instead (hue + saturation, never darker in V)
      vec3 tg = mix(sg, hc * sv / max(hc.r, max(hc.g, hc.b)), ga * haloT * smoothstep(0.45, 0.85, sv)); tg *= max(1.0, sv / max(max(tg.r, max(tg.g, tg.b)), 1e-4));
      gl_FragColor = vec4(tg, mix(1.0, e0.a, aOut));
      if (maskOut > 1.5) gl_FragColor = vec4(front); else if (maskOut > 0.5) gl_FragColor = vec4(e0.a, front, e0.a, 1.0); }`,
    { tE: { value: rtE.texture }, tS: { value: rtS.texture }, tB: { value: rtA.texture }, tW: { value: rtW.texture }, tD: SHARED.tDepth, tM: SHARED.tMask, tF: { value: rtF.texture }, tZ: { value: rtZ.texture }, tP: { value: rtP.texture }, projInv: SHARED.projInv, px: { value: new THREE.Vector2(1 / W, 1 / H) }, soft: { value: 0 }, haloK: { value: 0 }, tiny: { value: 0 }, aOut: { value: 0 }, maskOut: { value: 0 }, haloT: { value: 0 }, haloC: { value: new THREE.Vector3() },
      hotC: { value: raw(HALO.hot) }, spillC: { value: raw(SPILL.color) }, spillK: { value: 0 }, lp: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, lk: { value: [0, 0, 0, 0] } });
  comp.material.uniforms.t.value = final.texture;
  const box = new THREE.Box3(), v = new THREE.Vector3(), clear = new THREE.Color();
  // screen box of an object in pixels (y up, as readPixels counts) -> [x0, y0, x1, y1]
  const boxPx = (object, camera) => { box.setFromObject(object); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return [(x0 + 1) * W / 2, (y0 + 1) * H / 2, (x1 + 1) * W / 2, (y1 + 1) * H / 2]; };
  // glow of one event -> { sT, sW: tight / wide blur sigma in px, R: px it reaches outside the silhouette, tiny }. Size factor: short side / 40 px, at most sqrt(box area) / 80, 0.7..2.5
  // (measured: a 30 x 155 px ring has a bloom of ~15 px, a 50 px track ~25 px). MINIMUM FOOTPRINT: an event whose object has a screen box under PATCH gets the reach that
  // makes part + visible halo that big (the box counted at 60 % each way). Per EVENT: emphasise small parts one by one (assemble, or one emphasize each), not as one wide group.
  const FLOOR = VISIBLE.share * W * H, PATCH = 1.8 * FLOOR;
  const fit = (e, camera) => { const b = boxPx(e.object, camera), a = 0.6 * Math.max(b[2] - b[0], 1), c = 0.6 * Math.max(b[3] - b[1], 1), hl = e.halo ?? HALO;
    const x = e.floor && a * c < PATCH ? (-(a + c) + Math.sqrt((a + c) ** 2 + 4 * (PATCH - a * c))) / 4 : 0, s = Math.min(Math.max(Math.min(Math.min(b[2] - b[0], b[3] - b[1]) / (40 * S), Math.sqrt((b[2] - b[0]) * (b[3] - b[1])) / (80 * S)), 0.7), 2.5);   // by the short side, at most sqrt(box area) / 80 (a thin handle seen slanted has a square box): ring 30 x 155 px -> 0.75, calendar sheet -> 1.4, raised ticket -> 2.5 (was sqrt(area) / 120, at most 1.3); the glow reaches about the part's thickness
    let sT = (hl.tight ?? HALO.tight) * s * S, sW = (hl.wide ?? HALO.wide) * s * S;
    if (hl.px) { sW = hl.px * S / 2.5; sT = Math.min(sT, hl.px * S / 4); }                                    // halo.px = the total reach
    sW = Math.min(Math.max(sW, x / 2), 32 * S);
    return { sT, sW, R: 2.5 * sW, tiny: e.floor ? Math.min(Math.max(3 * (1 - a * c / FLOOR), 0), 1) : 0 }; };   // tiny 0..1: how much of the small-part halo it gets
  // picture + emphasis of `events` -> target (null = the canvas)
  function draw(events, camera, target, aOut = 0) {
    SHARED.projInv.value.copy(camera.projectionMatrixInverse);
    const auto = renderer.autoClear, a0 = renderer.getClearAlpha(); renderer.getClearColor(clear);
    const parts = (mat, rt = rtE) => { renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.clear();
      for (const e of events) { const swapped = []; e.object.traverse((m) => { if (m.isMesh && m.material && m.material.colorWrite !== false) { swapped.push([m, m.material]); m.material = (mat === plain && e.material.userData.plain) || mat || e.material; } });
        renderer.render(e.object, camera);
        for (const [m, old] of swapped) m.material = old; } };
    let best = null, top = 0, sT = 0, sW = 0;                                    // shortcut: one halo colour / strength / reach per frame (the strongest active event; the widest reach), per-event halos when two different ones must overlap in time
    // the key light's direction on screen (y up); a sun along the view axis has none: then from the upper left
    const L = sun ? v.copy(sun.position).normalize().transformDirection(camera.matrixWorldInverse) : v.set(0, 0, 1), ll = Math.hypot(L.x, L.y), lx = ll > 0.2 ? L.x / ll : -0.45, ly = ll > 0.2 ? L.y / ll : 0.89;
    for (const e of events) { const b = boxPx(e.object, camera), gu = e.material.uniforms;
      gu.gBox.value.set((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, lx, ly); gu.gHalf.value = Math.max(0.5 * (Math.abs(lx) * (b[2] - b[0]) + Math.abs(ly) * (b[3] - b[1])), 1); }
    for (const e of events) { const f = e.fit = fit(e, camera); sT = Math.max(sT, f.sT); sW = Math.max(sW, f.sW); }
    // the core's depth: the part's thickness on screen against the blur that measures it - the WIDE coverage when the middle of the part reaches 0.8 of it
    // (a calendar sheet: hot in the middle, gold to the edges), else the TIGHT one (a handle, an amount panel 34 px thick), each scaled to the coverage its middle can reach
    for (const e of events) { const b = boxPx(e.object, camera), th = Math.min(Math.min(b[2] - b[0], b[3] - b[1]), Math.sqrt((b[2] - b[0]) * (b[3] - b[1])) / 2), cm = (sg) => erf(th / (2.83 * sg)), w = cm(sW) >= 0.8;
      const c = Math.max(cm(w ? sW : sT), 0.55); e.material.uniforms.depK.value.set(w ? 1 : 0, 0.5 * c, 0.97 * c); }   // 0 on the outline (half the middle's coverage), 1 in the middle
    for (const e of events) { const f = e.fit;
      const k = e.halo ? Math.max(e.halo.strength ?? HALO.strength, 0.25 * f.tiny) * e.k * e.k : 0;   /* the glow follows the level SQUARED - the part catches the light first, the bloom grows after it (on an onset frame the stronger glow out-changed the part) */ if (k > top) { top = k; best = e; } }
    parts(plain);                                                                  // 1. the parts in their PLAIN colour -> blurred = the mean colour of each part (rgb x coverage) and the halo (coverage)
    down.material.uniforms.t.value = rtE.texture; renderer.setRenderTarget(rtA); down.render(renderer);
    const bu = blur.material.uniforms; bu.s.value = Math.max(sW / 4, 0.5);         // the wide glow: sigma sW px = sW / 4 texels of the quarter-size target
    bu.t.value = rtA.texture; bu.d.value.set(4 / W, 0); renderer.setRenderTarget(rtB); blur.render(renderer);
    bu.t.value = rtB.texture; bu.d.value.set(0, 4 / H); renderer.setRenderTarget(rtW); blur.render(renderer);
    bu.s.value = Math.max(sT / 4, 0.5);                                            // the tight glow (also the source of the part's mean below)
    bu.t.value = rtA.texture; bu.d.value.set(4 / W, 0); renderer.setRenderTarget(rtB); blur.render(renderer);
    bu.t.value = rtB.texture; bu.d.value.set(0, 4 / H); renderer.setRenderTarget(rtA); blur.render(renderer);
    down8.material.uniforms.t.value = rtA.texture; renderer.setRenderTarget(rtC); down8.render(renderer);                    // ... and blurred much wider (sigma 6 texels of 32 px) = the mean of the whole part
    bu.s.value = 6 * S; bu.t.value = rtC.texture; bu.d.value.set(32 / W, 0); renderer.setRenderTarget(rtD); blur.render(renderer);
    bu.t.value = rtD.texture; bu.d.value.set(0, 32 / H); renderer.setRenderTarget(rtC); blur.render(renderer);
    parts(sil, rtS);                                                               // the parts' whole silhouettes: no glow on them
    parts(zmat, rtP);                                                              // the parts' distance (their own nearest surface), and blurred as wide as the glow (what is nearer than THAT is in front)
    down.material.uniforms.t.value = rtP.texture; renderer.setRenderTarget(rtZ); down.render(renderer);
    bu.s.value = Math.max(sW / 4, 0.5); bu.t.value = rtZ.texture; bu.d.value.set(4 / W, 0); renderer.setRenderTarget(rtB); blur.render(renderer);
    bu.t.value = rtB.texture; bu.d.value.set(0, 4 / H); renderer.setRenderTarget(rtZ); blur.render(renderer);
    renderer.setRenderTarget(rtF); renderer.setClearColor(0x000000, 0); renderer.clear();   // the character cards' distance
    for (const c of characters) { const card = c.ch?.object?.children[0]; if (!card || !shown(card)) continue; const sw = [];
      card.traverse((m) => { if (!m.isMesh) return; sw.push([m, m.material, m.visible, m.onBeforeRender]); m.onBeforeRender = () => {}; if (m.material?.map) m.material = zOf(m.material.map); else m.visible = false; });   // the card and its ball hands (their tint hook off); the shadow receiver off
      renderer.render(card, camera); for (const [m, mt, vis, ob] of sw) { m.material = mt; m.visible = vis; m.onBeforeRender = ob; } }
    parts(null);                                                                   // 2. the parts in their emphasised colour
    renderer.autoClear = auto; renderer.setClearColor(clear, a0);
    const cu = comp.material.uniforms; cu.soft.value = Math.max(...events.map((e) => e.soft)) * S; cu.haloK.value = top; cu.tiny.value = best?.fit.tiny ?? 0; cu.aOut.value = aOut; cu.maskOut.value = MASK && !aOut ? 1 : 0;
    if (best) { cu.haloC.value.copy(raw(best.halo.color ?? HALO.color)); cu.haloT.value = best.halo.tint ?? HALO.tint; cu.hotC.value.copy(raw(best.halo.hot ?? HALO.hot)); }
    // the light each event throws: the 4 strongest, at the centre of the part's box pulled toward the lens by half its radius
    const lit = events.filter((e) => e.spill > 0).sort((a, b) => b.k * b.spill - a.k * a.spill).slice(0, 4); cu.spillK.value = lit.length ? 1 : 0;
    for (let i = 0; i < 4; i++) { const e = lit[i]; cu.lk.value[i] = e ? e.k * e.spill : 0; if (!e) continue;
      box.setFromObject(e.object); const r = Math.max(0.5 * box.getSize(v).length(), 0.02); box.getCenter(v).applyMatrix4(camera.matrixWorldInverse); v.addScaledVector(v.clone().normalize(), -0.5 * r);
      cu.lp.value[i].set(v.x, v.y, v.z, r * SPILL.reach); }
    renderer.setRenderTarget(target); comp.render(renderer);
  }
  // the self-check of one event on its peak frame: drawn alone into a scratch target and compared with the plain picture inside its screen box
  let rtM = null;
  function measure(e, camera) {
    rtM ??= new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    draw([e], camera, rtM, 1);
    const b = boxPx(e.object, camera), pad = Math.ceil(e.fit.R + (e.soft + 4) * S), x0 = Math.max(0, Math.floor(b[0] - pad)), y0 = Math.max(0, Math.floor(b[1] - pad)), w = Math.min(W, Math.ceil(b[2] + pad)) - x0, h = Math.min(H, Math.ceil(b[3] + pad)) - y0;
    let part = 0, seen = 0, sum = 0, v0 = 0, v1 = 0, body = 0;
    if (w > 0 && h > 0) { const A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(final, x0, y0, w, h, A); renderer.readRenderTargetPixels(rtM, x0, y0, w, h, B);
      for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(B[i] - A[i]), Math.abs(B[i + 1] - A[i + 1]), Math.abs(B[i + 2] - A[i + 2]));
        if (d > 15) seen++; if (B[i + 3] > 127) { part++; v0 += Math.max(A[i], A[i + 1], A[i + 2]); v1 += Math.max(B[i], B[i + 1], B[i + 2]); } }
      // the change is measured on the part's BODY: its ink (plain V under 0.6 of the part's mean) stays dark by design and must not count as "not lit"
      for (let i = 0; i < A.length; i += 4) if (B[i + 3] > 127 && Math.max(A[i], A[i + 1], A[i + 2]) >= 0.6 * v0 / part) { body++; sum += Math.max(Math.abs(B[i] - A[i]), Math.abs(B[i + 1] - A[i + 1]), Math.abs(B[i + 2] - A[i + 2])); } }
    // the part's WHOLE silhouette (what stands on it included), 1 bit per 4 x 4 px, rows from the top
    // a target region -> 1 bit per 4 x 4 px block, rows from the top; a block is on when `need` of its pixels pass (sil: any one; front: half of them)
    const pack = (rt, x0, y0, rw, rh, ch, need) => { const sw = Math.ceil(rw / 4), sh = Math.ceil(rh / 4); if (!(sw > 0 && sh > 0)) return null; const S = new Uint8Array(rw * rh * 4), bits = new Uint8Array(Math.ceil(sw * sh / 8));
      renderer.readRenderTargetPixels(rt, x0, y0, rw, rh, S);
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { let on = 0; for (let y = 4 * j; y < Math.min(4 * j + 4, rh); y++) for (let x = 4 * i; x < Math.min(4 * i + 4, rw); x++) if (S[((rh - 1 - y) * rw + x) * 4 + ch] > 127) on++;
        if (on >= need) bits[(j * sw + i) >> 3] |= 128 >> ((j * sw + i) & 7); }
      let str = ''; for (let i = 0; i < bits.length; i += 8192) str += String.fromCharCode(...bits.subarray(i, i + 8192));
      return { x: x0, y: H - y0 - rh, w: sw, h: sh, step: 4, bits: btoa(str) }; };
    const sb = [Math.max(0, Math.floor(b[0])), Math.max(0, Math.floor(b[1])), Math.min(W, Math.ceil(b[2])), Math.min(H, Math.ceil(b[3]))], sil = pack(rtS, sb[0], sb[1], sb[2] - sb[0], sb[3] - sb[1], 3, 1);
    // what stands IN FRONT of the part round it (cards, arms, hands, held props): it keeps its ink and takes no gold
    comp.material.uniforms.maskOut.value = 2; renderer.setRenderTarget(rtM); comp.render(renderer); comp.material.uniforms.maskOut.value = 0;
    const front = w > 0 && h > 0 ? pack(rtM, x0, y0, w, h, 0, 8) : null;
    renderer.setRenderTarget(null);
    const r3 = (x) => Math.round(x * 1000) / 1000, change = body ? sum / body / 255 : 0, share = seen / (W * H);
    flag(e.rec, { frame: e.frame, part, share: r3(100 * share), change: r3(change), v: part ? [r3(v0 / part / 255), r3(v1 / part / 255)] : null, box: [b[0], H - b[3], b[2], H - b[1]].map(Math.round), sil, front, ok: part > 0 && change >= VISIBLE.change && share >= VISIBLE.share });
  }
  return { target: final, drain: () => ACTIVE.splice(0),
    // call after the finished picture has been rendered into `target`: draws picture + emphasis to the canvas
    render(events, camera) {
      draw(events, camera, null);
      for (const e of events) if (e.measure) { e.measure = false; measure(e, camera); }
    } };
}
