// Lit procedural surfaces of the lit world. No textures: every surface is a built-in lit material (Lambert, or Standard
// when roughness / metalness is given) whose albedo AND normal are computed in the fragment shader from a height function in METRES,
// so the sun, the hemisphere fill, shadows and AO of lib/lit.js shade bevels, mortar, plank edges and facets for real.
//   createSurfaces(lit) -> { stone, masonry, masonryBox, block, merlon, battlement, archway, archRing, quoins, pavers, planks, timber, beam, log, roof, plaster, dirt, earth, path, pathStones, gravelBed, track, sand, snow, ice, cliff, cobble, ballastBed, stones, ballast, blocks, noise, cells }
// Mapping is positional (no UVs needed): the dominant axis of the normal picks the plane, 1 unit = 1 m.
//   space: 'world' (default for masonry / ground: continuous over neighbouring meshes, static things) | 'object' (default for wood: moves with the prop, scale-compensated)
// Colours: `lit` = hex or [hex, ...] (+ `weights`) = the ON-SCREEN colour(s) wanted in full sun on `normal` (default: up for ground kinds,
//   a wall turned to the sun for wall kinds), solved with lit.albedoFor in the look that is active NOW -> create surfaces while the day look is active.
//   `albedo: true` = take the hexes as albedo as given.
// Extra options (any kind): foot / footTone / footY = contact darkening band up a wall from the ground (world space only; S.stone: 0.22 m),
//   edge = lighten chamfer strips (S.beam / S.quoins set it); blocks: cavity / cavityWidth = soft painted occlusion towards the joints, grainFine = hairline grain octave;
//   noise: pebbles (0..1 share of cells) / pebbleSize / pebbleLit / pebbleGap / pebbleRim / pebbleHeight = flat stones embedded in the ground (S.path).
// Lines (joints, cracks) are box-filtered with the pixel footprint, so they fade instead of shimmering at distance.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { sdf } from './grass.js';

const g22 = (x) => f(Math.max(x, 0) ** 2.2);
const f = (x) => { const s = Number(x).toFixed(5); return s.includes('.') ? s : s + '.0'; };
const v3 = (c) => `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
export const rng = (seed = 1) => () => { let t = (seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // mulberry32

const COMMON = /* glsl */`
  varying vec3 sP; varying vec3 sN; varying mat3 sM; varying float sOff;
  float sEnd = 0.0;
  float sH1(float n) { return fract(sin(mod(n, 289.0) * 127.1 + 1.7) * 43758.5453); }
  float sH2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 sH22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float sVn(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(sH2(i), sH2(i + vec2(1, 0)), u.x), mix(sH2(i + vec2(0, 1)), sH2(i + vec2(1, 1)), u.x), u.y); }
  float sFbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * sVn(p); p = p * 2.03 + 17.3; a *= 0.5; } return s / 0.9375; }
  // coverage of a line of half-width w at distance d from its centre, box-filtered over a pixel footprint fw
  float sCover(float d, float w, float fw) { return clamp((min(w, d + 0.5 * fw) - max(-w, d - 0.5 * fw)) / fw, 0.0, 1.0); }
  // fine noise that fades out (to its mean) once a pixel covers more than half a period
  float sFine(vec2 p, float freq, vec2 fw) { return (sVn(p * freq) - 0.5) * 2.0 * clamp(0.6 / (freq * max(fw.x, fw.y)) - 0.2, 0.0, 1.0); }
`;

const palette = (cols, weights) => {                                             // vec3 sPal(float t): pick by cumulative weight
  const w = cols.map((_, i) => weights?.[i] ?? 1), sum = w.reduce((a, b) => a + b, 0); let acc = 0, s = '';
  cols.forEach((c, i) => { acc += w[i] / sum; s += i < cols.length - 1 ? `t < ${f(acc)} ? ${v3(c)} : ` : v3(c); });
  return `vec3 sPal(float t) { return ${s}; }\n`;
};

// ---- pattern: BLOCKS (courses of jittered blocks: ashlar wall, pavers, planks, roof tiles, block wall) ----
const BLOCKS = (o) => /* glsl */`
  float sPat(vec2 p, vec2 fw, out vec3 col) {
    if (sEnd > 0.5) {                                                             // end grain: growth rings round the member's axis
      float r0 = length(p), ea = atan(p.y, p.x), sd = sOff * 91.0 + ${f(o.seed)}, fwm = max(fw.x, fw.y), hE = 0.0;
      float r = r0 * (1.0 + ${f(o.ringWarp)} * (0.6 * sin(ea * 3.0 + sd) + 0.4 * sin(ea * 7.0 + sd * 2.3))) + 0.012 * sFbm(p * 9.0 + sOff) + ${f(o.ringWarp * 0.5 * o.ringPitch / 0.07)} * sin(r0 * 31.0 + sd);   // growth rings: not round, not evenly spaced
      col = ${o.endColor ? v3(o.endColor) : `sPal(sH1(sd))`} * ${g22(o.endTone)} * (1.0 + 2.2 * ${f(o.rings)} * sin(r * ${f(6.2832 / o.ringPitch)}) * clamp(0.5 / (fwm / ${f(o.ringPitch)}) - 0.5, 0.0, 1.0));
      ${o.cracks ? `{ float sa = (ea / 6.2832 + 0.5) * 9.0, si = floor(sa), h1 = sH1(si * 7.3 + sd), h2 = sH1(si * 3.1 + sd + 5.0), big = step(si, 0.5);   // drying checks: radial, from the pith, each dies out at its own radius; sector 0 is the wide split
        float ca = (si + 0.5 + 0.5 * (h1 - 0.5)) / 9.0 * 6.2832 - 3.14159 + 0.3 * (sVn(vec2(r0 * 28.0, si + sd)) - 0.5), len = ${f(o.crackLen)} * mix(0.35 + 0.65 * h2, 1.0, big);
        float ck = step(1.0 - max(big, ${f(o.cracks)}), h1 * 0.999) * sCover(r0 * sin(ea - ca), ${f(o.crackWidth)} * (1.0 + 1.6 * big) * clamp(1.0 - r0 / len, 0.0, 1.0) * smoothstep(0.0, 0.012, r0 + 0.004), fwm) * step(0.0, cos(ea - ca));
        col *= 1.0 - 0.84 * ck; hE -= 0.004 * ck; col *= 1.0 - 0.3 * exp(-r0 * r0 / 0.0009); }` : ''}
      ${o.rim ? `{ float rm = smoothstep(${f(o.rim[0] - o.rim[1] - 0.004)}, ${f(o.rim[0] - o.rim[1])}, r0 + 0.006 * sin(ea * 9.0 + sd)); col = mix(col, sPal(sH1(sd)) * ${g22(0.5)}, rm); hE -= 0.003 * rm; }   // the bark ring round a log's end`: ''}
      return hE;
    }
    float per = ${f(o.course[0] + o.course[1])}, r0 = floor(p.y / per), fy = p.y - r0 * per, row = r0 * 2.0, hh = ${f(o.course[0])};
    if (fy > hh) { row += 1.0; fy -= hh; hh = ${f(o.course[1])}; }
    float len = ${f(o.length)}, x = p.x / len + ${f(o.bond)} * row + ${f(o.rowShift)} * sH1(row * 1.37 + ${f(o.seed)}), i = floor(x);
    #define SJ(k) (${f(o.jitter)} * (sH2(vec2(k, row) + ${f(o.seed)}) - 0.5))
    float lb = i + SJ(i), rb = i + 1.0 + SJ(i + 1.0);
    if (x < lb) { rb = lb; i -= 1.0; lb = i + SJ(i); } else if (x > rb) { lb = rb; i += 1.0; rb = i + 1.0 + SJ(i + 1.0); }
    vec2 id = vec2(i, row) + ${f(o.seed)} + sOff * 57.0;
    float dV = min(x - lb, rb - x) * len, dH = min(fy, hh - fy), e = min(dH - ${f(o.jointH / 2)}, dV - ${f(o.jointV / 2)});
    vec2 c = vec2((x - 0.5 * (lb + rb)) * len, fy - 0.5 * hh), tl = sH22(id + 3.3) - 0.5;
    float bH = smoothstep(0.0, ${f(o.bevel)}, dH - ${f(o.jointH / 2)}), bV = smoothstep(0.0, ${f(o.bevelV ?? o.bevel)}, dV - ${f(o.jointV / 2)});   // tilt + roughness fade to 0 at the joints: no height step (= 1 px light / dark line) between neighbours
    float h = ${f(o.depth)} * min(bH, 1.0 - ${f(o.depthV)} * (1.0 - bV)) + bH * bV * (${f(o.tilt)} * dot(c, tl) + ${f(o.rough)} * (sFbm(p * ${f(o.roughFreq)} + id * 7.1) - 0.5))
      + ${f(o.lap)} * (${o.lapDir > 0 ? 'fy / hh' : '1.0 - fy / hh'});
    float tn = 1.0 + ${f(o.vary)} * (sH2(id + 5.7) * 2.0 - 1.0), gv = p.y;
    ${o.knots ? `float kn = 0.0, kr = 9.0;                                             // knots: one per knotPitch of board at most; the grain lines part round each (gv = the across-grain coordinate the grain is drawn with)
    { float kx = p.x / ${f(o.knotPitch)} + 3.7 * sH2(id + 1.9), ki = floor(kx); vec2 kh = sH22(vec2(ki, 7.7) + id * 3.1); float rk = ${f(o.knotSize)} * (0.5 + kh.x), on = step(sH2(vec2(ki, 3.3) + id), ${f(o.knots)});
      vec2 kd = vec2((kx - ki - 0.25 - 0.5 * kh.y) * ${f(o.knotPitch)}, fy - hh * (0.3 + 0.4 * sH2(vec2(ki, 5.1) + id))); float q2 = (0.2 * kd.x * kd.x + kd.y * kd.y) / (rk * rk);
      gv += on * 1.7 * kd.y / (q2 + 1.0); kr = sqrt(0.5 * kd.x * kd.x + kd.y * kd.y) / rk + 0.25 * (sVn(kd * 260.0 + id) - 0.5); kn = on * (1.0 - smoothstep(0.7, 1.0, kr)); kr = mix(9.0, kr, on); }` : ''}
    tn += ${f(o.grain)} * (sFbm(vec2(p.x * ${f(o.grainFreq[0])}, gv * ${f(o.grainFreq[1])}) + id * 13.1) - 0.5) * 2.0 * clamp(0.5 / (${f(o.grainFreq[1])} * fw.y) - 0.3, 0.0, 1.0);
    tn += ${f(o.grain * o.grainFine)} * (sVn(vec2(p.x * ${f(o.grainFreq[0] * 2.7)}, gv * ${f(o.grainFreq[1] * 3.3)}) + id * 5.3) - 0.5) * 2.0 * clamp(0.5 / (${f(o.grainFreq[1] * 3.3)} * fw.y) - 0.3, 0.0, 1.0);
    ${o.figure ? `{ float fg = 0.5 + 0.5 * sin(6.2832 * (gv / ${f(o.figurePitch)} + 2.4 * sFbm(vec2(p.x * 0.8, gv * 7.0) + id * 13.1)));   // growth-ring figure: dark lines that wander and close into cathedrals (not straight streaks)
      tn -= ${f(o.figure)} * (fg * fg * fg - 0.3) * clamp(0.5 / (fw.y / ${f(o.figurePitch)}) - 0.3, 0.0, 1.0); }` : ''}
    ${o.knots ? `tn -= ${f(o.knotTone)} * kn * (0.75 + 0.25 * smoothstep(0.5, 0.0, kr)) + ${f(o.knotTone * 0.35)} * (1.0 - kn) * exp(-kr * kr * 0.35) * step(kr, 4.0);   // a dark core, a soft darker halo the grain bends through`: ''}
    { float cv = 1.0 - smoothstep(0.0, ${f(o.cavityWidth)}, e); tn -= ${f(o.cavity)} * cv * cv; }
    tn += ${f(o.speck)} * sFine(p + id * 0.37, ${f(o.speckFreq)}, fw) + ${f(o.stain)} * (sFbm(p * ${f(o.stainFreq)} + ${f(o.seed)}) - 0.5) * 2.0 + ${f(o.mottle)} * (sFbm(p * ${f(o.mottleFreq)} + id * 3.3) - 0.5) * 2.0;
    tn += ${f(o.wear)} * (1.0 - smoothstep(0.0, ${f(o.wearWidth)}, e)) * (0.4 + 0.6 * sVn(p * 23.0 + id));
    ${o.nick ? `{ vec2 nc = vec2(p.x * 9.0, p.y * 110.0) + id * 3.1, ni = floor(nc), nf = fract(nc); tn -= ${f(o.nick)} * step(0.955, sH2(ni + 0.5)) * smoothstep(0.0, 0.12, nf.x) * smoothstep(1.0, 0.5, nf.x) * clamp(0.5 / (110.0 * fw.y) - 0.3, 0.0, 1.0); }   // short dark checks along the grain`: ''}
    ${o.grit ? `{ float gm = max(fw.x, fw.y), gk = clamp(0.6 / (${f(o.gritFreq)} * gm) - 0.2, 0.0, 1.0), gk2 = clamp(0.6 / (${f(o.gritFreq * 0.31)} * gm) - 0.2, 0.0, 1.0);   // grit: sparse dark pits + a finer-than-mottle pitting of the face, both real relief (the low sun rakes them); fades out where a pixel covers more than half a pit
      vec2 gq = p * ${f(o.gritFreq)} + id * 1.7, gi = floor(gq), gf = fract(gq) - 0.5 - 0.5 * (sH22(gi) - 0.5); float pit = step(${f(1 - o.pits)}, sH2(gi + 13.1)) * (1.0 - smoothstep(0.1, 0.42, length(gf))) * gk;
      float g2 = (sVn(p * ${f(o.gritFreq * 0.31)} + id * 2.3) - 0.5) * 2.0 * gk2;
      tn += ${f(o.grit)} * (0.55 * g2 - pit); h += ${f(o.gritDepth)} * bH * bV * (0.7 * g2 - pit); }` : ''}
    ${o.streak ? `tn -= ${f(o.streak)} * smoothstep(0.5, 0.8, sFbm(vec2(p.x * 2.6, p.y * 0.3) + ${f(o.seed)} * 5.1 + id));   // rain streaks down a wall face`: ''}
    ${o.bark ? `{ vec2 bq = vec2(p.x * ${f(o.barkFreq[0])}, gv * ${f(o.barkFreq[1])}) + sOff * 31.0 + ${f(o.seed)};   // bark: plates between wandering furrows that run along the member, broken by short cross cracks; real relief
      float b1 = abs(2.0 * sFbm(bq) - 1.0), b2 = abs(2.0 * sFbm(bq * vec2(2.6, 0.4) + 17.0) - 1.0), b3 = abs(2.0 * sFbm(bq * vec2(1.7, 3.3) + 9.0) - 1.0), fur = smoothstep(0.0, 0.22, b1) * (0.6 + 0.4 * smoothstep(0.0, 0.09, b2)) * (0.72 + 0.28 * smoothstep(0.0, 0.16, b3)), fine = sFbm(bq * vec2(4.0, 3.0) + 5.0) - 0.5;
      tn *= mix(${f(o.barkTone)}, 1.0, fur) * (1.0 + 0.3 * fine); h += ${f(o.bark)} * (fur - 1.0 + 0.35 * fine); }` : ''}
    ${o.crack ? `{ vec2 cp = p + ${f(o.seed)} * 3.1; float ck = 0.0, L = ${f(1.9 / o.crackFreq)};   // hairline cracks: two families of nearly straight, slightly jagged diagonals, each visible in a few short stretches only (they cross the joints, like the cracks of an old wall)
      for (int ci = 0; ci < 2; ci++) { vec2 dr = ci == 0 ? vec2(0.83, 0.56) : vec2(-0.45, 0.89); float u = (dot(cp, dr) + 0.1 * L * (sFbm(cp * 1.3 + float(ci) * 9.0) - 0.5) + 0.014 * (sVn(cp * 21.0) - 0.5)) / L + 0.37 * float(ci);
        float sg = smoothstep(${f(1 - 0.45 * o.crack)}, ${f(1.06 - 0.45 * o.crack)}, sVn(vec2(floor(u + 0.5) * 7.3 + float(ci) * 3.0, dot(cp, vec2(-dr.y, dr.x)) * ${f(o.crackFreq * 0.8)})));
        ck = max(ck, sCover((fract(u + 0.5) - 0.5) * L, ${f(o.crackWidth)} * sg, max(fw.x, fw.y)) * step(0.01, sg)); }
      tn *= 1.0 - 0.55 * ck; }` : ''}   // tone only: the two extra pattern samples taken for the normal then skip this block
    col = sPal(sH2(id * 1.7 + 9.1)) * pow(max(tn, 0.0), 2.2);
    float mH = sCover(dH, ${f(o.jointH / 2)}, fw.y), mV = sCover(dV, ${f(o.jointV / 2)}, fw.x);
    col = mix(col, ${o.jointColor ? v3(o.jointColor) : `col * ${g22(o.jointToneV)}`}, mV * (1.0 - mH));
    col = mix(col, ${o.jointColor ? v3(o.jointColor) : `col * ${g22(o.jointToneH)}`}, mH);
    return h;
  }`;
const BLOCK_DEFAULTS = { course: [0.3, 0.3], length: 0.6, jitter: 0, bond: 0.5, rowShift: 0, jointH: 0.02, jointV: 0.02, jointToneH: 0.3, jointToneV: 0.5, jointColor: null,
  bevel: 0.02, bevelV: null, depthV: 1, depth: 0.008, tilt: 0, rough: 0, roughFreq: 30, lap: 0, lapDir: 1, vary: 0.05, grain: 0, grainFreq: [1.2, 40], grainFine: 0.8, cavity: 0, cavityWidth: 0.03, speck: 0.03, speckFreq: 260, stain: 0.03, stainFreq: 0.9, mottle: 0, mottleFreq: 7,
  wear: 0, wearWidth: 0.02, nick: 0, grit: 0, gritFreq: 85, gritDepth: 0.0012, pits: 0.3, streak: 0, endTone: 0.8, rings: 0.06, ringPitch: 0.009, ringWarp: 0.05, cracks: 0, crackLen: 0.2, crackWidth: 0.003, rim: null,
  knots: 0, knotPitch: 0.55, knotSize: 0.014, knotTone: 0.3, figure: 0, figurePitch: 0.011, bark: 0, barkFreq: [3.2, 30], barkTone: 0.5, crack: 0, crackFreq: 1.6 };

// ---- pattern: NOISE (plaster, dirt, sand, snow; + strata: rock cliff) ----
const NOISE = (o) => /* glsl */`
  ${o.pebbles ? /* glsl */`
  float sPeb(vec2 q, float size, float fwm, inout vec3 col) {                     // one flat oval stone per jittered grid cell, lying in the dirt
    vec2 g = q / size, ig = floor(g), rn = sH22(ig + 41.0); float rad = 0.17 + 0.25 * sH2(ig + 7.0), a = 6.283 * sH2(ig + 2.0);
    vec2 d2 = g - ig - (0.5 + (rn - 0.5) * (1.0 - 2.2 * rad)); d2 = vec2(cos(a) * d2.x - sin(a) * d2.y, sin(a) * d2.x + cos(a) * d2.y); d2.y *= 1.3 + 1.6 * sH2(ig + 3.0); d2 += 0.13 * (vec2(sVn(g * 4.0), sVn(g * 4.0 + 9.0)) - 0.5);
    float d = (length(d2) - rad) * size, on = step(sH2(ig + 17.0), ${f(o.pebbles)}), rw = ${f(o.pebbleRim)};
    col = mix(col, ${v3(o.pebbleGap)}, on * ${f(o.pebbleRimTone)} * (1.0 - smoothstep(0.0, 2.0 * rw, abs(d - 0.5 * rw))) * clamp(rw / fwm, 0.0, 1.0));
    col = mix(col, ${v3(o.pebbleLit)} * pow(1.0 + ${f(o.pebbleVary)} * (sH2(ig + 9.0) * 2.0 - 1.0), 2.2), on * clamp(0.5 - d / fwm, 0.0, 1.0));
    return on * ${f(o.pebbleHeight)} * smoothstep(0.0, -0.3 * rad * size, d);
  }` : ''}
  float sPat(vec2 p, vec2 fw, out vec3 col) {
    vec2 q = p + ${f(o.seed)} * 3.7;
    float n = sFbm(q * ${f(o.freq)}), h = ${f(o.amp)} * n + ${f(o.amp2)} * sFbm(q * ${f(o.freq2)} + 31.0), t = sFbm(q * ${f(o.patchFreq)} + 11.0);
    ${o.strata ? /* glsl */`
    float yb = p.y / ${f(o.strata)} + ${f(o.warp)} * (sFbm(vec2(q.x * 0.31, q.y * 0.12)) - 0.5), b = floor(yb), fb = yb - b, bh = sH1(b + ${f(o.seed)});
    float thick = 0.35 + 0.65 * sH1(b * 3.1 + 7.0);                             // some beds are thin: split the band again
    if (fb > thick) { bh = sH1(b + 77.7 + ${f(o.seed)}); b += 0.5; fb = (fb - thick) / (1.0 - thick); } else fb /= thick;
    float fwb = fw.y / ${f(o.strata)};
    h += ${f(o.ledge)} * bh * smoothstep(0.0, 0.12, fb) * smoothstep(1.0, 0.94, fb);
    col = sPal(sH1(b * 5.3 + 2.0 + ${f(o.seed)})) * pow(1.0 + ${f(o.streak)} * (sFbm(vec2(q.x * ${f(o.streakFreq)}, q.y * 0.25 + b * 3.0)) - 0.5) * 2.0, 2.2);
    col *= 1.0 - ${f(1 - o.crackTone ** 2.2)} * sCover(min(fb, 1.0 - fb), 0.02, fwb);` : /* glsl */`
    col = mix(sPal(0.0), sPal(0.999), smoothstep(${f(0.5 - o.patchEdge)}, ${f(0.5 + o.patchEdge)}, t));`}
    col *= pow(max(1.0 + ${f(o.vary)} * (n - 0.5) * 2.0 + ${f(o.speck)} * sFine(q, ${f(o.speckFreq)}, fw) + ${f(o.grit)} * (sFine(q + 3.1, ${f(o.gritFreq)}, fw) + 0.6 * sFine(q.yx + 7.7, ${f(o.gritFreq * 2.3)}, fw)), 0.0), 2.2);
    ${o.grit ? `h += ${f(o.gritDepth)} * (sFine(q + 3.1, ${f(o.gritFreq)}, fw) + 0.6 * sFine(q.yx + 7.7, ${f(o.gritFreq * 2.3)}, fw));   // clods and grit: real relief, the low sun rakes it`: ''}
    ${o.pebbles ? `{ float fwm = max(fw.x, fw.y); h += sPeb(q, ${f(o.pebbleSize)}, fwm, col) + sPeb(q * 1.37 + 23.0, ${f(o.pebbleSize * 0.62)}, fwm * 1.37, col); }` : ''}
    return h;
  }`;
const NOISE_DEFAULTS = { freq: 2.2, amp: 0.02, freq2: 14, amp2: 0.003, patchFreq: 0.5, patchEdge: 0.12, vary: 0.05, speck: 0.03, speckFreq: 220, pebbles: 0, pebbleSize: 0.1, pebbleLit: '#b59868', pebbleGap: '#8f7147', pebbleRim: 0.004, pebbleRimTone: 0.22, pebbleVary: 0.09, grit: 0, gritFreq: 38, gritDepth: 0.0014, pebbleHeight: 0.0012, strata: 0, warp: 1.2, ledge: 0.05, streak: 0.1, streakFreq: 3, crackTone: 0.45 };

// ---- pattern: CELLS (Voronoi: flat faceted stones with dark cracks = ballast bed, cobbles, flagstones, cracked ice) ----
const CELLS = (o) => /* glsl */`
  float sPat(vec2 p, vec2 fw, out vec3 col) {
    vec2 q = p / ${f(o.size)} + ${f(o.seed)} * 1.9; q += ${f(o.warp)} * (vec2(sVn(q * 0.45), sVn(q * 0.45 + 19.0)) - 0.5); q.x *= 1.0 + ${f(o.stretch)}; vec2 ip = floor(q), fp = q - ip, mr = vec2(0.0), mg = vec2(0.0); float d1 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + ${f(o.jitter)} * (sH22(ip + g) - 0.5) + 0.5 - fp; float d = dot(r, r); if (d < d1) { d1 = d; mr = r; mg = g; } }
    float bd = 9.0;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + ${f(o.jitter)} * (sH22(ip + g) - 0.5) + 0.5 - fp; vec2 dr = r - mr; if (dot(dr, dr) > 1e-5) bd = min(bd, dot(0.5 * (mr + r), normalize(dr))); }
    bd *= ${f(o.size)}; vec2 id = ip + mg;
    float h = ${f(o.depth)} * smoothstep(0.0, ${f(o.bevel)}, bd - ${f(o.joint / 2)}) + ${f(o.tilt)} * dot(-mr * ${f(o.size)}, sH22(id + 4.4) - 0.5) + ${f(o.height)} * sH2(id + 8.8) * step(${f(o.joint / 2)}, bd);
    col = sPal(sH2(id * 1.3 + 2.2)) * pow(max(1.0 + ${f(o.vary)} * (sH2(id + 6.1) * 2.0 - 1.0) + ${f(o.speck)} * sFine(p, ${f(o.speckFreq)}, fw), 0.0), 2.2);
    col = mix(col, ${o.jointColor ? v3(o.jointColor) : `col * ${g22(o.jointTone)}`}, sCover(bd, ${f(o.joint / 2)}, max(fw.x, fw.y)));
    return h;
  }`;
const CELL_DEFAULTS = { warp: 0.5, stretch: 0.25, size: 0.12, jitter: 0.9, joint: 0.006, jointTone: 0.25, jointColor: null, bevel: 0.01, depth: 0.004, tilt: 0.25, height: 0, vary: 0.06, speck: 0.03, speckFreq: 300 };

const STONE = { lit: ['#b0aa97', '#b9b3a0', '#a9a290', '#b4b09d', '#ada189', '#cbc3b1'], course: [0.24, 0.4], length: 0.42, jitter: 0.55, bond: 0.37, rowShift: 5, jointH: 0.024, jointV: 0.018, jointColor: '#514938', weights: [3, 3, 3, 3, 1, 1],
  bevel: 0.03, bevelV: 0.018, depthV: 0.55, depth: 0.011, tilt: 0.05, rough: 0.004, roughFreq: 22, vary: 0.06, crack: 0.3, crackWidth: 0.0022, speck: 0.045, speckFreq: 240, stain: 0.05, mottle: 0.1, mottleFreq: 5, cavity: 0.1, cavityWidth: 0.04, foot: 0.22,
  grit: 0.075, gritFreq: 85, gritDepth: 0.0004, pits: 0.14, streak: 0.07 };   // ashlar is SMOOTH: soft mottling, darker toward the joints, a few pits, faint rain streaks - its detail is the many crisp joints and the block-to-block tone (Laplacian variance 530-670)

export function createSurfaces(lit) {
  // generic: kind = pattern source, o = options (see the factories below for the per-kind defaults)
  function make(pattern, o) {
    const lin = (h) => new THREE.Color(o.albedo ? h : lit.albedoFor(h, { normal: o.normal ?? sunWall() }).hex);       // THREE.Color: linear working space
    const cols = [o.lit].flat().map(lin), P = { ...o, endColor: o.endLit && new THREE.Color(o.albedo ? o.endLit : lit.albedoFor(o.endLit, { normal: [0, 1, 0] }).hex), jointColor: o.jointColor && lin(o.jointColor), pebbleLit: o.pebbleLit && lin(o.pebbleLit), pebbleGap: o.pebbleGap && lin(o.pebbleGap) };
    const rot = (o.rot ?? 0) * Math.PI / 180, ax = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[o.grainAxis], world = o.space === 'world';
    const frag = COMMON + palette(cols, o.weights) + pattern(P), pbr = o.roughness != null || o.metalness != null;
    const m = pbr ? new THREE.MeshStandardMaterial({ color: '#fff', roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, ...o.three }) : new THREE.MeshLambertMaterial({ color: '#fff', ...o.three });
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'varying vec3 sP; varying vec3 sN; varying mat3 sM; varying float sOff;\n' + s.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        { mat4 sMM = modelMatrix; sOff = 0.0;
          #ifdef USE_INSTANCING
            sMM = modelMatrix * instanceMatrix; sOff = fract(dot(instanceMatrix[3].xyz, vec3(0.731, 0.377, 0.913)));
          #endif
          mat3 sR = mat3(sMM); vec3 sSc = vec3(length(sR[0]), length(sR[1]), length(sR[2]));
          ${world ? 'sP = (sMM * vec4(position, 1.0)).xyz; sN = normalize(sR * (normal / (sSc * sSc))); sM = mat3(viewMatrix);'
                  : 'sP = position * sSc; sN = normal; sM = mat3(viewMatrix) * mat3(sR[0] / sSc.x, sR[1] / sSc.y, sR[2] / sSc.z);'} }`);
      s.fragmentShader = frag + "\n" + s.fragmentShader.replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        vec3 sn = normalize(sN), sa = abs(sn), sT, sB; vec2 suv;
        if (sa.y > 0.7) { suv = sP.xz; sT = vec3(1, 0, 0); sB = vec3(0, 0, 1); } else if (sa.x > sa.z) { suv = sP.zy; sT = vec3(0, 0, 1); sB = vec3(0, 1, 0); } else { suv = sP.xy; sT = vec3(1, 0, 0); sB = vec3(0, 1, 0); }
        ${o.wrap ? `if (sa.y <= 0.7) { suv = vec2(atan(sP.x, sP.z) * ${f(o.wrap)}, sP.y); sT = normalize(vec3(sP.z, 0.0, -sP.x)); sB = vec3(0, 1, 0); }   // round member about its y axis: the pattern wraps it (one seam on the -z side)`: ''}
        ${ax ? `vec3 sAx = vec3(${ax}); if (abs(dot(sn, sAx)) > 0.7) sEnd = 1.0; else if (abs(dot(sB, sAx)) > 0.5) { suv = suv.yx; vec3 st = sT; sT = sB; sB = st; }` : ''}
        ${rot ? `{ float c = ${f(Math.cos(rot))}, s = ${f(Math.sin(rot))}; suv = vec2(c * suv.x - s * suv.y, s * suv.x + c * suv.y); vec3 st = c * sT - s * sB; sB = s * sT + c * sB; sT = st; }` : ''}
        vec2 sFw = max(fwidth(suv), 1e-5), se = max(sFw, vec2(${f(o.eps ?? 0.0015)})); vec3 sCol, sTmp;
        float sh0 = sPat(suv, sFw, sCol), shx = sPat(suv + vec2(se.x, 0.0), sFw, sTmp), shy = sPat(suv + vec2(0.0, se.y), sFw, sTmp);
        vec3 sNo = normalize(sn - ${f(o.relief ?? 1)} * (sT * (shx - sh0) / se.x + sB * (shy - sh0) / se.y));
        ${o.edge ? `{ float ek = ${f(o.edge)} * smoothstep(0.04, 0.3, 1.0 - max(sa.x, max(sa.y, sa.z))); sCol *= 1.0 + ek * (0.35 + 1.3 * sVn(suv * 55.0 + 3.0)) - 1.6 * ek * step(0.78, sVn(suv * 26.0 + 9.0)); }   // chamfer strips of S.beam / RoundedBoxGeometry: an unevenly worn light edge with a few dark nicks`: ''}
        ${o.foot && world ? `if (sa.y < 0.7) sCol *= mix(${g22(o.footTone ?? 0.62)}, 1.0, smoothstep(0.0, 1.0, sqrt(clamp((sP.y - ${f(o.footY ?? 0)}) / ${f(o.foot)}, 0.0, 1.0))));   // contact darkening where the wall meets the ground`: ''}
        diffuseColor.rgb *= sCol;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(sM * sNo);');
    };
    lit.patch(m, { ao: o.ao ?? 1 });
    const key = 'surf|' + frag.length + '|' + JSON.stringify(o); m.customProgramCacheKey = () => key;   // lit.patch keys on the hook's source text only: ours differs by closure
    return m;
  }
  // wall kinds: `lit` is the colour on a wall that FACES the sun (whatever way the wall itself looks, so a wall built in its own shade is not solved into a white albedo)
  const sunWall = () => { const [x, , z] = lit.sunDir, h = Math.hypot(x, z) || 1; return [x / h, 0, z / h]; };
  const kind = (pattern, base, wall) => (preset) => (o = {}) => make(pattern, { seed: 1, space: 'world', normal: wall ? null : [0, 1, 0], ...base, ...preset, ...o });
  const blocks = kind(BLOCKS, BLOCK_DEFAULTS, true), blocksG = kind(BLOCKS, BLOCK_DEFAULTS, false), noise = kind(NOISE, NOISE_DEFAULTS, false), noiseW = kind(NOISE, NOISE_DEFAULTS, true), cells = kind(CELLS, CELL_DEFAULTS, false);

  // stones({ size: [w, d] m, density: per m2, radius: [min, max] m, shape: 'pebble' (lumpy, smooth-shaded) | 'slab' (flat, angular, flat-shaded facets),
  //   lit: hexes, weights, vary, seed, area: [x0, z0, x1, z1] world rect (instead of size), mask: (x, z) => keep? (boolean or probability 0..1) | [kit shapes], skirt: hex the albedo is multiplied by towards the buried rim (null = off), flat: height / radius, sink: 0..0.5 buried part, tilt: rad, lift: random extra height (heaping), ao }) -> InstancedMesh (centre = origin, y = 0 ground)
  // real instanced stones that cast + receive shadows: the dark gaps between them are real shadow + AO over whatever lies below
  function stones({ size = [4, 4], density = 60, radius = [0.03, 0.07], shape = 'pebble', lit: hexes = ['#9c655a', '#69474a', '#a68685', '#bda5a9'], weights, vary = 0.08, seed = 1, mask,
    flat = shape === 'slab' ? 0.16 : 0.62, sink = shape === 'slab' ? 0.1 : 0.3, tilt = shape === 'slab' ? 0.28 : 0.5, lift = 0, ao = 1, albedo = false, detail = 2, skirt = '#8a5a78', area = null, inset = 0.05 } = {}) {
    // area: [x0, z0, x1, z1] in WORLD metres instead of `size` (the mesh is then placed for you and `mask` gets world x, z); mask may be a list of kit shapes (grass.js sdf: circle / box / path): stones inside any of them
    if (area) size = [area[2] - area[0], area[3] - area[1]];
    const ox = area ? (area[0] + area[2]) / 2 : 0, oz = area ? (area[1] + area[3]) / 2 : 0, shapes = Array.isArray(mask) ? mask : null; if (shapes) mask = (x, z) => shapes.some((sh) => sdf(sh, x, z) < -inset);
    const r = rng(seed), r2 = rng(seed + 7919), v = new THREE.Vector3(); let g;
    if (shape === 'slab') {                                                       // irregular hexagonal slab, chamfered: flat top + 6 side facets
      g = new THREE.CylinderGeometry(0.74, 1, 2, 6, 1); const p = g.attributes.position, k = [0.85, 1.15, 0.8, 1.2, 0.95, 1.05];
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.round((Math.atan2(v.z, v.x) / Math.PI * 3 + 6)) % 6, m = Math.hypot(v.x, v.z) > 0.1 ? k[a] : 1; p.setXYZ(i, v.x * m, v.y, v.z * m); }
    } else {
      g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal')); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.22 * Math.sin(v.x * 3.1 + 1.3) * Math.sin(v.y * 2.7 + 0.4) + 0.16 * Math.sin(v.z * 4.3 + v.x * 2.1); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
      g.computeVertexNormals();
    }
    if (skirt) { const p = g.attributes.position, sk = new THREE.Color(skirt), c = new Float32Array(p.count * 3), y0 = -(1 - 2 * sink);      // albedo falls to a plum tone towards the buried rim: the gaps between stones read plum, not grey
      for (let i = 0; i < p.count; i++) { const t = THREE.MathUtils.smoothstep(p.getY(i), y0 - 0.05, y0 + 0.75); c.set([sk.r + (1 - sk.r) * t, sk.g + (1 - sk.g) * t, sk.b + (1 - sk.b) * t], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    const cols = [hexes].flat().map((h) => new THREE.Color(albedo ? h : lit.albedoFor(h).hex)), w = cols.map((_, i) => weights?.[i] ?? 1), sum = w.reduce((a, b) => a + b, 0);
    const n = Math.round(size[0] * size[1] * density), mesh = new THREE.InstancedMesh(g, lit.material({ color: '#fff', ao, flatShading: shape === 'slab', vertexColors: !!skirt }), n), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * size[0], z = (r() - 0.5) * size[1], s = radius[0] + (radius[1] - radius[0]) * r() ** 2, fy = flat * (0.8 + 0.4 * r()), rx = (r() - 0.5) * tilt, ry = r() * 6.283, rz = (r() - 0.5) * tilt, up = lift * r(), sx = 0.62 + 0.76 * r();
      let t = r() * sum, ci = 0; while (ci < w.length - 1 && t > w[ci]) t -= w[ci++]; const tone = (1 + vary * (r() * 2 - 1)) ** 2.2;
      const u = r2(), mk = mask ? +mask(x + ox, z + oz) : 1; if (!(mk > u)) continue;                 // mask: false / true, or a keep probability 0..1 (thin the stones out with distance)
      o.position.set(x, s * fy * (1 - 2 * sink) + up, z); o.rotation.set(rx, ry, rz); o.scale.set(s * sx, s * fy, s / sx); o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix); mesh.setColorAt(k++, c.copy(cols[ci]).multiplyScalar(tone));
    }
    mesh.count = k; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.position.set(ox, 0, oz);
    return mesh;
  }

  const S = {
    make, blocks: blocks({}), noise: noise({}), cells: cells({}), stones,
    // castle ashlar: alternating 0.24 / 0.40 m courses, 0.4-0.85 m blocks, each block chamfered ~3 cm: 6-10 px soft warm joints (V ratio 0.3-0.5), lit upper bevel, cloudy faces
    stone: blocks(STONE),
    // concrete block wall (interior default, P.room)
    // block-to-block tone, cloudy faces, darker joints and a grime band up from the floor (detail 0.10-0.20, mottle 0.08-0.11)
    // real CMU blocks 0.4 x 0.2 m, a porous face RELIEF the light rakes (rough 0.4 at 45 / m: concrete, not a printed texture), chamfer edges, block-to-block
    // tone 0.1, darker joints 0.6. Measured (look_r8 test room, fill light): detail 0.064 -> 0.107 at 3 m, 0.151 wide. Old look: course [0.3, 0.3], length 0.6, rough 0, edge 0, vary 0.07, joint tones 0.7 / 0.72, bevel 0.01
    blockwall: blocks({ lit: ['#36596c'], course: [0.2, 0.2], length: 0.4, jointH: 0.014, jointV: 0.014, jointToneH: 0.6, jointToneV: 0.62, depth: 0.001, bevel: 0.012, edge: 0.4, rough: 0.4, roughFreq: 45, pits: 0, vary: 0.1, speck: 0.03, mottle: 0.07, mottleFreq: 4, stain: 0.05, stainFreq: 0.7, cavity: 0.05, foot: 0.45, footTone: 0.8 }),
    // interior floor: large cast slabs with thin shallow joints
    // + slab-to-slab tone, soft mottling and long faint scuffs (a clean floor: mottle 0.004-0.09)
    slabs: blocksG({ lit: ['#b9c4cc'], course: [1.5, 1.5], length: 1.5, bond: 0, jointH: 0.012, jointV: 0.012, jointToneH: 0.72, jointToneV: 0.72, bevel: 0.004, depth: 0.001, vary: 0.04, speck: 0.02, stain: 0.07, stainFreq: 0.9, mottle: 0.05, mottleFreq: 3, streak: 0.05 }),
    // courtyard pavers: square 0.6 m flags laid diagonally, wide soft joints (tone 0.62), nearly flat interiors
    pavers: blocksG({ lit: ['#b09071', '#b6977a', '#a98a6b'], course: [0.5, 0.5], length: 0.5, bond: 0, rot: 45, jointH: 0.016, jointV: 0.016, jointToneH: 0.62, jointToneV: 0.62, bevel: 0.007, depth: 0.003, tilt: 0.012, mottle: 0.03, mottleFreq: 3, vary: 0.035, speck: 0.02, stain: 0.05, stainFreq: 0.6 }),
    // planks: boards along grainAxis ('x' | 'y' | 'z', object space), gap tone 0.54 (deck: 0.34), bevelled edges that catch the sun, low-contrast grain streaks, ring end grain
    planks: blocksG({ space: 'object', grainAxis: 'x', lit: ['#b9946a', '#c29d72', '#ad8960', '#b48c68'], course: [0.14, 0.14], length: 2.6, jitter: 0.5, bond: 0.37, rowShift: 3, jointH: 0.008, jointV: 0.004, jointToneH: 0.42, jointToneV: 0.55,
      bevel: 0.012, depth: 0.005, tilt: 0.02, vary: 0.085, grain: 0.06, grainFreq: [0.8, 110], grainFine: 1.1, nick: 0.16, speck: 0.015, stain: 0.05, stainFreq: 1.6, wear: 0.3, wearWidth: 0.012, figure: 0.17, knots: 0.55, knotTone: 0.38, knotSize: 0.016, mottle: 0.05, mottleFreq: 9, cracks: 0.25, crackLen: 0.05, crackWidth: 0.0012 }),
    // one solid timber (beam, post, box side): no joints; fine straight grain + a few dark checks + end grain; worn light edges come from the mesh's own chamfers (S.beam)
    timber: blocksG({ space: 'object', grainAxis: 'x', lit: ['#b3916d'], course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, vary: 0, grain: 0.06, grainFreq: [0.8, 110], grainFine: 1.1, nick: 0.16, speck: 0.015, stain: 0.06, stainFreq: 2.5, rings: 0.09, figure: 0.17, knots: 0.45, knotPitch: 0.6, knotTone: 0.38, knotSize: 0.016, mottle: 0.05, mottleFreq: 9, cracks: 0.3, crackLen: 0.05, crackWidth: 0.0012 }),
    // beam(w, h, d, { chamfer = 0.007 m, planks = false (true: S.planks instead of S.timber), ...surface opts }) -> Mesh: chamfered box, grain along its longest side, worn light edges, casts + receives
    beam(w, h, d, { chamfer = 0.007, planks = false, ...o } = {}) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(chamfer, 0.3 * Math.min(w, h, d))), (planks ? S.planks : S.timber)({ grainAxis: w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z', edge: 0.3, ...o }));
      m.castShadow = m.receiveShadow = true; return m;
    },
    // log(r, h, { bark = 0.5, lit = bark colour, endLit = end-grain colour, cracks = 0.7, roots = 0.5, taper = 0.06, chamfer = 0.012, segments = 40, seed, ...timber opts }) -> Mesh: a ROUND timber standing on y = 0 (stump, post, pile).
    //   bark > 0 (default): a real stump - the trunk is fluted (geometry: ridges every ~5 cm that wander up it, root toes flaring at the foot, `roots` 0..1), the side is furrowed bark with relief,
    //   the end is pale cracked end grain inside a bark ring. bark: 0 = a peeled, turned post: smooth, straight grain wrapped round it, ring end grain.
    //   The one wrap seam is on its -z side: turn the mesh (rotation.y) so that side faces away from the camera.
    log(r = 0.28, h = 0.5, { taper = 0.06, chamfer = 0.012, segments = 40, bark = 0.5, roots = 0.5, cracks = 0.7, seed = 1, lit: hexes = ['#8f7054'], endLit = '#d6bd92', ...o } = {}) {
      const c = Math.min(chamfer, 0.3 * r), r0 = r * (1 + taper), V = (x, y) => new THREE.Vector2(x, y);
      if (!(bark > 0)) { const m = new THREE.Mesh(new THREE.LatheGeometry([[r0, 0], [r, h - c], [r - 0.3 * c, h - 0.3 * c], [r - c, h], [0, h]].map(([x, y]) => V(x, y)), segments), S.timber({ grainAxis: 'y', wrap: r, grain: 0.1, nick: 0.22, rings: 0.12, knots: 0, lit: hexes, ...o })); m.castShadow = m.receiveShadow = true; return m; }
      const rows = [0, 0.05, 0.12, 0.22, 0.36, 0.52, 0.68, 0.82, 0.93].map((u) => V(r0 + (r - r0) * u, (h - c) * u)), rn = rng(seed * 97 + 5), ph = [rn() * 6.28, rn() * 6.28, rn() * 6.28, rn() * 6.28], nf = Math.max(9, Math.round(r * 2 * Math.PI / 0.055));
      const g = new THREE.LatheGeometry([...rows, V(r, h - c), V(r - 0.3 * c, h - 0.3 * c), V(r - c, h), V(0, h)], Math.max(segments, 4 * nf)).rotateY(Math.PI), p = g.attributes.position;   // geometry seam to -z, where the wrap seam is
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z); if (rr < 1e-4) continue; const a = Math.atan2(x, z), u = y / h, top = Math.min(1, Math.max(0, (h - y) / (3 * c)));   // the ridges fade into the top rim
        const ridge = 0.6 * Math.sin(nf * a + ph[0] + 0.9 * Math.sin(u * 5 + ph[1])) + 0.4 * Math.sin(Math.round(nf * 0.37) * a + ph[2] + 1.3 * u), toes = Math.max(0, Math.sin(Math.round(nf / 6) * a + ph[3])) ** 2;
        const k = 1 + bark * (0.09 * ridge * (0.35 + 0.65 * top) + roots * (0.2 + 0.5 * toes) * (1 - u) ** 4 * top) * (rr / r > 0.9 ? 1 : 0); p.setXYZ(i, x * k, y, z * k); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, S.timber({ grainAxis: 'y', wrap: r, lit: hexes, endLit, endTone: 1, grain: 0.05, figure: 0, knots: 0, nick: 0, rings: 0.085, ringPitch: 0.009, ringWarp: 0.09, cracks, crackLen: 0.92 * r, crackWidth: 0.012 * r, rim: [r, 0.035 * r + 0.008],
        bark: 0.009 * bark, barkTone: 0.34, mottle: 0.08, mottleFreq: 6, stain: 0.08, seed, ...o })); m.castShadow = m.receiveShadow = true; return m;
    },
    // quoins({ height, course, long, short, proud, gap, chamfer, seed, vary, ...stone opts }) -> Mesh of real chamfered corner blocks (stepped silhouette) for a convex vertical wall corner.
    //   Corner edge = local y axis from y = 0; the wall faces are the planes z = 0 (x < 0) and x = 0 (z < 0); rotate .rotation.y by 90 deg steps for the other corners.
    quoins({ height = 4, course = STONE.course, long = 0.62, short = 0.34, proud = 0.018, gap = 0.014, chamfer = 0.016, seed = 1, vary = 0.07, ...o } = {}) {
      const r = rng(seed), gs = [];
      for (let y = 0, i = 0; y < height - 0.05; i++) { const hh = Math.min(course[i % 2], height - y), [lx, lz] = i % 2 ? [short, long] : [long, short], jx = 0.1 * (r() - 0.5), pr = proud * (0.7 + 0.6 * r()), tone = (1 + vary * (r() * 2 - 1)) ** 2.2;
        const g = new RoundedBoxGeometry(lx + jx + pr, hh - gap, lz + pr, 2, chamfer).translate(pr - (lx + jx + pr) / 2, y + hh / 2, pr - (lz + pr) / 2);
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tone), 3)); gs.push(g); y += hh; }
      const m = new THREE.Mesh(mergeGeometries(gs), blocks({ ...STONE, space: 'object', course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, cavity: 0, foot: 0, edge: 0.1, three: { vertexColors: true } })(o));
      m.castShadow = m.receiveShadow = true; return m;
    },
    // ---- REAL masonry: every block is its own chamfered solid (one merged mesh, one draw call) -> lit top chamfers, dark recessed joints from real shadow + AO, per-block tone / tilt / proud offset ----
    // masonry({ rect: [x0, y0, x1, y1] (local XY, the face looks along +z, blocks stand on z = 0), course: [h, h], length: [min, max], gap, depth, proud (random extra depth),
    //   chamfer, vary, tilt, mortar (linear tone of the joint bed), holes: (x, y) => inside an opening?, seed, lit: hexes, weights, ...stone opts }) -> Mesh
    //   Put it on (or 1 cm in front of) any wall face; it carries its own dark joint bed, so the wall behind does not show. Blocks crossing an opening are trimmed to it
    //   (3 cm steps along the course) - cover an arch edge with S.archRing. Corners: let two faces overlap by `depth` (S.masonryBox does), courses line up.
    masonry({ rect = [0, 0, 4, 3], course = [0.22, 0.32], length = [0.32, 0.74], gap = 0.02, depth = 0.05, proud = 0.016, chamfer = 0.009, vary = 0.055, tilt = 0.025, mortar = 0.18, holes = null, seed = 1, chips = 0.3,
      lit: hexes = STONE.lit, weights = STONE.weights, ...o } = {}) {
      const r = rng(seed * 131 + 7), r2 = rng(seed * 977 + 3), pos = [], nor = [], colr = [], [X0, Y0, X1, Y1] = rect, k = Math.SQRT1_2;
      const pal = [hexes].flat().map((h) => new THREE.Color(o.albedo ? h : lit.albedoFor(h, { normal: sunWall() }).hex)), w = pal.map((_, i) => weights?.[i] ?? 1), sum = w.reduce((a, b) => a + b, 0);
      const quad = (a, b, c, d, n, cl) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nor.push(...n); colr.push(...cl); } };
      const block = (x0, y0, x1, y1) => {
        const ch = Math.min(chamfer, 0.25 * Math.min(x1 - x0, y1 - y0)), z1 = depth + proud * r(), zc = z1 - ch, tn = (1 + vary * (r() * 2 - 1)) ** 2.2; let t = r() * sum, ci = 0; while (ci < w.length - 1 && t > w[ci]) t -= w[ci++];
        const cl = [pal[ci].r / pal[0].r * tn, pal[ci].g / pal[0].g * tn, pal[ci].b / pal[0].b * tn], nf = new THREE.Vector3((r() - 0.5) * 2 * tilt, (r() - 0.5) * 2 * tilt, 1).normalize().toArray();
        // chips: on that share of the blocks one front corner is knocked off (a facet across the two chamfers, 2-6 chamfers wide), at any of the four corners; every edge's chamfer differs a little (r2: the layout of a seed stays as it was)
        const sc = r2() < chips ? Math.min(ch * (2 + 4 * r2()), 0.3 * Math.min(x1 - x0, y1 - y0)) : 0, fx = r2() < 0.5, fy = r2() < 0.5, T = ([x, y, z]) => [fx ? x0 + x1 - x : x, fy ? y0 + y1 - y : y, z], TN = ([x, y, z]) => [fx ? -x : x, fy ? -y : y, z];
        const Q = (a, b, c, d, n) => (fx !== fy ? quad(T(d), T(c), T(b), T(a), TN(n), cl) : quad(T(a), T(b), T(c), T(d), TN(n), cl)), cb = ch * (0.7 + 0.9 * r2()), ct = ch * (0.7 + 0.9 * r2());
        const a = [x0 + ch, y0 + cb, z1], b = [x1 - ch, y0 + cb, z1], c = [x1 - ch, y1 - ct, z1], d = [x0 + ch, y1 - ct, z1], A = [x0, y0, zc], B = [x1, y0, zc], C = [x1, y1, zc - 0.5 * sc], D = [x0, y1, zc];
        const c1 = [x1 - ch, y1 - ct - sc, z1], c2 = [x1 - ch - sc, y1 - ct, z1];
        if (sc) { Q(a, b, c1, c2, nf); Q(a, c2, d, d, nf); Q(c1, C, c2, c2, new THREE.Vector3(1, 1, 1.3).normalize().toArray()); } else Q(a, b, c, d, nf);
        Q(A, B, b, a, [0, -k, k]); Q(d, c2, C, D, [0, k, k]); Q(A, a, d, D, [-k, 0, k]); Q(b, B, C, c1, [k, 0, k]);
        Q([x0, y0, 0], [x1, y0, 0], B, A, [0, -1, 0]); Q(D, C, [x1, y1, 0], [x0, y1, 0], [0, 1, 0]); Q([x0, y0, 0], A, D, [x0, y1, 0], [-1, 0, 0]); Q(B, [x1, y0, 0], [x1, y1, 0], C, [1, 0, 0]);
        const g = gap / 2 + 1e-3, m = [mortar, mortar, mortar]; quad([x0 - g, y0 - g, 0.004], [x1 + g, y0 - g, 0.004], [x1 + g, y1 + g, 0.004], [x0 - g, y1 + g, 0.004], [0, 0, 1], m);
      };
      const cut = (x0, y0, x1, y1) => {                                             // a block crossing an opening is trimmed to the clear runs of its length (one clean cut stone each side of an arch or window)
        if (!holes) return block(x0, y0, x1, y1);
        const n = Math.max(2, Math.ceil((x1 - x0) / 0.03)), clear = (i) => { const x = x0 + (x1 - x0) * i / n; for (const v of [0, 0.25, 0.5, 0.75, 1]) if (holes(x, y0 + (y1 - y0) * v)) return false; return true; };
        for (let i = 0, a = -1; i <= n + 1; i++) { const c = i <= n && clear(i); if (c && a < 0) a = i; if (!c && a >= 0) { const xa = x0 + (x1 - x0) * a / n, xb = x0 + (x1 - x0) * (i - 1) / n; if (xb - xa > 0.1) block(xa, y0, xb, y1); a = -1; } }
      };
      for (let y = Y0, i = 0; y < Y1 - 0.03; i++) { let hh = course[i % 2]; if (Y1 - y - hh < 0.1) hh = Y1 - y;
        for (let x = X0 - length[1] * r(); x < X1;) { let x1 = x + length[0] + (length[1] - length[0]) * r(); if (X1 - x1 < 0.5 * length[0]) x1 = X1;
          const a = Math.max(x, X0), b = Math.min(x1, X1); if (b - a > 0.08) cut(a + gap / 2, y + gap / 2, b - gap / 2, y + hh - gap / 2); x = x1; }
        y += hh; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
      const m = new THREE.Mesh(g, blocks({ ...STONE, lit: [[hexes].flat()[0]], weights: null, course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, tilt: 0, cavity: 0, three: { vertexColors: true } })(o));
      m.castShadow = m.receiveShadow = true; return m;
    },
    // masonryBox({ size: [w, h, d], ...masonry opts }) -> Group: a tower / pier / plinth clad on its four sides (centre of the base = origin) + a plain core that closes the top
    masonryBox({ size = [3, 4, 3], seed = 1, ...o } = {}) {
      const [w, h, d] = size, dep = o.depth ?? 0.05, g = new THREE.Group();
      [[w, d, 0], [d, w, 1], [w, d, 2], [d, w, 3]].forEach(([a, b, i]) => { const f = S.masonry({ rect: [-a / 2 - dep, 0, a / 2 + dep, h], seed: seed + i * 17, ...o }); f.rotation.y = i * Math.PI / 2; f.position.set(i === 1 ? b / 2 : i === 3 ? -b / 2 : 0, 0, i === 0 ? b / 2 : i === 2 ? -b / 2 : 0); g.add(f); });
      const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.002, h - 0.012, d - 0.002).translate(0, (h - 0.012) / 2, 0), S.stone({ seed })); /* inside the cladding: the joints show the dark mortar bed, the core only closes the top */ core.castShadow = core.receiveShadow = true; g.add(core); return g;
    },
    // block(w, h, d, { chamfer = 0.02, tone, ...stone opts }) -> Mesh: ONE chamfered stone (merlon, step, sill, plinth), centre = origin
    block(w, h, d, { chamfer = 0.02, ...o } = {}) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(chamfer, 0.3 * Math.min(w, h, d))), blocks({ ...STONE, course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, tilt: 0, cavity: 0, foot: 0, edge: 0.12 })(o));
      m.castShadow = m.receiveShadow = true; return m;
    },
    // merlon(w, h, d, { cap = 0.09, overhang = 0.03, slope = 0.045, chamfer, material, ...stone opts }) -> Mesh, centre = origin (a drop-in for S.block on a wall top): a body stone under a projecting cap stone
    //   whose top is weathered to a low pyramid (the sun shades its four slopes differently). material: share one stone material between many merlons (S.battlement does).
    merlon(w = 0.62, h = 0.42, d = 0.7, { cap = 0.09, overhang = 0.03, slope = 0.045, chamfer = 0.018, material = null, ...o } = {}) {
      const hb = h - cap, body = new RoundedBoxGeometry(w, hb, d, 2, Math.min(chamfer, 0.3 * Math.min(w, hb, d))).translate(0, -cap / 2, 0), top = new RoundedBoxGeometry(w + 2 * overhang, cap, d + 2 * overhang, 2, Math.min(chamfer, 0.3 * cap)).translate(0, hb / 2, 0), p = top.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > hb / 2 + 0.2 * cap) p.setY(i, p.getY(i) + slope * (1 - Math.max(Math.abs(p.getX(i)) / (w / 2 + overhang), Math.abs(p.getZ(i)) / (d / 2 + overhang))));
      top.computeVertexNormals();
      const m = new THREE.Mesh(mergeGeometries([body, top]), material ?? blocks({ ...STONE, course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, tilt: 0, cavity: 0, foot: 0, edge: 0.12 })(o)); m.castShadow = m.receiveShadow = true; return m;
    },
    // battlement({ length, merlon: [w, h, d], gap = 0.7 (the least crenel width), course = 0.12 (height of the projecting string course under the merlons, 0 = none), seed, ...merlon opts }) -> Group along x: centre of its base = origin; put it on a wall top
    battlement({ length = 8, merlon: [w, h, d] = [0.62, 0.42, 0.7], gap = 0.7, course = 0.12, seed = 1, ...o } = {}) {
      const g = new THREE.Group(), n = Math.max(2, Math.floor((length + gap) / (w + gap))), r = rng(seed * 61 + 9), material = blocks({ ...STONE, course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, tilt: 0, cavity: 0, foot: 0, edge: 0.12 })({ seed });
      if (course) { const c = S.block(length + 0.07, course, d + 0.07, { seed, chamfer: 0.014 }); c.position.y = course / 2; g.add(c); }
      for (let i = 0; i < n; i++) { const hh = h * (0.97 + 0.06 * r()), m = S.merlon(w, hh, d, { material, ...o }); m.position.set(-length / 2 + w / 2 + i * (length - w) / (n - 1), course + hh / 2, 0); g.add(m); }
      return g;
    },
    // archway({ size: [w, h, d], r, spring, x = 0 (centre of the opening along the wall), recess = null (a passage right through) | metres (a blind recess that deep, e.g. 0.35: a niche, a walled-up door),
    //   ring: {..S.archRing opts}, seed, ...S.masonry opts }) -> Group: a wall piece with a REAL arched opening. Both faces are masonry trimmed to the arch, the opening is cut through the core,
    //   voussoirs and jamb stones line it (their undersides are the soffit). Centre of the base = origin, the faces look along +z / -z; butt S.masonryBox walls of the same h and d against its ends.
    archway({ size = [5, 3.6, 0.9], r = 0.9, spring = 1.5, x = 0, recess = null, ring = {}, seed = 1, ...o } = {}) {
      const [w, h, d] = size, dep = o.depth ?? 0.05, g = new THREE.Group(), rw = ring.width ?? 0.3, R = r + 0.5 * rw, hole = (sx) => (px, py) => Math.abs(px - sx * x) < R && py < spring + Math.sqrt(R * R - (px - sx * x) ** 2);
      [[w, d, 0, hole(1)], [d, w, 1, null], [w, d, 2, recess == null ? hole(-1) : null], [d, w, 3, null]].forEach(([a, b, i, holes]) => { const f = S.masonry({ rect: [-a / 2 - dep, 0, a / 2 + dep, h], seed: seed + i * 17, holes, ...o }); f.rotation.y = i * Math.PI / 2; f.position.set(i === 1 ? b / 2 : i === 3 ? -b / 2 : 0, 0, i === 0 ? b / 2 : i === 2 ? -b / 2 : 0); g.add(f); });
      const sh = new THREE.Shape([[-w / 2 + 0.001, 0], [w / 2 - 0.001, 0], [w / 2 - 0.001, h - 0.012], [-w / 2 + 0.001, h - 0.012]].map((q) => new THREE.Vector2(...q))), hp = new THREE.Path(), rc = r + 0.02, zb = recess == null ? -d / 2 : d / 2 - recess;
      hp.moveTo(x - rc, 0); hp.lineTo(x - rc, spring); hp.absarc(x, spring, rc, Math.PI, 0, true); hp.lineTo(x + rc, 0); hp.closePath(); sh.holes.push(hp);
      const mat = S.stone({ seed, foot: 0 }), core = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d - 0.002, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -d / 2 + 0.001), mat); core.castShadow = core.receiveShadow = true; g.add(core);
      if (recess != null) { const bk = new THREE.Mesh(new THREE.PlaneGeometry(2 * rc + 0.1, spring + rc + 0.05).translate(x, (spring + rc + 0.05) / 2, zb), mat); bk.castShadow = bk.receiveShadow = true; g.add(bk); }
      const ar = S.archRing({ r, spring, width: rw, depth: d / 2 + dep + 0.035 - zb + (recess == null ? dep + 0.035 : 0), seed, ...ring }); ar.position.set(x, 0, zb - (recess == null ? dep + 0.035 : 0)); g.add(ar);
      return g;
    },
    // archRing({ r, spring, width = 0.32, depth = 1.2, count = 13, jamb = 0.3, gap, seed, ...stone opts }) -> Mesh of real wedge stones (voussoirs) round a semicircular opening + jamb blocks down to y = 0.
    //   Local frame: the opening is centred on x = 0, springs at y = `spring`, the ring runs from z = 0 (back) to z = depth (front).
    archRing({ r = 1.25, spring = 1.9, width = 0.32, depth = 1.2, count = 13, jamb = 0.3, gap = 0.016, vary = 0.07, seed = 1, lit: hexes = ['#bcb5a4', '#b3ac9b', '#c4bdac'], ...o } = {}) {
      const rn = rng(seed * 53 + 3), gs = [], pal = [hexes].flat().map((h) => new THREE.Color(o.albedo ? h : lit.albedoFor(h, { normal: sunWall() }).hex));
      const stone = (pts) => {                                                     // prism over a quad (CCW seen from +z), z = 0..depth, flat-shaded, own tone
        const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: depth - 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, 0.012);
        const c = pal[Math.floor(rn() * pal.length)], tn = (1 + vary * (rn() * 2 - 1)) ** 2.2; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3] / [pal[0].r, pal[0].g, pal[0].b][i % 3] * tn), 3)); gs.push(g); };
      const ga = gap / 2 / r, R1 = r + width;
      for (let i = 0; i < count; i++) { const a0 = Math.PI * i / count + ga, a1 = Math.PI * (i + 1) / count - ga, P = (rr, a) => [rr * Math.cos(a), spring + rr * Math.sin(a)]; stone([P(r, a1), P(r, a0), P(R1, a0), P(R1, a1)]); }
      for (const sx of [-1, 1]) for (let y = 0; y < spring - 0.05;) { const hh = Math.min(jamb * (0.85 + 0.4 * rn()), spring - y) , y1 = spring - y - hh < 0.12 ? spring : y + hh; const a = [sx * r, y + gap / 2], b = [sx * R1, y + gap / 2], c = [sx * R1, y1 - gap / 2], d = [sx * r, y1 - gap / 2]; stone(sx > 0 ? [a, b, c, d] : [b, a, d, c]); y = y1; }
      const m = new THREE.Mesh(mergeGeometries(gs.map((g) => g.index ? g.toNonIndexed() : g)), blocks({ ...STONE, lit: [[hexes].flat()[0]], weights: null, space: 'object', course: [50, 50], length: 500, jointH: 0, jointV: 0, depth: 0, tilt: 0, cavity: 0, foot: 0, three: { vertexColors: true } })(o));
      m.castShadow = m.receiveShadow = true; return m;
    },
    // roof tiles: overlapping rows (lap = step height), half-bond
    roof: blocksG({ lit: ['#c8553c', '#bd4d36', '#d06045'], course: [0.22, 0.22], length: 0.2, bond: 0.5, jointH: 0.012, jointV: 0.01, jointToneH: 0.35, jointToneV: 0.55, bevel: 0.012, depth: 0.004, lap: 0.035, vary: 0.07, speck: 0.03 }),
    plaster: noiseW({ lit: ['#e6dcc6', '#d9cdb2'], freq: 1.6, amp: 0.012, freq2: 18, amp2: 0.0016, patchFreq: 0.45, patchEdge: 0.3, vary: 0.03, speck: 0.025 }),
    dirt: noise({ lit: ['#f3db96', '#e2c582'], freq: 2.4, amp: 0.025, freq2: 26, amp2: 0.004, patchFreq: 0.6, vary: 0.05, speck: 0.05, speckFreq: 180 }),
    // dirt path with flat embedded pebbles (bed #a48656, pebbles #b29564, V rms 0.04): the filtered, shimmer-free ground for paths; add a few S.pathStones near the camera
    path: noise({ lit: ['#a48656', '#9c7f52'], freq: 2.4, amp: 0.012, freq2: 26, amp2: 0.003, patchFreq: 0.6, patchEdge: 0.3, vary: 0.06, speck: 0.045, speckFreq: 180, grit: 0.06, pebbles: 0.6, pebbleLit: '#bda06e' }),
    pathStones: (o) => stones({ density: 14, radius: [0.02, 0.045], flat: 0.36, sink: 0.4, lit: ['#b59868', '#a88a5c', '#c2a878', '#a8906c'], vary: 0.05, skirt: '#b89684', ...o }),
    sand: noise({ lit: ['#f1d9a0', '#ead097'], freq: 1.1, amp: 0.04, freq2: 9, amp2: 0.006, patchEdge: 0.3, vary: 0.03, speck: 0.03, speckFreq: 320 }),
    snow: noise({ lit: ['#f4f7fb', '#e6eef8'], freq: 0.9, amp: 0.07, freq2: 6, amp2: 0.01, patchEdge: 0.35, vary: 0.015, speck: 0.012, speckFreq: 400 }),
    ice: cells({ lit: ['#a9d6ee', '#9ccbe6', '#b7e0f3'], size: 0.9, joint: 0.012, jointColor: '#e6f6fc', depth: 0.001, bevel: 0.004, tilt: 0.02, vary: 0.03, speck: 0.01, roughness: 0.25, metalness: 0 }),
    // rock cliff: warped beds 0.2-0.6 m with ledges that catch light and shade, vertical streaks
    cliff: noiseW({ lit: ['#b4433b', '#c2564a', '#9d3534', '#cf6c58'], strata: 0.7, warp: 2.4, ledge: 0.06, streak: 0.22, streakFreq: 5, crackTone: 0.75, freq: 1.7, amp: 0.14, freq2: 11, amp2: 0.014, vary: 0.08, speck: 0.04 }),
    cobble: cells({ lit: ['#8d8a84', '#9a968d', '#7d7a76'], size: 0.16, joint: 0.016, jointTone: 0.3, bevel: 0.03, depth: 0.02, tilt: 0.12, vary: 0.08 }),
    // gravel bed: tightly packed small stones (2-5 cm cells, dark gaps, tilted facets) in mixed greys and tans - reads as gravel on its own at any distance; S.track adds real stones on top near the camera
    gravelBed: cells({ lit: ['#a39270', '#8c7d61', '#b5a582', '#7f766b', '#978870', '#bdb092'], weights: [26, 20, 16, 14, 16, 8], size: 0.03, joint: 0.007, jointColor: '#5a4a3a', bevel: 0.009, depth: 0.006, tilt: 0.7, height: 0.005, vary: 0.12, speck: 0.05, speckFreq: 420, warp: 0.6, jitter: 1 }),
    // packed earth of a cart track: brown, cloudy, fine grit, a few embedded pebbles (#a48656 / #8d6f48)
    earth: noise({ lit: ['#a48656', '#8d6f48'], freq: 1.6, amp: 0.02, freq2: 22, amp2: 0.004, patchFreq: 0.9, patchEdge: 0.35, vary: 0.08, speck: 0.06, speckFreq: 200, grit: 0.07, pebbles: 0.4, pebbleSize: 0.06, pebbleLit: '#c0a473', pebbleGap: '#7a5f3e' }),
    // track({ path: [[x, z], ...], width, kind: 'gravel' | 'dirt' | 'cobble' | 'pavers' | 'sand' | a material (e.g. shiny.wet()), edge = 0.5, y = 0.012, stones = true, seed }) -> Group, with
    //   .shape = { path, width, edge } in THE kit shape format: give the same object to grass({ clear: [track.shape] }) - the path is written once.
    //   The ribbon follows the polyline (round joints and ends); 'gravel' and 'dirt' get real instanced stones on top (cast + receive shadows), thinned out beyond `near` m of `focus`.
    track({ path, width = 2, kind = 'gravel', edge = 0.5, y = 0.012, stones: withStones = true, seed = 1, focus = null, near = 6, ...o } = {}) {
      const gs = [], shape = { path, width, edge }, g = new THREE.Group(), hw = width / 2 + 0.25 * edge;                      // a little wider than the clear shape: the ragged grass border hides the edge
      for (let i = 0; i < path.length; i++) { const [ax, az] = path[i]; gs.push(new THREE.CircleGeometry(hw, 20).rotateX(-Math.PI / 2).translate(ax, 0, az));
        if (i + 1 < path.length) { const [bx, bz] = path[i + 1], L = Math.hypot(bx - ax, bz - az); gs.push(new THREE.PlaneGeometry(L, 2 * hw).rotateX(-Math.PI / 2).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, 0, (az + bz) / 2)); } }
      const mat = typeof kind !== 'string' ? kind : ({ gravel: S.gravelBed, dirt: S.earth, cobble: S.cobble, pavers: S.pavers, sand: S.sand }[kind] ?? S.dirt)(o);
      const bed = new THREE.Mesh(mergeGeometries(gs), mat); bed.position.y = y; bed.receiveShadow = true; g.add(bed);
      const st = withStones === true ? kind : withStones;                           // stones: true = by kind, 'gravel' | 'dirt' = that style on any bed (e.g. a wet bed at night), false = none
      if (st === 'gravel' || st === 'dirt') { const xs = path.map((q) => q[0]), zs = path.map((q) => q[1]), area = [Math.min(...xs) - hw, Math.min(...zs) - hw, Math.max(...xs) + hw, Math.max(...zs) + hw];
        const fc = focus ?? [(area[0] + area[2]) / 2, (area[1] + area[3]) / 2], mask = (x, z) => (sdf(shape, x, z) < -0.04 ? Math.min(1, (near / Math.max(Math.hypot(x - fc[0], z - fc[1]), 1e-3)) ** 2) : 0);
        const add = (so) => { const m = S.stones({ area, mask, ...so }); m.position.y = y; m.castShadow = so.radius[1] > 0.04; g.add(m); };   // the fine gravel does not go into the shadow maps (its gaps are AO + the dark skirt): 2 passes saved
        if (st === 'gravel') { add({ density: 330, radius: [0.012, 0.03], detail: 1, lit: ['#c9b891', '#a8977a', '#ded0aa', '#8d8377', '#b9a78a'], skirt: '#6e5a4a', seed: seed + 3 }); add({ density: 9, radius: [0.035, 0.06], lit: ['#b5a37c', '#9c8b6c', '#8d8377'], skirt: '#6e5a4a', seed: seed + 8 }); }
        else add({ density: 12, radius: [0.02, 0.045], flat: 0.36, sink: 0.4, lit: ['#b59868', '#a88a5c', '#c2a878', '#a8906c'], vary: 0.05, skirt: '#b89684', seed: seed + 3 }); }
      g.shape = shape; return g;
    },
    // ballast bed: flat faceted stones 5-12 cm with 2 px dark cracks; put S.stones on top (or use S.ballast)
    ballastBed: cells({ lit: ['#9c655a', '#a8604f', '#a68685', '#bda5a9', '#8f8aa6', '#7c4c47'], weights: [28, 20, 16, 12, 10, 14], size: 0.045, joint: 0.003, jointColor: '#2f1c2a', bevel: 0.002, depth: 0.0005, tilt: 0.6, height: 0.003, vary: 0.08, speck: 0.07, speckFreq: 500 }),
    // ballast({ size, slabs: per m2 (0 = shader bed only), slabArea: [w, d] (default = size), density: pebbles per m2, radius, lit, weights, seed, mask, bed: {..ballastBed opts} }) -> Group:
    //   dark cracked bed (shader, cheap, any size) + a heap of flat angular slabs (faceted stones) + loose rounded pebbles on top
    ballast({ size = [4, 4], bed, slabs = 70, slabArea, seed = 1, mask, ...st } = {}) {
      const g = new THREE.Group(), plane = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]).rotateX(-Math.PI / 2), S.ballastBed(bed)); plane.receiveShadow = true; g.add(plane);
      if (slabs) g.add(stones({ size: slabArea ?? size, density: slabs, radius: [0.018, 0.046], shape: 'slab', lift: 0.018, seed: seed + 100, mask,
        lit: ['#a8604f', '#b8705a', '#a68685', '#bda5a9', '#8f8aa6', '#d9a877'], weights: [30, 18, 16, 14, 14, 8] }));
      g.add(stones({ size, density: 130, radius: [0.014, 0.05], lit: ['#9c655a', '#a68685', '#bda5a9', '#b0674f', '#d1a877', '#8f8aa6'], weights: [30, 20, 15, 15, 10, 10], seed, mask, ...st })); return g;
    },
  };
  return S;
}
