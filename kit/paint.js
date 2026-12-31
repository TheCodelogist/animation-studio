// "Painted" unlit shading. Nothing here uses three.js lights, tone mapping or textures: every surface is a ShaderMaterial that
// mixes TWO authored sRGB colours - `lit` and `shade` - by an analytic light term (N.L band x hard sun-shadow mask), adds
// procedural painted detail that fades with distance, and pushes far things toward the haze colour. Hex colours come out exact.
// The one style rule enforced in code: a shade colour is a hue-shifted plum / indigo / crimson - never a grey, never black.
// Also here: metal bands, colour emphasis, lamp pools, gobo light patterns, grade ramps, ink outlines, ground scatter, sign textures, sun / moon / stars.
import * as THREE from 'three';

// ---------- colour helpers ----------
export const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export function hsv(h) { const [r, g, b] = rgb(h), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); let H = 0;
  if (d) H = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [H * 60, mx ? d / mx : 0, mx]; }
export function hex([H, S, V]) { const f = (n) => { const k = (n + H / 60) % 6; return Math.round(255 * (V - V * S * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(5) + f(3) + f(1); }
// shade colour for a lit colour: hue pulled toward the target, darker, more saturated (#e7832d -> #94111a, floor #946d51 -> #282536)
const TOWARD = { indigo: 245, plum: 315, crimson: 352 };
export function shadeOf(lit, { toward = 'indigo', depth = 0.5, pull = 0.6 } = {}) {
  const [H, S, V] = hsv(lit), T = TOWARD[toward] ?? toward, d = ((T - H + 540) % 360) - 180;
  let h = (H + d * pull + 360) % 360; if (h < 200 && h > 20) h = h > 110 ? 205 : 15;        // always lands inside the allowed shade range
  return hex([h, Math.min(1, Math.max(S * 1.15, 0.45)), Math.max(0.14, V * (1 - depth))]);
}
export function checkShade(shade, what = 'shade') {
  const [H, S, V] = hsv(shade);
  if (S < 0.25) throw new Error(`${what} ${shade} is a grey (saturation ${S.toFixed(2)} < 0.25): shadows are plum / indigo / crimson - use shadeOf(lit)`);
  if (!(H >= 195 || H <= 25)) throw new Error(`${what} ${shade} has hue ${H.toFixed(0)}: a shade must sit in the blue-indigo-plum-crimson range (195..360..25) - use shadeOf(lit), or pass anyHue:true for a deliberate exception`);
  if (V < 0.03) throw new Error(`${what} ${shade} is black (value ${V.toFixed(2)}): darks are plum / indigo and stop at V 0.03 (aim for darkest-5 % V 0.18-0.30, night and gaps down to 0.02)`);
}
const v3 = (h) => new THREE.Vector3(...rgb(h));

// ---------- GLSL ----------
const NB = 24, NS = 16;
const NOISE = `
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s/.9375; }`;
// vC = per-instance colour of a scatter() mesh (x < 0: none, use uLit)
const VERT = `varying vec3 vW, vN; varying vec2 vUv; varying vec3 vC;
void main(){ mat4 m = modelMatrix; vC = vec3(-1.);
#ifdef USE_INSTANCING
  m = modelMatrix*instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
  vC = instanceColor;
#endif
  vec4 w = m*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(m)*normal); vUv = uv; gl_Position = projectionMatrix*viewMatrix*w; }`;
// space:'object' variant: also hands the mesh's own coordinates to the fragment shader, so patterns ride with a moving / turning mesh
const VERT_OBJ = VERT.replace('varying vec3 vW, vN;', 'varying vec3 vW, vN, vO, vNo;').replace('void main(){', 'void main(){ vO = position; vNo = normal;');
// each detail returns vec3(mix toward accent 0..1, gap/crack 0..1, extra white 0..1); uv in metres / scale; lod = pixel footprint in uv units
export const DETAIL = {
  none: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ return vec3(0.); }`,
  // mottled dirt / plaster: low-frequency patches only
  mottle: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ return vec3(smoothstep(.35,.7,fbm(uv*1.3))*(1.-smoothstep(.3,1.5,lod)), 0., 0.); }`,
  // pebbles / gravel: voronoi stones, each its own tone, shade colour in the gaps
  pebbles: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ vec2 p = uv*5., i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(float(x),float(y)), o = .15 + .7*h2(i+g); float d = length(g + o - f); if(d < d1){ d2 = d1; d1 = d; id = h1(i+g+7.3); } else if(d < d2) d2 = d; }
    float fade = 1.-smoothstep(.12,.5,lod*5.), r = .3 + .2*fract(id*7.7);                   // round stones of mixed size, bare ground between them
    float gap = max(smoothstep(r-.06, r, d1), 1.-smoothstep(.02,.1,d2-d1));
    return vec3(mix(.5, floor(id*4.)/3., fade), gap*fade, smoothstep(r*.7,.0,d1)*.1*fade*(1.-gap)); }`,
  // rock strata: stacked bands of different tone, cracks between them, vertical streaks
  strata: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ float b = P.y/uScale*.9 + (fbm(uv*.35)-.5)*1.4, id = floor(b), f = fract(b); float fade = 1.-smoothstep(.2,.9,lod);
    float streak = smoothstep(.62,.8,vnoise(vec2(uv.x*6., uv.y*.35)))*(1.-smoothstep(.1,.4,lod*6.));
    return vec3(mix(.5, h1(vec2(id, 3.1)), fade)*(1.-.5*streak), (1.-smoothstep(.0,.05,min(f,1.-f)))*.8*fade*step(.35,h1(vec2(id,9.))), 0.); }`,
  // wood: planks along x, grain lines, dark joints
  wood: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ float r = uv.y*4., id = floor(r), f = fract(r); float fade = 1.-smoothstep(.1,.45,lod*4.);
    float grain = vnoise(vec2(uv.x*1.5 + id*7.3, uv.y*55.))*(1.-smoothstep(.02,.1,lod*10.));
    return vec3(mix(.5, .65*h1(vec2(id,1.7)) + .35*grain, fade), (1.-smoothstep(.0,.06,min(f,1.-f)))*fade, 0.); }`,
  // bricks: offset rows, mortar lines in the shade colour
  bricks: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ float r = floor(uv.y*5.); vec2 p = vec2(uv.x*2.5 + .5*mod(r,2.), uv.y*5.), f = fract(p); float fade = 1.-smoothstep(.1,.45,lod*5.);
    float m = min(min(f.x,1.-f.x)*2., min(f.y,1.-f.y)); return vec3(mix(.5, h1(floor(p)+.5), fade), (1.-smoothstep(.03,.08,m))*fade, 0.); }`,
  // panels: big plates with thin seams (metal, concrete, hull)
  panels: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ vec2 f = fract(uv); float fade = 1.-smoothstep(.1,.5,lod);
    float m = min(min(f.x,1.-f.x), min(f.y,1.-f.y)); return vec3(mix(.5, h1(floor(uv)+.5), fade)*.6, (1.-smoothstep(.01,.03,m))*fade, 0.); }`,
  // seams: thin ink lines between planks along x, no tone change (the outlined 'all' look: a deck, a hull)
  seams: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ float r = uv.y*4., f = fract(r), w = max(.035, lod*6.); return vec3(.5*h1(vec2(floor(r),1.7))*(1.-smoothstep(.1,.45,lod*4.)), (1.-smoothstep(w*.5, w, min(f,1.-f)))*1.4*(1.-smoothstep(.15,.5,lod*4.)), 0.); }`,
  // snow / ice: soft drifts toward the accent (use a pale blue), sparse sparkles
  snow: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ float sp = step(.997, h1(floor(uv*90.)))*(1.-smoothstep(.01,.03,lod));
    return vec3(smoothstep(.35,.75,fbm(uv*.8)), 0., sp); }`,
  // water: moving wave bands toward the accent + thin highlights; a pure function of uTime
  water: `vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ float fade = 1.-smoothstep(.3,1.5,lod);
    float w = fbm(vec2(uv.x*.7 + uTime*.12, uv.y*2.6 - uTime*.35)), g = fbm(vec2(uv.x*1.4 - uTime*.2, uv.y*6. + uTime*.5) + 31.);
    return vec3(mix(.5, smoothstep(.42,.6,w), fade), 0., smoothstep(.7,.74,g)*.7*fade); }`,
};
const NL = 8, NR = 8;
const FRAG = (detail, faceted, x = {}) => `precision highp float;
uniform vec3 uLit, uShade, uAccent, uSun, uHazeCol; uniform float uHazeD, uHazeMax, uTime, uScale, uAmount, uBand, uSoft, uShadows, uDeep, uBevel, uLampK, uSat; uniform vec3 uTint;   // uLampK: 1, or 0 on an emissive material (no pools, no grade)
uniform vec4 uBoxC[${NB}], uBoxH[${NB}], uSph[${NS}]; uniform int uNBox, uNSph;
uniform vec4 uPoolP[${NL}], uPoolC[${NL}]; uniform int uNPool; uniform vec3 uGoboO, uGoboU, uGoboV; uniform vec4 uGobo;
varying vec3 vW, vN; varying vec2 vUv; varying vec3 vC;${x.obj ? ' varying vec3 vO, vNo;' : ''}
${x.metal ? 'uniform vec3 uMSky; uniform float uMGlint, uMPow;' : ''}${x.map ? ' uniform sampler2D uMap;' : ''}
${x.em ? `uniform vec3 uEmRamp[${NR}], uEmO; uniform int uEmN; uniform float uEmReach, uEmT, uEmEdge;
vec3 emRamp(float q){ q = clamp(q,0.,1.)*float(uEmN-1); vec3 c = uEmRamp[0]; for(int i=1;i<${NR};i++){ if(i >= uEmN) break; c = mix(c, uEmRamp[i], clamp(q-float(i-1),0.,1.)); } return c; }` : ''}
${NOISE}${x.decl ? '\n' + x.decl : ''}
${DETAIL[detail] ?? detail}
// 1 = lit, 0 = in the shadow of a registered caster; hard edge, one pixel of anti-aliasing
float sunMask(vec3 P){ float lit = 1.;
  for(int i=0;i<${NB};i++){ if(i >= uNBox) break; vec3 o = P - uBoxC[i].xyz, h = uBoxH[i].xyz; float a = uBoxH[i].w, ca = cos(a), sa = sin(a);
    o = vec3(o.x*ca - o.z*sa, o.y, o.x*sa + o.z*ca); vec3 d = vec3(uSun.x*ca - uSun.z*sa, uSun.y, uSun.x*sa + uSun.z*ca); d += step(abs(d),vec3(1e-5))*1e-5;
    vec3 t0 = (-h - o)/d, t1 = (h - o)/d, tn = min(t0,t1), tf = max(t0,t1);
    float m = min(min(tf.x,tf.y),tf.z) - max(max(tn.x,tn.y),max(tn.z,0.)) - .03;
    vec3 q = abs(o) - h; float outside = max(step(0., max(q.x, max(q.y, q.z))), 1. - uBoxC[i].w);   // a 'hollow' box (w = 1) does not shadow what is inside it
    lit *= 1. - smoothstep(0., max(fwidth(m)*1.5, 1e-4), m)*outside; }
  for(int i=0;i<${NS};i++){ if(i >= uNSph) break; vec3 o = P - uSph[i].xyz; float b = dot(o,uSun), m = uSph[i].w*uSph[i].w - (dot(o,o) - b*b);
    lit *= 1. - smoothstep(0., max(fwidth(m)*1.5, 1e-4), m)*step(b, -.02); }
  return lit; }
// projected light pattern (world.gobo): 1 = lit. The opening is the unit square of (U, V), seen along the sun direction; outside it everything is shade
float goboMask(vec3 P){ if(uGobo.x < .5) return 1.; vec3 o = P - uGoboO; if(dot(o,o) > uGobo.z*uGobo.z) return 1.;
  vec2 q = vec2(dot(o,uGoboU), dot(o,uGoboV)); float w = max(uGobo.y, fwidth(q.x) + fwidth(q.y)); vec2 e = smoothstep(-w, w, .5 - abs(q)); float m = e.x*e.y;
  if(uGobo.x < 1.5){ vec2 f = fract(q*3. + .5); f = min(f, 1. - f); f = smoothstep(.07 - w*3., .07 + w*3., f); m *= f.x*f.y; }   // window: 3 x 3 panes
  else if(uGobo.x < 2.5){ float f = fract(q.x*6. + .5); f = min(f, 1. - f); m *= smoothstep(.13 - w*6., .13 + w*6., f); }                 // bars: 5 uprights
  else { vec2 f = fract(vec2(q.x + q.y, q.x - q.y)*4.); f = min(f, 1. - f); f = smoothstep(.1 - w*5., .1 + w*5., f); m *= f.x*f.y; }      // lattice: diagonal grid
  return mix(1., m, uGobo.w); }
void main(){
  vec3 N = ${faceted ? 'normalize(cross(dFdx(vW), dFdy(vW)))' : 'normalize(vN)'}; vec3 V = cameraPosition - vW; float dist = length(V);
  if(dot(N,V) < 0.) N = -N;
  ${x.obj ? `vec3 No = abs(${faceted ? 'normalize(cross(dFdx(vO), dFdy(vO)))' : 'normalize(vNo)'});
  vec2 uv = (No.y > .6 ? vO.xz : No.x > No.z ? vO.zy : vO.xy)/uScale; float lod = max(fwidth(uv.x), fwidth(uv.y));
  vec3 dt = detail(uv, vO, N, lod)*uAmount;`
  : `vec2 uv = (abs(N.y) > .6 ? vW.xz : abs(N.x) > abs(N.z) ? vW.zy : vW.xy)/uScale; float lod = max(fwidth(uv.x), fwidth(uv.y));
  vec3 dt = detail(uv, vW, N, lod)*uAmount;`}
  float k = smoothstep(uBand - uSoft, uBand + uSoft, dot(N,uSun));                 // broad painted gradient round the terminator
  if(uShadows > .5) k *= sunMask(vW + N*.03);                                      // hard single-tone cast shadow
  k *= goboMask(vW);
  float pv = 1. + (fbm(uv*.23 + 5.) - .5)*.14, alpha = 1.;                         // low-frequency painted value variation
  vec3 base = vC.x < 0. ? uLit : vC, deep = uShade*uDeep;                          // deep = third tone: gaps, joints and undersides (never grey: the shade hue, darker)
  vec3 lit = mix(base, vC.x < 0. ? uAccent : base*1.15, dt.x)*pv; lit = mix(lit, deep, min(dt.y*.7, 1.)); lit += dt.z;
  if(uBevel > 0.){ float bv = min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)); lit = mix(lit, min(lit*1.3 + .08, vec3(1.)), 1. - smoothstep(uBevel*.7, uBevel, bv)); }   // light edge line of a bevel
  ${x.map ? 'vec4 tx = texture2D(uMap, vUv); lit = mix(lit, tx.rgb*pv, tx.a); alpha = tx.a;' : ''}
  vec3 shd = uShade*mix(1., dot(lit,vec3(.33))/max(dot(base,vec3(.33)),.05), .55);   // detail stays faintly readable inside the shadow
  if(vC.x >= 0.) shd = base*vec3(.46,.32,.5) + uShade*.25;                         // scatter: each stone's own tone, darker and pulled to plum
  shd = mix(shd, deep, smoothstep(.25, .6, -N.y));                                 // undersides drop to the deep tone
  ${x.metal ? `{ float w = fwidth(N.y)*1.5 + 1e-4, top = smoothstep(.6 - w, .6 + w, N.y);   // three hard bands on the normal: sky / body / deep
    lit = mix(lit, uMSky*pv, top); shd = mix(shd, mix(uShade, uMSky, .35), top); k *= smoothstep(-.3 - w, -.3 + w, N.y); }` : ''}
  // emphasis: ramp colour inside reach of the origin; up-facing faces go pale (top #fff2cf over side #ecc936), shade 25 % (cold) .. 10 % (hot) darker
  ${x.em ? `float emE = uEmReach > 0. ? 1. - smoothstep(uEmReach - uEmEdge, uEmReach, distance(vW, uEmO)) : 0., emQ = uEmT${x.em.flat ? '' : '*(1. - .85*distance(vW, uEmO)/max(uEmReach, 1e-3))'};
  { vec3 c = emRamp(emQ);${x.em.flat ? ''
    : ` vec3 t = mix(c, vec3(1.), .75*emQ*smoothstep(.5, .7, N.y)); lit = mix(lit, t, emE); shd = mix(shd, c*(1. - mix(.25, .10, emQ)), emE);`} }` : ''}
  ${x.paint ? x.paint + '\n  ' : ''}vec3 col = mix(shd, lit, k);
  col = mix(col, mix(vec3(dot(col, vec3(.299,.587,.114))), col, uSat)*uTint, uLampK);   // world.grade: before the local lights, so a night tint does not dim lamps, glints and hot parts
  ${x.em && x.em.flat ? 'col = mix(col, emRamp(emQ), emE);' : ''}
  for(int i=0;i<${NL};i++){ if(i >= uNPool) break; vec3 L = uPoolP[i].xyz - vW; float d = length(L), a = max(1. - d/uPoolP[i].w, 0.);   // light pools: toward the lamp's colour (strength 1 = the exact hex at the core), quadratic falloff to the radius
    col = mix(col, uPoolC[i].rgb, min(a*a*uPoolC[i].w*uLampK*smoothstep(-.3, .4, dot(N, L/max(d,1e-4))), 1.)); }
  ${x.metal ? `{ float g = max(dot(reflect(-V/dist, N), uSun), 0.); col += uMGlint*(smoothstep(.5, .6, pow(g, uMPow)) + .3*pow(g, uMPow/5.)); }   // clipped white glint with a soft skirt; slides with the camera`: ''}
  col = min(col, vec3(1.));
  col = mix(col, uHazeCol, uHazeMax*(1. - exp(-dist*uHazeD)));                     // distance pushes everything toward the blue/magenta haze
  ${x.finish ? x.finish + '\n  ' : ''}gl_FragColor = vec4(col, 1.);
  gl_FragColor.a = alpha; }`;   // NOTE: the demo scenes patch this shader by string - keep the statements they match (HAZE, OUT, MIX, KLINE, 'lit += dt.z;') intact
const SKY_FRAG = `precision highp float;
uniform vec3 uZenith, uHorizon, uBelow, uCloud, uTint, uDiscD[2], uDiscC[2]; uniform vec2 uDisc[2]; uniform float uCover, uTime, uCloudScale, uChunky, uStars, uSat, uDiscK[2]; varying vec3 vW;
${NOISE}
vec3 gr(vec3 c){ return mix(vec3(dot(c, vec3(.299,.587,.114))), c, uSat)*uTint; }
void main(){ vec3 d = normalize(vW - cameraPosition); float el = asin(clamp(d.y,-1.,1.)), az = atan(d.x, d.z);
  vec3 c = mix(uHorizon, uZenith, pow(clamp(el/1.15,0.,1.), .7));                  // vertical gradient, lighter at the horizon
  if(el < 0.) c = mix(uHorizon, uBelow, smoothstep(0., .35, -el));
  c = gr(c); vec3 cloud = gr(uCloud);
  if(uStars > 0.){ vec2 sp = vec2(az, el)*60., ci = floor(sp); float h = h1(ci + 3.7), r = length(fract(sp) - .2 - .6*h2(ci));       // stars: hard dots 3-5 px, three sizes
    c += step(h, uStars)*(1. - smoothstep(.03 + .05*fract(h*977.), .06 + .05*fract(h*977.), r))*smoothstep(.02, .12, el)*vec3(.85,.9,1.); }
  for(int i=0;i<2;i++){ float r = uDisc[i].x; if(r <= 0. || uDiscK[i] <= 0.) continue; float a = acos(clamp(dot(d, uDiscD[i]), -1., 1.)), w = fwidth(a) + 1e-5;   // sun / moon: hard disc + additive halo of uDisc.y radii
    float core = 1. - smoothstep(r - w, r + w, a), hl = max(1. - max(a - r, 0.)/(r*uDisc[i].y), 0.);
    c = mix(c, mix(c + uDiscC[i]*hl*hl*.35, mix(uDiscC[i], vec3(1.), .55), core), uDiscK[i]); }
  float cl;
  if(uChunky > .5){ float hh = .17, row = floor(el/hh), fy = fract(el/hh), u = az*uCloudScale + uTime*.004, w = fwidth(el)/hh*1.5 + 1e-4;   // chunky: hard-edged puffs on flat bottoms, light rim on top
    float H = (fbm(vec2(u*2.2 + row*13.7, row*5.3)) - (1. - uCover))*3.2; H = min(H, .7) + step(0., H)*(.11*abs(sin(u*23. + row*4.)) + .06*abs(sin(u*51. + row*9.)));
    cl = smoothstep(-w, w, H - fy)*smoothstep(0., w, fy - .04)*step(0.02, H)*step(.03, el);
    c = mix(c, mix(cloud, min(cloud*1.25 + .12, vec3(1.)), 1. - smoothstep(.03, .09, H - fy)), cl);
  } else {
  // soft unoutlined cloud banks on a flat layer (flattened toward the horizon), slow deterministic drift
  vec2 q = d.xz/(max(d.y,0.) + .45)*uCloudScale*1.6 + vec2(uTime*.01, 0.); q += (vec2(fbm(q*.6 + 1.3), fbm(q*.6 + 8.1)) - .5)*.9;
  cl = smoothstep(1. - uCover, 1.25 - uCover, fbm(q*vec2(.8,1.3)))*smoothstep(.01,.14,d.y); c = mix(c, cloud, cl*.82); }
  gl_FragColor = vec4(c, 1.); }`;

// ---------- sign textures: every number and name is a prop ----------
// signTexture('39 FT', { w: 512, h: 256, style: 'print' | 'chalk' | 'stencil' | 'hand', ink, paper (null = transparent: letters only) }) -> THREE.CanvasTexture.
// Drawn with the system font on a canvas, seeded by the text (same text = same pixels). '\n' breaks lines. Use world.sign(...) for the material.
const SIGN = { print: { font: '900 %px "Arial Black", Arial, sans-serif', ink: '#392830', paper: '#f3e7c9' }, stencil: { font: '900 %px "Arial Black", Arial, sans-serif', ink: '#f3e7c9', paper: null },
  chalk: { font: '700 %px "Chalkduster", "Marker Felt", "Comic Sans MS", cursive', ink: '#f4efe2', paper: null }, hand: { font: '700 %px "Marker Felt", "Bradley Hand", "Comic Sans MS", cursive', ink: '#392830', paper: '#f3e7c9' } };
export function signTexture(text, o = {}) {
  const st = SIGN[o.style ?? 'print']; if (!st) throw new Error(`unknown sign style "${o.style}" (have: ${Object.keys(SIGN).join(', ')})`);
  const w = o.w ?? 512, h = o.h ?? 256, ink = o.ink ?? st.ink, paper = o.paper === undefined ? st.paper : o.paper, style = o.style ?? 'print', lines = String(text).split('\n');
  let seed = 7; for (const ch of String(text)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  let size = h * 0.62 / lines.length; const font = (px) => { g.font = st.font.replace('%', px.toFixed(1)); };
  for (font(size); Math.max(...lines.map((l) => g.measureText(l).width)) > w * 0.84 && size > 8; font(size)) size *= 0.94;
  const loose = style === 'chalk' || style === 'hand';
  lines.forEach((l, i) => { const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.12; let x = w / 2 - g.measureText(l).width / 2;
    for (const ch of loose || style === 'stencil' ? [...l] : [l]) { const cw = g.measureText(ch).width; g.save(); g.translate(x + cw / 2, y + (loose ? (rnd() - 0.5) * size * 0.07 : 0)); if (loose) g.rotate((rnd() - 0.5) * 0.12);
      g.fillText(ch, 0, 0); if (style === 'stencil' && cw > size * 0.5) g.clearRect(-size * 0.03, -size, size * 0.06, size * 2); g.restore(); x += cw; } });   // stencil: one bridge through every letter
  if (style === 'chalk') { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h / 55; i++) g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 1.5); }   // dry chalk grain
  if (paper) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = paper; g.fillRect(0, 0, w, h);
    if (style === 'print') { g.globalCompositeOperation = 'source-over'; g.strokeStyle = ink; g.lineWidth = h * 0.03; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;                // no colour space set: the canvas hex values reach the frame unchanged
}

// ---------- world ----------
// paintWorld({ sun: { az, el, disc, halo, color } (degrees; az uses the camera-yaw convention: the light comes from where a camera with that yaw looks;
//                     disc = radius of a visible sun disc in degrees (true = 3.3), halo = halo width in disc radii (3)),
//              moon: { az, el, size (disc radius in degrees, 1.7), halo (3), color '#c4cfed' } - a disc in the sky only; night light = a low `sun` from the same direction,
//              sky: { zenith, horizon, below, cloud, cover (0..1), cloudScale, cloudStyle: 'soft' | 'chunky', stars (count, 0 = none) }, haze: { color, density (1/m), max (0..1) } })
export function paintWorld({ sun = { az: 42, el: 38 }, sky = {}, haze = {}, moon = null } = {}) {
  const R = Math.PI / 180, dirOf = (az, el) => new THREE.Vector3(-Math.sin(az * R) * Math.cos(el * R), Math.sin(el * R), -Math.cos(az * R) * Math.cos(el * R)), S = dirOf(sun.az, sun.el);
  const horizon = sky.horizon ?? '#88b7e8', arr = (n, f) => Array.from({ length: n }, f);
  if (sky.cloudStyle && !['soft', 'chunky'].includes(sky.cloudStyle)) throw new Error(`unknown cloudStyle "${sky.cloudStyle}" (have: soft, chunky)`);
  const shared = { uSun: { value: S }, uTime: { value: 0 }, uHazeCol: { value: v3(haze.color ?? '#9dbcec') }, uHazeD: { value: haze.density ?? 0.004 }, uHazeMax: { value: haze.max ?? 0.85 },
    uBoxC: { value: arr(NB, () => new THREE.Vector4()) }, uBoxH: { value: arr(NB, () => new THREE.Vector4()) }, uSph: { value: arr(NS, () => new THREE.Vector4()) }, uNBox: { value: 0 }, uNSph: { value: 0 },
    uPoolP: { value: arr(NL, () => new THREE.Vector4()) }, uPoolC: { value: arr(NL, () => new THREE.Vector4()) }, uNPool: { value: 0 },
    uGoboO: { value: new THREE.Vector3() }, uGoboU: { value: new THREE.Vector3() }, uGoboV: { value: new THREE.Vector3() }, uGobo: { value: new THREE.Vector4() }, uSat: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) } };
  const discR = sun.disc === true ? 3.3 : sun.disc ?? 0;
  const skyU = { uZenith: { value: v3(sky.zenith ?? '#2560bd') }, uHorizon: { value: v3(horizon) }, uBelow: { value: v3(sky.below ?? haze.color ?? '#9dbcec') }, uCloud: { value: v3(sky.cloud ?? '#d0dcf2') },
    uCover: { value: sky.cover ?? 0.45 }, uCloudScale: { value: sky.cloudScale ?? 1 }, uChunky: { value: sky.cloudStyle === 'chunky' ? 1 : 0 }, uStars: { value: (sky.stars ?? 0) / 35000 }, uDiscK: { value: [1, 1] }, uTime: shared.uTime, uSat: shared.uSat, uTint: shared.uTint,
    uDiscD: { value: [S, moon ? dirOf(moon.az, moon.el) : new THREE.Vector3(0, 1, 0)] }, uDiscC: { value: [v3(sun.color ?? '#fff3d6'), v3(moon?.color ?? '#c4cfed')] },
    uDisc: { value: [new THREE.Vector2(discR * R, sun.halo ?? 3), new THREE.Vector2(moon ? (moon.size ?? 1.7) * R : 0, moon?.halo ?? 3)] } };
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: SKY_FRAG, uniforms: skyU }));
  skyMesh.renderOrder = -100; skyMesh.frustumCulled = false;
  // vignette (world.grade({ vignette })): a full-frame quad riding on the sky mesh, drawn last over the 3D picture (captions are on the overlay canvas and stay clean)
  const vig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uK: { value: 0 }, uC: { value: v3('#3b0f26') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'precision highp float; uniform float uK; uniform vec3 uC; varying vec2 vUv; void main(){ gl_FragColor = vec4(uC, uK*smoothstep(.45, 1.45, length(vUv*2. - 1.))); }' }));
  vig.renderOrder = 900; vig.frustumCulled = false; vig.visible = false; skyMesh.add(vig);
  // grade state: everything world.grade can ramp, as plain numbers
  const G0 = { sat: 1, tint: [1, 1, 1], vignette: 0, zenith: skyU.uZenith.value.toArray(), horizon: skyU.uHorizon.value.toArray(), below: skyU.uBelow.value.toArray(), cloud: skyU.uCloud.value.toArray(),
    cover: skyU.uCover.value, stars: skyU.uStars.value, sun: 1, moon: 1, hazeColor: shared.uHazeCol.value.toArray(), hazeDensity: shared.uHazeD.value, hazeMax: shared.uHazeMax.value }, grades = [];
  const lerp = (a, b, p) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * p) : a + (b - a) * p, col = (c) => typeof c === 'string' ? rgb(c) : c;
  const world = {
    sun: S, sunArray: [S.x, S.y, S.z], sky: skyMesh, uniforms: shared,
    // material({ lit, shade (default shadeOf(lit)), accent (second lit tone, default lit lightened), detail: none|mottle|pebbles|strata|wood|bricks|panels|seams|snow|water,
    //            scale (m per detail unit), amount (0..1), faceted (flat facets from screen derivatives), band/soft (terminator position / half-width in N.L),
    //            shadows (receive analytic cast shadows), anyHue (skip the shade hue check) })
    //            emissive (self-lit lamp / window / screen: one colour, no shade, no cast shadows), space: 'object' (pattern sticks to a moving mesh),
    //            deep (0.55: third tone = shade x deep, on detail gaps / joints and on down-facing faces; 1 = off),
    //            bevel (0: light edge line within this fraction of a face's UV border - 0.03-0.06 on a BoxGeometry),
    //            metal: { sky '#aeafde' (band on up-facing faces: the SET's sky colour), body '#563040' (= lit), deep '#1a1f47' (= shade), glint 0..1 (view-dependent clipped highlight), power 200 },
    //            emphasis: { ramp [hex...] (<= 8), origin [x,y,z] (world), reach (m), edge 0.02 (m), flat } - recolours the part within `reach` of `origin`; drive it with emphasize(),
    //            map (a signTexture: lit colour and alpha from the texture, by the mesh UVs), transparent,
    //            detail may also be your own GLSL: 'vec3 detail(vec2 uv, vec3 P, vec3 N, float lod){ ... }' (return accent mix, gap, white - see DETAIL),
    //            decl (extra GLSL uniform declarations / functions), paint (statements just before lit and shade are mixed: may change lit, shd, k),
    //            finish (statements on the final `col`, after the haze), uniforms ({ uName: { value } } for your GLSL) })
    material(o) {
      const M = o.metal && { sky: '#aeafde', body: '#563040', deep: '#1a1f47', glint: 0, power: 200, ...o.metal }, E = o.emphasis;
      if (M) { if (hsv(M.body)[1] < 0.15) throw new Error(`metal body ${M.body} is a grey (saturation < 0.15): metal is dark plum / indigo / warm rust under a sky-coloured band`);
        o = { lit: M.body, shade: M.deep, band: 0, soft: 0.03, deep: 1, anyHue: true, ...o }; }   // anyHue: toon gold has a warm deep tone (#a16c22)
      if (!o.lit) throw new Error('paint material needs a lit colour');
      if (o.emissive) o = { shade: o.lit, anyHue: true, shadows: false, band: -2, deep: 1, ...o };
      const shade = o.shade ?? shadeOf(o.lit), detail = o.detail ?? 'none', obj = o.space === 'object';
      if (o.space && o.space !== 'world' && !obj) throw new Error(`unknown material space "${o.space}" (have: world, object)`);
      if (!DETAIL[detail] && !/vec3\s+detail\s*\(/.test(detail)) throw new Error(`unknown detail "${detail}" (have: ${Object.keys(DETAIL).join(', ')}, or GLSL source that defines vec3 detail(vec2 uv, vec3 P, vec3 N, float lod))`);
      if (!o.anyHue) checkShade(shade, `shade of ${o.lit}`);
      if (E && !(E.ramp?.length >= 2 && E.ramp.length <= NR)) throw new Error(`emphasis.ramp needs 2..${NR} colours`);
      const [H, Sa, V] = hsv(o.lit);
      return new THREE.ShaderMaterial({ vertexShader: obj ? VERT_OBJ : VERT, fragmentShader: FRAG(detail, !!o.faceted, { obj, decl: o.decl, paint: o.paint, finish: o.finish, metal: !!M, em: E, map: !!o.map }), side: o.side ?? THREE.DoubleSide,
        transparent: !!o.transparent, depthWrite: !o.transparent, polygonOffset: !!o.transparent, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        uniforms: { ...shared, ...o.uniforms, uLit: { value: v3(o.lit) }, uShade: { value: v3(shade) }, uAccent: { value: v3(o.accent ?? hex([H, Sa * 0.8, Math.min(1, V * 1.18 + 0.04)])) },
          uScale: { value: o.scale ?? 1 }, uAmount: { value: o.amount ?? 1 }, uBand: { value: o.band ?? 0.12 }, uSoft: { value: o.soft ?? 0.3 }, uShadows: { value: o.shadows === false ? 0 : 1 },
          uDeep: { value: o.deep ?? 0.55 }, uBevel: { value: o.bevel ?? 0 }, uLampK: { value: o.emissive ? 0 : 1 },
          ...(M && { uMSky: { value: v3(M.sky) }, uMGlint: { value: M.glint }, uMPow: { value: M.power } }), ...(o.map && { uMap: { value: o.map } }),
          ...(E && { uEmRamp: { value: arr(NR, (_, i) => v3(E.ramp[Math.min(i, E.ramp.length - 1)])) }, uEmN: { value: E.ramp.length }, uEmO: { value: new THREE.Vector3(...(E.origin ?? [0, 0, 0])) },
            uEmReach: { value: 0 }, uEmT: { value: 0 }, uEmEdge: { value: E.edge ?? 0.02 } }) } });
    },
    // sign(text, { style, ink, paper, w, h, ...material options }) -> a paint material showing signTexture(text): takes shade, cast shadows, lamps and haze like any surface.
    // Put it on a PlaneGeometry of the same aspect (w: h). paper: null = letters only, laid over the surface behind (chalk on a sleeper, stencil on a coach).
    sign(text, o = {}) { const st = SIGN[o.style ?? 'print'], paper = o.paper === undefined ? st?.paper : o.paper, map = signTexture(text, o);
      return world.material({ lit: paper ?? o.ink ?? st.ink, shade: o.shade ?? shadeOf(paper ?? o.ink ?? st.ink, paper ? {} : { depth: 0.25 }), transparent: !paper, ...o, map }); },
    // lamp({ pos, color, radius (m, where the pool ends), strength (0..1: how far the core goes to `color`) }) -> { set({ pos, color, radius, strength }) }: a soft light pool in the lamp's colour on every
    // surface near an emitter (max 8). Pair every glow() / emissive part with one. Call set() from a module's update() as a pure function of the frame.
    lamp({ pos = [0, 0, 0], color = '#ffd76a', radius = 4, strength = 0.6 } = {}) {
      const i = shared.uNPool.value++; if (i >= NL) throw new Error(`more than ${NL} lamps`);
      const P = shared.uPoolP.value[i], C = shared.uPoolC.value[i], h = { set(o) { if (o.pos) P.set(o.pos[0], o.pos[1], o.pos[2], P.w); if (o.radius != null) P.w = o.radius; if (o.color) { const c = rgb(o.color); C.set(c[0], c[1], c[2], C.w); } if (o.strength != null) C.w = o.strength; return h; } };
      return h.set({ pos, color, radius, strength });
    },
    // gobo({ pattern: 'window' | 'bars' | 'lattice', origin (centre of the opening), size ([w, h] m, across the beam), soft (0 = hard edge), range (m), strength })
    // -> { set({ ...same }) }: the sun now reaches the set only through this opening (3 x 3 panes / 5 uprights / diagonal grid), along the sun direction; everything else
    // within `range` of the origin is in shade. One per world: an interior is lit by one hard pattern.
    gobo(o = {}) { const PAT = { window: 1, bars: 2, lattice: 3 }, st = { pattern: 'window', origin: [0, 0, 0], size: [1.2, 1.2], soft: 0, range: 30, strength: 1 };
      const h = { set(n) { Object.assign(st, n); if (!PAT[st.pattern]) throw new Error(`unknown gobo pattern "${st.pattern}" (have: ${Object.keys(PAT).join(', ')})`);
        const U = new THREE.Vector3(0, 1, 0).cross(S).normalize(), Vv = new THREE.Vector3().crossVectors(S, U);
        shared.uGoboO.value.set(...st.origin); shared.uGoboU.value.copy(U).divideScalar(st.size[0]); shared.uGoboV.value.copy(Vv).divideScalar(st.size[1]); shared.uGobo.value.set(PAT[st.pattern], st.soft / st.size[0], st.range, st.strength); return h; } };
      return h.set(o); },
    // grade(from, to, { sat, tint (hex multiplier), vignette (0..1 dark plum corners), sun / moon (0..1: how much of the disc shows), sky: { zenith, horizon, below, cloud, cover, stars }, haze: { color, density, max } })
    // linear ramp of the world's colours from frame `from` to frame `to`, then held; several grades chain in `from` order (day -> night -> day). from = to = 0: the starting look.
    // Pure function of the frame; needs world in the stage modules (world.update). Heads, captions, particles, emissive materials, lamp pools, glints and flat emphasis are not graded.
    grade(from, to, o = {}) { const g = {}; for (const k of ['sat', 'vignette']) if (o[k] != null) g[k] = o[k]; if (o.tint) g.tint = col(o.tint);
      for (const k of ['zenith', 'horizon', 'below', 'cloud']) if (o.sky?.[k]) g[k] = col(o.sky[k]); if (o.sky?.cover != null) g.cover = o.sky.cover; if (o.sky?.stars != null) g.stars = o.sky.stars / 35000; for (const k of ['sun', 'moon']) if (o[k] != null) g[k] = o[k];
      if (o.haze?.color) g.hazeColor = col(o.haze.color); if (o.haze?.density != null) g.hazeDensity = o.haze.density; if (o.haze?.max != null) g.hazeMax = o.haze.max;
      grades.push({ from, to, g }); grades.sort((a, b) => a.from - b.from); return world; },
    // outline(object, { color, width (m), fadeAt (m: gone beyond this distance) }) -> object. Ink outline as an inverted hull on every mesh under `object`
    // (looks: 'props' = hero props and debris, 'all' = everything near + detail: 'seams'; never on a 'none' video). Target: 2-4 px, 12 px in a close-up.
    outline(object, { color = '#2a1420', width = 0.012, fadeAt = 40 } = {}) {
      const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...shared, uC: { value: v3(color) }, uW: { value: width }, uF: { value: fadeAt } },
        vertexShader: `attribute vec3 aN; uniform float uW, uF; varying float vD; void main(){ vec4 w = modelMatrix*vec4(position,1.); vD = distance(w.xyz, cameraPosition);
          w.xyz += normalize(mat3(modelMatrix)*aN)*uW*(1. - smoothstep(.5*uF, uF, vD)); gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `precision highp float; uniform vec3 uC, uHazeCol, uTint; uniform float uHazeD, uHazeMax, uSat; varying float vD;
          void main(){ vec3 c = mix(uC, uHazeCol, uHazeMax*(1. - exp(-vD*uHazeD))); gl_FragColor = vec4(mix(vec3(dot(c, vec3(.299,.587,.114))), c, uSat)*uTint, 1.); }` });
      const meshes = []; object.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.userData.hull && m !== skyMesh) meshes.push(m); });
      for (const m of meshes) { const g = m.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
        for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)) ?? acc.set(key(i), new THREE.Vector3()).get(key(i)); a.x += n.getX(i); a.y += n.getY(i); a.z += n.getZ(i); }   // normals averaged per position: the hull stays closed at hard edges
        const aN = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) acc.get(key(i)).clone().normalize().toArray(aN, i * 3);
        g.setAttribute('aN', new THREE.BufferAttribute(aN, 3)); const hull = new THREE.Mesh(g, mat); hull.userData.hull = true; m.add(hull); }
      return object;
    },
    // scatter(geometry, { count, area: [w, d], center, palette (4-5 tones), scaleRange, seed, under (dark plum under-layer, null = none), faceted })
    // -> THREE.Group { mesh: InstancedMesh, under: Mesh }. Real 3D ground scatter (ballast, pebbles, grass blades, leaves): each instance takes one palette tone,
    // a seeded position / yaw / tilt / size, and sits half-sunk in the under-layer, whose colour shows in the gaps (#241524).
    scatter(geometry, { count = 600, area = [4, 4], center = [0, 0, 0], palette = ['#b9634a', '#d08a6a', '#8c4a45', '#e3b79d', '#7f86b4'], scaleRange = [0.6, 1.4], seed = 1, under = '#241524', faceted = false } = {}) {
      let s = seed >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const group = new THREE.Group(), mesh = new THREE.InstancedMesh(geometry, world.material({ lit: palette[0], shade: under ?? shadeOf(palette[0]), faceted, deep: 0.7 }), count);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) { const k = scaleRange[0] + (scaleRange[1] - scaleRange[0]) * rnd(); e.set((rnd() - 0.5) * 0.7, rnd() * 6.283, (rnd() - 0.5) * 0.7);
        m.compose(new THREE.Vector3(center[0] + (rnd() - 0.5) * area[0], center[1], center[2] + (rnd() - 0.5) * area[1]), q.setFromEuler(e), new THREE.Vector3(k, k, k)); mesh.setMatrixAt(i, m);
        cols.set(rgb(palette[Math.floor(rnd() * palette.length)]), i * 3); }
      mesh.instanceColor = new THREE.InstancedBufferAttribute(cols, 3); mesh.frustumCulled = false; group.add(mesh); group.mesh = mesh;   // raw sRGB floats: no colour management
      if (under) { const pg = new THREE.PlaneGeometry(area[0], area[1]); pg.rotateX(-Math.PI / 2); group.under = new THREE.Mesh(pg, world.material({ lit: under, shade: under, deep: 1 })); group.under.position.set(...center); group.add(group.under); }
      return group;
    },
    // analytic sun-shadow casters (max 24 boxes, 16 spheres). Returned handle: .set(...) to move it per frame (deterministically!)
    // hollow = true: the box shadows only what is OUTSIDE it. Use it for the bounding box of a round thing (tower, tank, barrel: a plain box
    // shadows the lit side of the cylinder inside it) and for rooms / cabins (a plain box puts everything inside it in shadow).
    shadowBox(center, size, yaw = 0, hollow = false) {
      const i = shared.uNBox.value++; if (i >= NB) throw new Error(`more than ${NB} shadow boxes`);
      const h = { set(c, s, y = 0) { shared.uBoxC.value[i].set(c[0], c[1], c[2], hollow ? 1 : 0); shared.uBoxH.value[i].set(s[0] / 2, s[1] / 2, s[2] / 2, y); return h; } }; return h.set(center, size, yaw);
    },
    shadowSphere(center, radius) {
      const i = shared.uNSph.value++; if (i >= NS) throw new Error(`more than ${NS} shadow spheres`);
      const h = { set(c, r) { shared.uSph.value[i].set(c[0], c[1], c[2], r); return h; } }; return h.set(center, radius);
    },
    // register a mesh as a caster from its bounding box (rotation about Y only), the same box 'hollow' (see shadowBox) or its bounding sphere; returns the mesh
    cast(mesh, as = 'box') {
      if (!['box', 'hollow', 'sphere'].includes(as)) throw new Error(`unknown caster shape "${as}" (have: box, hollow, sphere)`);
      mesh.updateMatrixWorld(true); mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox, c = b.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), s = b.getSize(new THREE.Vector3()).multiply(mesh.scale);
      if (as === 'sphere') world.shadowSphere([c.x, c.y, c.z], Math.max(s.x, s.y, s.z) / 2); else world.shadowBox([c.x, c.y, c.z], [s.x, s.y, s.z], mesh.rotation.y, as === 'hollow');
      return mesh;
    },
    update(t, frame, camera) { shared.uTime.value = t; skyMesh.position.copy(camera.position); skyMesh.updateMatrixWorld();
      if (!grades.length) return; let g = G0;
      for (const { from, to, g: tg } of grades) { const p = to > from ? Math.min(1, Math.max(0, (frame - from) / (to - from))) : frame >= from ? 1 : 0; if (p <= 0) continue;
        g = { ...g }; for (const k in tg) g[k] = lerp(g[k], tg[k], p); }
      shared.uSat.value = g.sat; shared.uTint.value.fromArray(g.tint); vig.material.uniforms.uK.value = g.vignette; vig.visible = g.vignette > 0;
      skyU.uZenith.value.fromArray(g.zenith); skyU.uHorizon.value.fromArray(g.horizon); skyU.uBelow.value.fromArray(g.below); skyU.uCloud.value.fromArray(g.cloud); skyU.uCover.value = g.cover; skyU.uStars.value = g.stars; skyU.uDiscK.value[0] = g.sun; skyU.uDiscK.value[1] = g.moon;
      shared.uHazeCol.value.fromArray(g.hazeColor); shared.uHazeD.value = g.hazeDensity; shared.uHazeMax.value = g.hazeMax; },
  };
  return world;
}

// LEGACY (painted world only). The general emphasis device is lib/emphasis.js: a subtle own-hue lift on lit materials. A hue RECOLOUR like this one is right only
// for a part that is physically heating / energised over seconds (a hot rail) - never magenta / lime / cyan on ordinary parts.
// emphasize(material, { on, reach, wipe: 6, ramp: 90, off: null, out: 12 }) -> stage module. Drives a material made with `emphasis` as a pure function of the frame:
// from frame `on` the colour wipes outward from the origin to `reach` metres in `wipe` frames while the ramp runs cold -> hot in `ramp` frames, then holds;
// with `off` set it cools back down the ramp in `out` frames from that frame and switches off. E.g. wipe 6 / ramp 90 / kept; flat ramp 3,
// hold about 55 f, out 27. Start it between 15 f before and 6 f after the caption that names the part. Never dim, outline or point at the part as well.
export function emphasize(material, { on, reach = 1, wipe = 6, ramp = 90, off = null, out = 12 } = {}) {
  const u = material.uniforms; if (!u.uEmT) throw new Error('emphasize() needs a material made with the emphasis option'); if (on == null) throw new Error('emphasize() needs the frame `on`');
  const c = (v) => Math.min(1, Math.max(0, v));
  return { update(t, frame) { const cool = off == null ? 1 : 1 - c((frame - off) / out);
    u.uEmReach.value = frame < on || cool <= 0 ? 0 : reach * c((frame - on + 1) / wipe); u.uEmT.value = c((frame - on + 1) / ramp) * cool; } };
}

// chunky low-poly rock: an icosphere with deterministically jittered vertices (use with material({ faceted: true }))
export function rockGeometry(radius = 1, { seed = 1, rough = 0.28, detail = 1, squash = 0.75 } = {}) {
  const g = new THREE.IcosahedronGeometry(radius, detail), p = g.attributes.position, hsh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hsh(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2 * rough; p.setXYZ(i, x * k, y * k * squash, z * k); }
  g.computeVertexNormals(); return g;
}
