// The two places: the dark kitchen counter (bottles + plain cup) and the big double-wall cutaway.
// Heat scale: 0.26 = room (~21 °C), 0.06 = juice (~5 °C), 0.92 = coffee (~74 °C).
import * as THREE from 'three';
import { heatMat, cloud, ss, rnd } from './thermal.js';

const ROOM = 0.26, COFFEE = 0.92, JUICE = 0.06;
const V2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
const lerpTable = (tab, f) => { let i = 0; while (i < tab.length - 2 && f > tab[i + 1][0]) i++; const [a, ha] = tab[i], [b, hb] = tab[i + 1]; return ha + (hb - ha) * Math.min(1, Math.max(0, (f - a) / (b - a))); };

// T = { starts: [frame of each sentence], air: frame of "almost (no air)" }
export function buildKitchen(T) {
  const g = new THREE.Group(), [, S1, S2, , , , S6] = T.starts, DS = THREE.DoubleSide;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 0.8), heatMat({ h0: 0.2, h1: 0.235, a: 0.3, b: 0.45, mottle: 0.006 }));
  counter.position.set(0, -0.45, -0.05);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), heatMat({ h0: 0.17, h1: 0.21, a: -1.5, b: 1.5, mottle: 0.01 }));
  wall.position.set(0, 1, -0.45);
  g.add(counter, wall);

  // a steel bottle with a cut-away slot in front: outer shell (room temperature) + inner shell + liquid
  const slot = [0.6, 0.03, 0.205];
  const bottle = (x, hot) => {
    const b = new THREE.Group(); b.position.x = x;
    const outer = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0], [0.042, 0], [0.045, 0.006], [0.045, 0.2], [0.041, 0.222], [0.031, 0.238], [0.028, 0.244], [0.028, 0.262]]), 64), heatMat({ h: 0.275, slot, side: DS }));
    const inner = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0.008], [0.037, 0.008], [0.04, 0.012], [0.04, 0.2], [0.036, 0.22], [0.026, 0.235], [0.023, 0.262]]), 64),
      heatMat({ h0: hot ? 0.86 : 0.09, h1: hot ? 0.34 : 0.24, slot, side: DS }));
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.0385, 0.0385, 1, 48).translate(0, 0.5, 0), heatMat({ h: hot ? COFFEE : JUICE }));
    liquid.position.y = 0.008;
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 12).translate(0, 0.5, 0), heatMat({ h: hot ? 0.95 : 0.07 }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.03, 32), heatMat({ h: 0.27 }));
    cap.position.y = 0.277;
    b.add(outer, inner, liquid, stream, cap); g.add(b);
    return { inner, liquid, stream, cap };
  };
  const XC = -0.035, XJ = 0.065, XCUP = -0.145;
  const coffee = bottle(XC, true), juice = bottle(XJ, false);

  // the plain open cup
  const cupMat = heatMat({ h0: 0.8, h1: 0.5, a: 0.07, b: 0.09 });
  const cup = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0], [0.036, 0], [0.038, 0.003], [0.043, 0.09], [0.039, 0.09], [0.034, 0.006], [0, 0.006]]), 64), cupMat);
  const surfMat = heatMat({ h: 0.88 }), surf = new THREE.Mesh(new THREE.CircleGeometry(0.0385, 48).rotateX(-Math.PI / 2), surfMat);
  cup.position.x = surf.position.x = XCUP; surf.position.y = 0.075;
  g.add(cup, surf);

  const steam = cloud(70, 0.3), leak = cloud(100, 0.22);       // sizes in world units: the group is scaled x10 below
  g.add(steam, leak);
  g.scale.setScalar(10);   // tabletop set at 10x so the camera stays metres away from every surface (blocked-view check)
  // the cup cools: hot at the start, losing heat while we watch it, room temperature by the last shot
  const CUP = [[0, 0.88], [S1, 0.87], [S2, 0.64], [S6, 0.3], [S6 + 200, 0.285]];

  return { group: g, update(t, f) {
    const open = f < S6;
    for (const [b, f0, hot] of [[coffee, 8, true], [juice, 18, false]]) {
      const lvl = 0.04 + 0.14 * ss((f - f0) / 100), top = 0.008 + lvl;
      b.liquid.scale.y = lvl;
      b.inner.material.uniforms.uA.value = top - 0.006; b.inner.material.uniforms.uB.value = top + 0.006;
      // the pour: a stream from above the frame, its top end falling away when the pour stops
      const end = ss((f - f0 - 92) / 14), sTop = 0.6 - end * (0.6 - top);
      b.stream.visible = open && end < 0.999; b.stream.position.y = top; b.stream.scale.y = Math.max(0.001, sTop - top);
      b.cap.visible = !open;
    }
    for (let i = 0; i < 70; i++) {      // steam over the open coffee bottle
      const ph = (t * 0.22 + rnd(i, 1)) % 1, amp = open ? 0.3 + 0.12 * (1 - ss((f - 110) / 40)) : 0;
      steam.put(i, XC + (rnd(i, 2) - 0.5) * 0.03 + Math.sin(t * 0.8 + i) * 0.01 * ph + (rnd(i, 3) - 0.5) * 0.07 * ph, 0.265 + ph * 0.22,
        (rnd(i, 4) - 0.5) * 0.03 * (1 + 2 * ph), amp * (1 - ph) * ss(ph / 0.12));
    }
    steam.flush();
    const ch = lerpTable(CUP, f), amp = Math.max(0, ch - 0.28) * 0.9;
    surfMat.uniforms.uH0.value = surfMat.uniforms.uH1.value = ch;
    cupMat.uniforms.uH0.value = ROOM + (ch - ROOM) * 0.85; cupMat.uniforms.uH1.value = ROOM + (ch - ROOM) * 0.5;
    for (let i = 0; i < 100; i++) {
      if (i < 60) {                       // warm air leaving through the walls
        // sides and back only: blobs in front of the cup read as white spots on it
        const a = Math.PI * (0.5 + rnd(i, 1)), ph = (t * 0.18 + rnd(i, 2)) % 1, r = 0.05 + ph * 0.05;
        leak.put(i, XCUP + r * Math.sin(a), 0.01 + rnd(i, 3) * 0.07 + ph * 0.05, r * Math.cos(a), amp * 0.3 * (1 - ph) * ss(ph / 0.15));
      } else {                            // a plume out of the open top
        const ph = (t * 0.2 + rnd(i, 2)) % 1;
        leak.put(i, XCUP + (rnd(i, 3) - 0.5) * 0.05 * (1 + ph) + Math.sin(t * 0.7 + i) * 0.008, 0.08 + ph * 0.2, (rnd(i, 4) - 0.5) * 0.04, amp * 0.6 * (1 - ph) * ss(ph / 0.1));
      }
    }
    leak.flush();
  } };
}

// The double wall in section. Left: coffee | inner wall | gap | outer wall, room air in the middle, then outer | gap | inner | juice on the right.
const WAVE = `uniform float uTime, uT0, uRefT, uOn; varying vec3 vW;
float pk(vec2 p, float xc, float yk) { float env = 1.0 - smoothstep(0.05, 0.1, abs(p.x - xc)); float line = yk + 0.04 * sin((p.x - xc) * 70.0); return env * (1.0 - smoothstep(0.008, 0.02, abs(p.y - line))); }
void main() {
  vec2 p = vW.xy; float acc = 0.0; const float X0 = -0.83, L = 0.22, V = 0.12;
  for (int k = 0; k < 26; k++) {
    float fk = float(k), te = uT0 + fk * 0.35, s = (uTime - te) * V; if (s < 0.0) continue;
    float yk = -1.1 + 2.7 * fract(sin(fk * 91.7 + 3.1) * 437.58);
    float R = 0.85 * smoothstep(uRefT, uRefT + 0.5, te + L / V);      // shiny walls: what hits them after the switch bounces back
    if (s < L) acc += pk(p, X0 + s, yk) * smoothstep(0.0, 0.03, s);
    else { float r = s - L; acc += R * pk(p, X0 + L - r, yk) * (1.0 - smoothstep(L * 0.7, L, r)); acc += (1.0 - R) * pk(p, X0 + L + r, yk) * (1.0 - smoothstep(0.15, 0.4, r)); }
  }
  gl_FragColor = vec4(acc * 0.65 * uOn, 0.0, 0.0, 1.0);
}`;

export function buildCutaway(T) {
  const g = new THREE.Group(), [, , , S3, S4, S5, S6] = T.starts;
  const box = (x0, x1, y0, y1, o, z = 0.4) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z), heatMat(o)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); g.add(m); return m; };
  const X = (h0, h1, w) => ({ h0, h1, axis: [1, 0, 0], a: -w / 2, b: w / 2 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), heatMat({ h: ROOM, mottle: 0.01 })); back.position.z = -0.3; g.add(back);
  // coffee side
  box(-3, -0.9, -3, 2.12, { h0: 0.88, h1: 0.93, a: -2.5, b: 2.5, mottle: 0.015 });
  box(-3, -0.54, 2.12, 2.5, { h0: 0.45, h1: 0.3, a: -0.19, b: 0.19 });
  // wall heats sit apart from coffee / room so both walls read as their own bands
  box(-0.9, -0.84, -3, 2.12, X(0.74, 0.7, 0.06));
  box(-0.84, -0.6, 2.0, 2.12, X(0.7, 0.34, 0.24));                     // the walls join only at the neck
  box(-0.84, -0.6, -3, 2.0, { h: 0.03 });                              // the empty gap
  box(-0.6, -0.54, -3, 2.12, X(0.36, 0.34, 0.06));
  // juice side (mirror image)
  box(0.9, 3, -3, 2.12, { h0: 0.05, h1: 0.07, a: -2.5, b: 2.5, mottle: 0.006 });
  box(0.54, 3, 2.12, 2.5, { h0: 0.12, h1: 0.24, a: -0.19, b: 0.19 });
  box(0.84, 0.9, -3, 2.12, X(0.14, 0.12, 0.06));
  box(0.6, 0.84, 2.0, 2.12, X(0.34, 0.14, 0.24));
  box(0.6, 0.84, -3, 2.0, { h: 0.03 });
  box(0.54, 0.6, -3, 2.12, X(0.34, 0.36, 0.06));
  // the shiny layers facing each gap
  const shiny = [[-0.84, 0.7], [-0.6, 0.36], [0.6, 0.34], [0.84, 0.14]].map(([x, h]) => box(x - 0.01, x + 0.01, -3, 2.0, { h }, 0.41));

  // air molecules left in the gaps (drawn out on "almost no air")
  const air = cloud(32, 0.05); g.add(air);
  // heat by touch / moving air: arrows that stop at the gap
  const arrowMat = heatMat({ h: 0.62 }), arrow = () => { const a = new THREE.Group();
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 12), arrowMat); sh.rotation.z = -Math.PI / 2; sh.position.x = -0.04;
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 16), arrowMat); hd.rotation.z = -Math.PI / 2; hd.position.x = 0.075;
    a.add(sh, hd); g.add(a); return a; };
  const arrows = [...[-0.9, -0.2, 0.5, 1.2].map((y) => ({ a: arrow(), y, x0: -1.55, stop: -0.84, air: false })),
    ...[-0.6, 0.1, 0.8, 1.5].map((y) => ({ a: arrow(), y, x0: -0.35, stop: 0.6, air: true }))];
  // heat as invisible light: wave packets crossing the coffee-side gap
  const waveMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uT0: { value: S4 / 30 + 0.2 }, uRefT: { value: S5 / 30 }, uOn: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: WAVE });
  const waves = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 3.8), waveMat); waves.position.set(-0.45, 0.3, 0.215); g.add(waves);

  return { group: g, update(t, f) {
    for (let i = 0; i < 32; i++) {
      const j = i % 16, gx = i < 16 ? -0.83 : 0.61, d = j < 2 ? 0 : ss((f - (T.air + j * 2.5)) / 50);
      air.put(i, gx + 0.02 + rnd(i, 1) * 0.18 + 0.01 * Math.sin(t * 0.7 + i), -2.4 + rnd(i, 2) * 4.2 + 0.03 * Math.sin(t * 0.5 + i * 2) - d * 5.5, 0.23, 0.32 * (1 - d));
    }
    air.flush();
    const on4 = ss((f - S3) / 10) * (1 - ss((f - S4 + 10) / 10));
    arrows.forEach((r, i) => {
      const p = ((f - S3) / 75 + (i % 4) * 0.25 + (r.air ? 0.125 : 0)) % 1, run = r.x0 + 0.12 + p * 1.25, tip = Math.min(run, r.stop);
      const s = ss(p / 0.1) * (1 - ss((run - r.stop) / 0.25)) * on4;
      r.a.visible = f >= S3 && s > 0.01; r.a.scale.setScalar(Math.max(s, 0.001));
      r.a.position.set(tip - 0.12 * s, r.y + (r.air ? 0.06 * Math.sin(p * 8 + i) : 0), 0.26);
    });
    waveMat.uniforms.uTime.value = t; waveMat.uniforms.uOn.value = ss((f - S4) / 8);
    for (const m of shiny) m.material.uniforms.uShine.value = ss((f - S5 - 4) / 20);
  } };
}
