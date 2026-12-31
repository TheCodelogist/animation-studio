// Why the smaller one can win a tug of war. One place, a school sports day; every shot is cut on its sentence or clause.
//   s1 everyone laughs while Pip lifts the rope      s2 Bo beside her, 1.6 times as big, lifts one more cup
//   s3 the rope pulls both: two equal arrows          s4 from Pip's face down to her foot on the ground
//   s5 Bo's shiny boots on the wet grass              s6 Pip pulls on the old spiked shoes
//   s7 dragged, heel in, lean, low, push              s8 Bo gives everything
//   s9 close-up: his boots slide, two streaks         s10 the flag crosses the line, Bo sits down
//   s11 the spikes, then Bo laughs at his own arms: he waves
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { track } from 'kit/direction.js';
import { createPhoto } from 'kit/photo.js';
import { createLight, idle, blinks, smooth, clamp } from 'styles/block-buddies/blocky.js';
import { WORDS } from './words.js';
import { V, GRIP, box, field, createRope, arrow, createStreaks, createBits, createGlints } from './env.js';
import { createCast, place, onHip, trophy } from './cast.js';

const captions = captionsFromWords(WORDS, { tail: 1 }), F = captions.frames, w = (word, n = 0) => wordFrame(captions, word, n);
const S = { s1: 0, s2: w('Bo'), s3: w('But'), s4: w('So'), s5: w('Bo', 1), s6: w('Pip', 1), s7: w('She'), s8: w('Bo', 2), s9: w('and', 2), s10: w('In', 1), s11: w('watch') };
const ss = (f, a, b) => smooth((f - a) / (b - a)), mix = (a, b, u) => a + (b - a) * u, bump = (f, a, b) => Math.sin(Math.PI * clamp((f - a) / (b - a)));
/** track from [frame, value, ease, anticipate] rows; frames always go forward */
const keys = (...rows) => { let last = -1; return track(rows.map(([frame, value, ease, anticipate]) => { last = Math.max(last + 1, Math.round(frame)); return { frame: last, value, ...(ease && { ease }), ...(anticipate && { anticipate }) }; })); };

// ---- beats
const LIFT = w('picked'), CUP = w('never'), PULLS = w('pulls'), HARD = w('hard'), STOMP = w('ground') + 3, SHINY = w('shiny'), WET = w('grass') + 1, SHOE = w('shoes'), SPIKES = w('spikes');
const DIG = w('back') - 2, LOW = w('low'), PUSH = w('pushed'), HEAVE = w('pulled'), MIGHT = w('might'), SLIP = w('boots', 1), SLID = w('slid'), SIT = w('war'), TAP = w('feet', 1) + 1, NOT = w('not'), ARMS = w('arms'), WAVE = ARMS + 12;

const lift = keys([0, 0.13], [16, 0.3, 'soft'], [LIFT - 2, 0.27, 'soft'], [LIFT + 17, 0.9, 'settle', true]);
const cup = keys([S.s2, [1.52, 1.2, 0.56]], [CUP - 3, [1.52, 1.2, 0.56]], [w('lost') + 2, [1.62, 2.56, 0.2], 'settle', true]);
// where the flag is: + toward Bo, - toward Pip. The contest: a little to Bo, stop, back, then all the way to Pip
const pull7 = keys([S.s7, 0], [S.s7 + 6, 0.03, 'soft'], [DIG, 0.24, 'launch'], [PUSH - 2, 0.235], [w('feet') + 4, 0.07, 'soft'], [S.s8 + 10, 0.04]);
const pull8 = keys([S.s8, 0.05], [HEAVE, 0.01, 'soft'], [HEAVE + 14, 0.16, 'launch'], [MIGHT, 0.17], [S.s9 + 10, 0.12, 'soft']);
const pull9 = keys([S.s9, 0.12], [SLIP - 5, 0.1, 'soft'], [SLIP + 5, -0.03, 'soft'], [SLID - 3, -0.1, 'soft'], [S.s10 - 2, -0.84, 'soft'], [S.s10 + 10, -0.92, 'soft']);
const pull10 = keys([S.s10, 0.08], [S.s10 + 5, 0.03], [SIT, -1.0, 'soft'], [SIT + 9, -1.06, 'launch'], [S.s11 + 10, -1.06]);
const PULLS_AT = { s7: pull7, s8: pull8, s9: pull9, s10: pull10 };

// ---- Pip steps backwards: every planted spike stays on its spot, only the lifted foot moves
const LEAN = 0.65, hipX = (r) => r + GRIP.pip - 0.61 + 0.49 * Math.sin(LEAN), STEP = 9;
const gait = (f, pull) => [0, 1].map((i) => { const off = i * 0.5, c = f / STEP + off, n = Math.floor(c), u = c - n, spot = (m) => hipX(pull.at(Math.max(0, (m + 0.45 - off) * STEP))) + (i ? 0.3 : 0.02);
  const a = spot(n), b = spot(n + 1), k = smooth((u - 0.7) / 0.3); return [mix(a, b, k), 0.05 + 0.13 * Math.sin(Math.PI * k) * clamp(Math.abs(b - a) / 0.15), i ? 0.18 : -0.18, -0.08]; });
const boots = (r, y = 0) => [[1.1 + r - 0.12, y, 0.3, -0.16], [1.65 + r - 0.12, y, -0.3, -0.1]];

// ---- camera
const cam = cameraPath({ pos: [-1.25, 1.5, 5.4], look: [-1.1, 0.88, 0], fov: 40, set: 's1' }).key(LIFT, { pos: [-1.15, 1.42, 4.9], look: [-1.1, 0.9, 0] }).key(S.s2, { pos: [-1.0, 1.32, 4.35], look: [-1.1, 0.98, 0] })
  .dissolve(8, { pos: [-0.1, 1.0, 7.5], look: [0.2, 1.15, 0], fov: 46, set: 's2' }).key(CUP - 6, { pos: [0.15, 0.95, 7.6], look: [0.32, 1.25, 0] }).key(S.s3, { pos: [0.45, 0.9, 7.8], look: [0.42, 1.42, 0] })
  .dissolve(8, { pos: [-0.75, 2.5, 10.5], look: [0.28, 0.72, 0], fov: 46, set: 's3' }).key(HARD, { pos: [0.15, 2.15, 9.9], look: [0.3, 0.76, 0] }).key(S.s4, { pos: [0.3, 2.08, 9.7], look: [0.3, 0.78, 0] })
  .dissolve(8, { pos: [-0.1, 1.2, 3.1], look: [-1.38, 0.95, 0], fov: 40, set: 's4' }).key(w('one'), { pos: [-0.05, 1.12, 2.9], look: [-1.36, 0.92, 0] }).key(STOMP - 6, { pos: [0.12, 0.64, 2.45], look: [-1.02, 0.05, 0] }).key(S.s5, { pos: [0.05, 0.56, 2.25], look: [-1.0, 0.0, 0] })
  .dissolve(8, { pos: [1.1, 1.0, 4.7], look: [1.9, 1.0, 0], fov: 44, set: 's5' }).key(SHINY, { pos: [1.2, 0.68, 3.35], look: [1.88, 0.2, 0] }).key(S.s6, { pos: [1.5, 0.56, 2.95], look: [1.88, 0.06, 0] })
  .dissolve(8, { pos: [-1.85, 1.12, 4.3], look: [-2.24, 0.48, 0.6], fov: 40, set: 's6' }).key(SHOE, { pos: [-1.92, 1.02, 4.0], look: [-2.23, 0.42, 0.7] }).key(SPIKES + 4, { pos: [-2.0, 0.84, 3.5], look: [-2.2, 0.52, 1.1] }).key(S.s7, { pos: [-2.04, 0.83, 3.42], look: [-2.2, 0.52, 1.1] })
  .dissolve(8, { pos: [-0.35, 1.15, 6.4], look: [-0.7, 0.42, 0], fov: 40, set: 's7' }).key(DIG, { pos: [-0.35, 1.02, 5.9], look: [-0.72, 0.4, 0] }).key(LOW + 8, { pos: [-0.25, 0.85, 4.9], look: [-0.78, 0.36, 0] }).key(w('feet') - 8, { pos: [0.2, 0.5, 2.6], look: [-0.76, 0.16, 0] }).key(S.s8, { pos: [0.12, 0.45, 2.4], look: [-0.77, 0.15, 0] })
  .dissolve(8, { pos: [0.3, 1.5, 4.0], look: [1.9, 1.42, 0], fov: 42, set: 's8' }).key(HEAVE + 14, { pos: [0.35, 1.5, 3.75], look: [1.95, 1.45, 0] }).key(S.s9, { pos: [0.55, 1.55, 3.3], look: [2.0, 1.52, 0] })
  .dissolve(8, { pos: [-1.55, 0.72, 2.5], look: [1.2, 0.3, 0], fov: 42, set: 's9' }).key(SLIP + 4, { pos: [-1.6, 0.66, 2.45], look: [1.12, 0.28, 0] }).key(S.s10, { pos: [-1.85, 0.6, 2.6], look: [0.5, 0.24, 0] })
  .dissolve(8, { pos: [0.1, 2.4, 10.5], look: [0.2, 0.62, 0], fov: 46, set: 's10' }).key(SIT, { pos: [-0.5, 2.25, 10.6], look: [-0.6, 0.6, 0] }).key(S.s11, { pos: [-0.55, 2.15, 10.3], look: [-0.65, 0.62, 0] })
  .dissolve(8, { pos: [-1.9, 0.5, 5.2], look: [-1.25, 0.3, 0.95], fov: 44, set: 's11' }).key(TAP + 3, { pos: [-1.85, 0.5, 5.3], look: [-1.22, 0.3, 0.95], fov: 44 }).key(ARMS + 6, { pos: [-0.9, 1.12, 7.5], look: [-0.5, 0.62, 0], fov: 48 }).key(F - 1, { pos: [-0.85, 1.2, 7.35], look: [-0.5, 0.66, 0], fov: 48 });

// ---- earth and water
const bursts = [
  { set: 's4', frame: STOMP, at: [-0.8, 0.03, 0.2], kind: 'dirt', n: 16, power: 0.8 }, { set: 's5', frame: WET, at: [1.55, 0.04, 0.25], kind: 'water', n: 30, power: 0.95 },
  { set: 's7', frame: DIG, at: [-0.5, 0.03, 0.18], kind: 'dirt', n: 22, power: 0.95 }, { set: 's7', frame: DIG + 11, at: [-0.9, 0.03, -0.15], kind: 'dirt', n: 10, power: 0.7 }, { set: 's7', frame: PUSH + 8, at: [-0.48, 0.03, 0.2], kind: 'dirt', n: 14, power: 0.65 }, { set: 's7', frame: w('feet'), at: [-0.48, 0.03, 0.2], kind: 'dirt', n: 18, power: 0.75 },
  ...Array.from({ length: 9 }, (_, i) => ({ set: 's9', frame: SLID - 2 + i * 3, at: [0.75 + pull9.at(SLID - 2 + i * 3), 0.03, i % 2 ? -0.3 : 0.32], kind: 'water', n: 14, power: 0.75, dir: -0.9 })),
  ...Array.from({ length: 6 }, (_, i) => ({ set: 's10', frame: S.s10 + 8 + i * 4, at: [0.75 + pull10.at(S.s10 + 8 + i * 4), 0.03, i % 2 ? -0.3 : 0.32], kind: 'water', n: 12, power: 0.8, dir: -0.8 })),
  { set: 's10', frame: SIT, at: [0.75, 0.05, 0.15], kind: 'water', n: 60, power: 1.35 }, { set: 's11', frame: TAP, at: [-1.5, 0.03, 1.2], kind: 'dirt', n: 14, power: 0.6 }];

const ev = (id, subject, from, to, more = {}) => { from = Math.max(0, Math.min(F - 2, from)); to = Math.max(from, Math.min(F - 1, to)); const o = { id, subject, from, to, ...more }; for (const k of ['contact', 'peak']) if (o[k] != null) o[k] = Math.max(from, Math.min(to, o[k])); return o; };
const direction = { events: [
  ev('crowd-laugh', 'fan-0', 0, LIFT, { sound: { at: 'start', name: 'kids laughing', seconds: 2 } }),
  ev('rope-lift', 'pip', LIFT, LIFT + 17, { contact: LIFT + 13, sound: { at: 'start', name: 'rope rustle', seconds: 0.8 } }),
  ev('cup-raise', 'trophy', CUP - 3, w('lost') + 2, { contact: w('lost'), sound: { at: 'contact', name: 'trophy chime', seconds: 1.4 } }),
  ev('rope-tight', 'rope', PULLS - 8, HARD + 8, { sound: { at: 'start', name: 'rope creak', seconds: 1.4 } }),
  ev('arrows-grow', 'arrow-pip', w('both') - 6, w('both') + 8, { contact: w('both'), sound: { at: 'contact', name: 'soft pop', seconds: 0.5 } }),
  ev('foot-stomp', 'pip-foot', STOMP - 14, STOMP + 4, { contact: STOMP, sound: { at: 'contact', name: 'grass stomp', seconds: 0.6 } }),
  ev('boots-shine', 'bo-boot', SHINY - 2, SHINY + 20, { sound: { at: 'start', name: 'sparkle chime', seconds: 1 } }),
  ev('boot-splash', 'bo-boot-right', WET - 15, WET + 8, { contact: WET, sound: { at: 'contact', name: 'small water splash', seconds: 0.8 } }),
  ev('shoe-on', 'old-shoe', w('put'), SHOE, { contact: SHOE, sound: { at: 'contact', name: 'shoe thump', seconds: 0.5 } }),
  ev('spikes-shine', 'pip-foot-left', SPIKES - 4, SPIKES + 16, { contact: SPIKES, sound: { at: 'contact', name: 'metal clink', seconds: 0.7 } }),
  ev('heel-dig', 'pip-foot', DIG - 10, DIG + 4, { contact: DIG, sound: { at: 'contact', name: 'cleats dig grass', seconds: 0.7 } }),
  ev('lean-back', 'pip', DIG - 4, LOW + 10),
  ev('bo-heave', 'bo', HEAVE, HEAVE + 14, { sound: { at: 'start', name: 'strained grunt', seconds: 1.2 } }),
  ev('boots-slide', 'bo-boot', SLID - 3, S.s10 - 2, { peak: Math.round((SLID - 3 + S.s10 - 2) / 2), sound: { at: 'start', name: 'long wet slide', seconds: 1.6 } }),
  ev('flag-cross', 'flag', S.s10 + 5, SIT + 9),
  ev('bo-sits', 'bo', SIT - 13, SIT + 8, { contact: SIT, sound: { at: 'contact', name: 'big water splash', seconds: 1.2 } }),
  ev('spike-tap', 'pip-foot', S.s11 + 6, TAP + 3, { contact: TAP, sound: { at: 'contact', name: 'grass tap', seconds: 0.5 } }),
  ev('bo-wave', 'bo', WAVE - 10, WAVE + 6, { contact: WAVE, sound: { at: 'start', name: 'kids cheering', seconds: 1.4 } })],
  silences: [{ from: SLID - 18, to: SLID - 3, recovery: 18 }] };

export const plan = {
  world: 'painted', frames: F, camera: cam, captions, payoff: WAVE, direction, sets: Object.fromEntries(Object.keys(S).map((k) => [k, new THREE.Group()])),
  async build(ctx) {
    const { scene } = ctx, photo = await createPhoto(ctx, { background: '#a9dcff', aperture: 0.004 }), light = createLight(ctx, 7); plan.render = photo.render;
    const wave = field(scene), rope = createRope(scene), streaks = createStreaks(scene), bits = createBits(scene, bursts), glints = createGlints(scene), cast = createCast(scene), { pip, bo } = cast;
    const arrows = [arrow(scene, 'arrow-pip', -1.08, 0), arrow(scene, 'arrow-bo', 1.08, Math.PI)], prize = trophy(), stool = box(0.8, 0.2, 0.5, '#ff5a4d', [-2.3, 0.1, 0.5]); scene.add(prize, stool);
    const cups = new THREE.Group(); scene.add(cups); cups.add(box(2.0, 0.55, 0.6, '#ffffff', [1.3, 0.275, -1.7]), box(2.02, 0.1, 0.62, '#14aaa4', [1.3, 0.5, -1.7])); for (const [i, x] of [0.6, 1.08, 1.56, 2.04].entries()) { const c = trophy(); c.name = 'cup-' + i; c.position.set(x, 0.55, -1.7); c.scale.setScalar(0.8); cups.add(c); }
    const lamp = new THREE.PointLight('#fff3df', 0, 6, 2); scene.add(lamp);   // lifts the feet out of the bodies' shade in the close-ups
    for (const o of [pip.head, bo.head, cast.boots[0], cast.old[1]]) photo.focusOn(o);

    // one end of the pull each: hands on the rope, feet on their spots
    const pipPull = (r, { lean, y, feet, turn = 0, nod = 0, ...face }) => place(pip, { x: r.at(GRIP.pip).x - 0.61 + 0.49 * Math.sin(lean), y, yaw: Math.PI / 2, lean, spine: [0, -0.35, 0], head: [lean * 0.8 + nod, -0.4 + turn, 0], hands: [r.at(GRIP.pip), r.at(GRIP.pip - GRIP.pipBack)], feet, ...face });
    const boPull = (r, { lean, y = 0.8, feet, turn = 0, nod = 0, tilt = 0, ...face }) => place(bo, { x: r.at(GRIP.bo).x + 0.96 - 0.78 * Math.sin(lean), y, yaw: -Math.PI / 2, lean, spine: [0, 0.35, 0], head: [lean * 0.8 + nod, 0.4 + turn, tilt], hands: [r.at(GRIP.bo + GRIP.boBack), r.at(GRIP.bo)], feet, ...face });
    const taut = (set, f, hP, hB, shake = 0) => { const p = PULLS_AT[set]; return rope.taut(p.at(f) + shake, hP, hB, clamp(-(p.at(f) - p.at(Math.max(0, f - 3))) * 3.2 + 0.5) - 0.5 + 0.04 * Math.sin(f * 0.21)); };
    const FEET3 = [[-1.3, 0, -0.18], [-0.9, 0, 0.18]], BOOTS3 = [[1.1, 0, 0.3], [1.65, 0, -0.3]];

    const shots = {
      s1(f, t) { const x = -1.1, y = lift.at(f), k = clamp((y - 0.13) / 0.77), hands = rope.held(x, y, 0.35), hurt = f >= w('laughed') && f < LIFT - 6;
        cast.crowd(t, 'laugh'); bo.root.visible = false;
        place(pip, { x, z: mix(-0.24, -0.08, k), y: mix(0.36, 0.6, k), spine: [mix(0.95, 0.04, k), 0, 0], head: [mix(-0.62, -0.04, k) + 0.12 * bump(f, 18, LIFT), 0.2 * bump(f, 20, LIFT - 4), 0.05 * hurt], feet: [[x + 0.24, 0, -0.12], [x - 0.24, 0, -0.12]], hands, face: hurt ? 'sad' : 'brave', look: hurt ? [0.6, 0.2] : [0, 0], blink: blinks(f, 1) && f > 8 });
        return [-1.1, 0.8, -1]; },
      s2(f, t) { const up = ss(f, CUP - 3, w('lost')), size = ss(f, w('twice') - 6, w('twice') + 6), hands = rope.held(-0.85, 0.86 + 0.01 * Math.sin(t * 2.4), 0.36), at = V(...cup.at(f));
        cast.crowd(t, f > CUP ? 'cheer' : 'clap'); cups.visible = prize.visible = true;
        place(pip, { x: -0.85, z: -0.02, y: 0.6, yaw: 0.12, spine: [0.02, 0, 0], head: [-0.26 * size, 0.62 * size, 0], feet: [[-0.66, 0, -0.04], [-1.04, 0, -0.04]], hands, face: up > 0.5 ? 'brave' : size > 0.5 ? 'wow' : 'calm', look: [0.7 * size, -0.6 * size], blink: blinks(f, 3) });
        bo.pose({ ...idle(t, 1), at: [0.95, 0, -0.1], yaw: -0.1, spine: [-0.07 * up, 0, 0], head: [0.2 * size * (1 - up) - 0.08 * up, -0.5 * size * (1 - up), 0], face: up > 0.45 ? 'laugh' : 'smug', look: [-0.6 * size * (1 - up), 0.5 * size * (1 - up)], blink: blinks(f, 5) }); onHip(bo, 1); bo.touch(0, at);
        prize.position.copy(bo.hand(0)).add(V(0, 0.1, 0)); prize.rotation.y = 0.5 * up; const g = w('lost'); glints([[prize.position.clone().add(V(0.12, 0.6, 0.35)), 0.3 * bump(f, g - 3, g + 15)], [prize.position.clone().add(V(-0.16, 0.4, 0.35)), 0.2 * bump(f, g + 4, g + 22)]]);
        return [0.2, 1.2, 0]; },
      s3(f, t) { const strain = ss(f, S.s3 + 6, PULLS + 6), hard = bump(f, HARD - 6, HARD + 16), sh = 0.012 * strain * Math.sin(t * 21), r = rope.taut(sh, 0.78, 1.2, 0.05 * Math.sin(t * 9) * strain), grow = ss(f, w('both') - 6, w('both') + 6), k = grow * (1 + 0.16 * bump(f, w('both') + 2, w('both') + 14) + 0.2 * hard);
        cast.crowd(t, 'watch'); for (const a of arrows) { a.visible = k > 0.02; a.scale.setScalar(Math.max(0.01, 1.25 * k)); }
        pipPull(r, { lean: 0.3 + 0.16 * strain + 0.05 * hard, y: 0.5 - 0.05 * strain, feet: FEET3, face: 'brave', look: [0.3, 0], blink: blinks(f, 2) });
        boPull(r, { lean: 0.26 + 0.15 * strain + 0.05 * hard, y: 0.84 - 0.04 * strain, feet: BOOTS3, face: f >= w('just') ? 'wow' : 'smug', look: [-0.3, 0.1], blink: blinks(f, 7) });
        return [0.3, 0.8, 0]; },
      s4(f, t) { const r = rope.taut(0.01 * Math.sin(t * 21), 0.78, 1.2, 0.03 * Math.sin(t * 9)), down = ss(f, w('holds') - 8, w('holds') + 6), up = f < STOMP ? ss(f, STOMP - 14, STOMP - 5) * (1 - ss(f, STOMP - 4, STOMP) ** 2) : 0, press = f >= STOMP ? bump(f, STOMP, STOMP + 14) : 0;
        cast.crowd(t, 'watch');
        pipPull(r, { lean: 0.44 + 0.06 * press, y: 0.45 - 0.03 * press, nod: 0.38 * down, turn: -0.1 * (1 - down), feet: [FEET3[0], [-0.9 + 0.05 * ss(f, STOMP - 12, STOMP), 0.17 * up, 0.18, -0.3 * up]], face: 'brave', look: [0.2, 0.8 * down], mouth: f >= w('winner') && f < w('one') ? 'smile' : undefined, blink: blinks(f, 9) });
        boPull(r, { lean: 0.4, feet: BOOTS3, face: 'smug' }); lamp.intensity = 2.4 * down; lamp.position.set(-0.4, 0.9, 1.5); return [-0.9, 0.6, 0]; },
      s5(f, t) { const down = ss(f, SHINY - 12, SHINY), step = f < WET ? ss(f, WET - 15, WET - 5) * (1 - ss(f, WET - 4, WET) ** 2) : 0;
        cast.crowd(t, 'watch'); pip.root.visible = false; rope.ground([[-3.4, 0.05, -0.7], [-1.6, 0.05, -0.95], [0, 0.05, -0.85], [1.5, 0.05, -1.05], [3, 0.05, -0.9], [4.4, 0.05, -1.1]], [0, 0.05, -0.85]);
        bo.pose({ ...idle(t, 1), at: [1.9, 0.008, 0], yaw: -0.2, head: [0.34 * down, 0, 0], face: 'smug', look: [0, 0.6 * down], legL: [0, 0.1, 0], legR: [0.62 * step, 0.1, 0.85 * step] }); onHip(bo, 0); onHip(bo, 1);
        const p = (i, x, y, z) => cast.boots[i].localToWorld(V(x, y, z)); glints([[p(0, 0.05, 0.12, 0.37), 0.23 * bump(f, SHINY - 1, SHINY + 17)], [p(1, -0.08, 0.1, 0.37), 0.19 * bump(f, SHINY + 6, SHINY + 23)], [p(0, 0.15, 0.22, 0.3), 0.13 * bump(f, SHINY + 13, SHINY + 29)]]);
        lamp.intensity = 2.2 * down; lamp.position.set(1.5, 1.0, 1.9); return [1.9, 0.6, 0]; },
      s6(f, t) { const x = -2.3, z = 0.6, tug = keyedGap.at(f), done = f >= SHOE, free = ss(f, SHOE + 4, SHOE + 17), show = ss(f, w('with') - 2, SPIKES), wag = 0.12 * Math.sin((f - SPIKES) * 0.55) * bump(f, SPIKES - 8, SPIKES + 22);
        cast.crowd(t, 'watch'); bo.root.visible = false; stool.visible = true; cast.wear(done ? 'old' : 'sock', 'old', tug);
        rope.ground([[-4.2, 0.05, -0.6], [-2.6, 0.05, -0.85], [-1.2, 0.05, -0.7], [0, 0.05, -0.85], [1.6, 0.05, -1.0], [3.4, 0.05, -0.9]], [0, 0.05, -0.85]);
        const pull = bump(f, w('put'), SHOE), sit = { x, z, y: 0.36, yaw: 0.12, lean: 0.12 * free, spine: [0.5 - 0.3 * free - 0.1 * pull, 0, 0.03 * Math.sin(f * 0.5) * pull], head: [-0.22 + 0.12 * free, 0.04, 0.06 * free], feet: [[x + 0.2, 0.5 + 0.04 * show, z + 0.5, -1.12 - 0.22 * show + wag], [x - 0.26, 0.05, z + 0.44, 0]], face: free > 0.5 ? (show > 0.8 ? 'happy' : 'brave') : 'brave', look: [0.1, 0.7 * (1 - free)], mouth: !done && f > w('on', 3) ? 'teeth' : undefined, blink: blinks(f, 4) };
        place(pip, sit); const hold = [0.34, -0.34].map((s) => cast.old[0].localToWorld(V(s, 0, 0.02))), knee = [V(x + 0.52, 0.42, z + 0.12), V(x - 0.48, 0.5, z + 0.22)];
        place(pip, { ...sit, hands: hold.map((h, i) => h.lerp(knee[i], free)) });
        glints([5, 2, 3, 0].map((k, i) => [cast.spike(0, k).add(V(0, 0, 0.03)), 0.1 * bump(f, SPIKES - 2 + i * 5, SPIKES + 13 + i * 5)])); lamp.intensity = 1.6; lamp.position.set(-1.7, 1.2, 2.3); return [-2.2, 0.5, 0.4]; },
      s7(f, t) { const drag = bump(f, S.s7, DIG + 4), lean = mix(0.38, 0.74, ss(f, DIG - 4, DIG + 12)) - 0.24 * drag, low = ss(f, w('stayed'), LOW + 8), push = ss(f, PUSH, w('feet')), r = taut('s7', f, 0.78 - 0.12 * low, 1.2, 0.006 * Math.sin(t * 23));
        const front = ss(f, DIG - 10, DIG), back = ss(f, DIG + 3, DIG + 11), bite = 0.022 * push + 0.012 * bump(f, DIG, DIG + 9);
        cast.crowd(t, f > DIG ? 'wow' : 'watch'); cast.wear('old');
        pipPull(r, { lean, y: 0.47 - 0.12 * low, turn: -0.05, feet: [[mix(-1.3, -0.98, back), 0.05 + 0.1 * bump(f, DIG + 3, DIG + 11) - bite, -0.18, 0], [mix(-0.9, -0.62, front), 0.05 + 0.13 * bump(f, DIG - 10, DIG) - bite, 0.18, -0.12 - 0.25 * bump(f, DIG - 10, DIG + 2) + 0.07 * push]], face: f < DIG - 2 ? 'wow' : 'brave', mouth: f >= PUSH ? 'teeth' : undefined, look: [0.3, 0] });
        boPull(r, { lean: 0.38 + 0.12 * drag, feet: BOOTS3, face: f < DIG + 8 ? 'smug' : 'wow' }); lamp.intensity = 0.8 + 1.8 * push; lamp.position.set(-0.3, 0.9, 1.6); return [-0.7, 0.5, 0]; },
      s8(f, t) { const wind = bump(f, S.s8, HEAVE + 5), heave = ss(f, HEAVE, HEAVE + 13), all = ss(f, w('all'), MIGHT), sh = Math.sin(t * 31) * (0.4 + 0.6 * all) * heave, r = taut('s8', f, 0.66, 1.2, 0.007 * sh);
        cast.crowd(t, 'wow'); cast.wear('old');
        pipPull(r, { lean: 0.7, y: 0.36, feet: [[-1.12, 0.035, -0.18], [-0.7, 0.035, 0.18, -0.06]], face: 'brave' });
        boPull(r, { lean: 0.4 - 0.16 * wind + 0.2 * heave + 0.05 * all + 0.012 * sh, y: 0.82 - 0.05 * heave, tilt: 0.03 * sh, nod: 0.1 * wind - 0.05 * all, feet: BOOTS3, face: f < HEAVE ? 'smug' : 'angry', mouth: f >= w('all') ? 'yell' : undefined, look: [-0.2, 0] }); return [1.6, 1.1, 0]; },
      s9(f, t) { const p = pull9.at(f), r = taut('s9', f, 0.68, 1.2, 0.004 * Math.sin(t * 27)), slip = bump(f, SLIP - 5, SLIP + 6), go = ss(f, SLID - 4, SLID + 8), feet = boots(p); feet[0][3] -= 0.1 * slip + 0.12 * go; feet[1][3] -= 0.08 * go; feet[0][2] += 0.02 * Math.sin(f * 0.5) * go; feet[1][2] -= 0.03 * Math.sin(f * 0.43) * go;
        cast.crowd(t, 'wow'); cast.wear('old'); pipPull(r, { lean: LEAN, y: 0.4, feet: gait(f, pull9), face: 'brave' });
        boPull(r, { lean: 0.5 + 0.03 * Math.sin(f * 0.6) * go, y: 0.78, nod: 0.25 * go, feet, face: go > 0.2 || slip > 0.4 ? 'wow' : 'angry', look: [0, 0.8] }); streaks(feet.map((b, i) => [b[0], (i ? 1.65 : 1.1) + 0.22]));
        lamp.intensity = 2.4; lamp.position.set(-0.1 + p * 0.5, 0.9, 1.7); return [0.7, 0.5, 0]; },
      s10(f, t) { const p = pull10.at(f), fall = ss(f, SIT - 13, SIT) ** 1.4, won = ss(f, SIT, SIT + 8), bounce = 0.07 * bump(f, SIT, SIT + 7), r = taut('s10', f, 0.7 + 0.08 * won, mix(1.2, 0.78, fall) + bounce), feet = boots(p); feet[1][0] -= 0.4 * fall; feet.forEach((b, i) => { b[3] -= 0.25 * fall; b[1] = 0.1 * bump(f, SIT - 6 + i * 2, SIT + 5 + i * 2); });
        cast.crowd(t, f >= SIT - 4 ? 'cheer' : 'wow'); cast.wear('old'); pipPull(r, { lean: LEAN - 0.12 * won, y: 0.41 + 0.05 * won, feet: gait(f, pull10), face: won > 0.4 ? 'laugh' : 'brave' });
        boPull(r, { lean: 0.5 - 0.36 * fall, y: mix(0.79, 0.28, fall) + bounce, feet, face: f > SIT + 7 ? 'wow' : 'scared', look: [0, 0.4] }); streaks(feet.map((b, i) => [b[0], (i ? 1.65 : 1.1) + 0.22])); return [mix(0.3, -0.5, ss(f, S.s10, SIT)), 0.7, 0]; },
      s11(f, t) { const x = -1.3, z = 0.98, toe = ss(f, S.s11 + 6, S.s11 + 15) * (1 - ss(f, TAP - 4, TAP) ** 2), up = ss(f, ARMS + 2, ARMS + 14), hop = Math.sin(t * 7) * up, flex = ss(f, NOT - 4, NOT + 8) * (1 - ss(f, ARMS + 2, WAVE)), th = ss(f, WAVE - 10, WAVE), ha = Math.sin(t * 14) * 0.04 * ss(f, ARMS, ARMS + 6);
        cast.crowd(t, 'cheer'); cast.wear('old'); rope.ground([[-3.6, 0.05, 0.1], [-2.3, 0.05, 0.25], [-1.2, 0.05, 0.3], [-0.46, 0.05, 0.82], [0.2, 0.05, 1.32], [1.3, 0.05, 1.36], [2.4, 0.05, 0.95]], [-0.46, 0.05, 0.82]); streaks([[0.12, 1.32], [0.6, 1.87]]);
        place(pip, { x, z, y: 0.65 - 0.02 * Math.abs(hop), yaw: 0.16, spine: [0.02, 0, 0.04 * hop], head: [0.24 * (1 - up) * (1 - ss(f, TAP, NOT + 10)), 0.3 * ss(f, NOT, ARMS) * (1 - 0.6 * up), 0], armL: [mix(0.05, 2.7, up), mix(0.12, 0.2, up), mix(0.2, 0.5, up) + 0.15 * hop, 0], armR: [mix(0.05, 2.7, up), mix(0.12, 0.2, up), mix(0.2, 0.5, up) - 0.15 * hop, 0], feet: [[x + 0.2, 0.05, z], [x - 0.2, 0.05 + 0.1 * toe, z + 0.12 * ss(f, S.s11 + 6, S.s11 + 14), -0.55 * toe]], face: up > 0.4 ? 'laugh' : 'happy', look: [0, 0.5 * (1 - ss(f, TAP, NOT))], blink: blinks(f, 6) });
        const bx = 0.42, bz = -0.35, arm = { rest: [-0.35, 0.3, 0.15, 0], flex: [0.1, 1.0, 2.0, 1.5] }, bend = arm.rest.map((v, i) => mix(v, arm.flex[i], flex)), sit = { x: bx, z: bz, y: 0.28 + Math.abs(ha) * 0.3, yaw: -0.2, lean: 0.14 - ha, spine: [0.1 + ha, 0, 0], head: [-0.04 - ha, -0.45 * flex, 0.08 * th], armL: bend, armR: bend, feet: [[bx + 0.36, 0.008, bz + 0.86, -0.42], [bx - 0.5, 0.008, bz + 0.8, -0.42]], face: f >= ARMS - 2 ? 'laugh' : f >= NOT - 4 ? 'smug' : 'wow', look: [-0.6 * flex, 0.2] };
        place(bo, sit); if (th > 0) bo.touch(0, bo.hand(0).lerp(V(bx + 0.74 + 0.12 * Math.sin(t * 11), 2.05, bz + 0.3), th));
        lamp.intensity = 1.8 * (1 - ss(f, TAP, NOT + 10)); lamp.position.set(-1.7, 0.9, 2.4); return [-0.4, 0.8, 0.3]; } };

    return [{ update(t, f, camera, set) {
      wave(t); pip.root.visible = bo.root.visible = true; for (const o of [...arrows, prize, cups, stool]) o.visible = false; lamp.intensity = 0; streaks(); glints(); cast.wear('plain');
      light('day', photo, shots[set](f, t)); bits(f, set); } }, photo];
  } };

// the old shoe on its way to the foot (in shoe units): two tugs, then home on "shoes"
const keyedGap = keys([S.s6, 0.42], [w('put') + 2, 0.44, 'soft'], [w('her', 1), 0.2, 'soft'], [w('old'), 0.17, 'soft'], [SHOE, 0, 'fall']);
