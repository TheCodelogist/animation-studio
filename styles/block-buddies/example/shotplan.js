// Block Buddies example: the player everyone laughs at gives up his win to save the one who laughed. Five shots, one per sentence.
//   s0 town, day        Max alone in front, sad; Rex and Zoe laugh behind him; slow push to his face
//   s1 lava run         chase camera behind Max: he runs and jumps a gap, Rex pulls away
//   s2 lava, the edge   Rex slips, falls and hangs by both hands; camera looks down on him, lava below
//   s3 lava, side on    Max runs up, stops at the edge, kneels and takes Rex's hand
//   s4 finish, sunset   Rex lifts Max's arm, Zoe cheers, confetti
import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { createPhoto } from 'kit/photo.js';
import { createBuddy, createLight, mixPose, run, idle, blinks, smooth, clamp, JUMP } from 'styles/block-buddies/blocky.js';
import { WORDS } from './words.js';
import { MAX, REX, ZOE, TOP, EDGE, town, lavaRun, finish } from './env.js';

const caps = captionsFromWords(WORDS, { tail: 0.7, maxWords: 2 }), F = caps.frames, W = (w, n = 0) => wordFrame(caps, w, n);
const SH = [0, W('He'), W('Then'), W('Max', 1), W('That')], V = (x, y, z) => new THREE.Vector3(x, y, z), HANG = 1.78, ramp = (f, a, b) => clamp((f - a) / (b - a));

// ---- the run: z at a frame, and the jump over the gap between z = 7 and 9.2
const maxZ = (f) => -4.6 + (f - SH[1]) * 0.158, rexZ = (f) => Math.min(-0.2 + (f - SH[1]) * 0.182, 16.4);
const runner = (z, extra = {}) => { const u = (z - 6.3) / 3.6, over = u > 0 && u < 1, r = run(z * 2.4), k = smooth(Math.min(u, 1 - u) * 5);
  const p = over ? mixPose(r, JUMP, k) : r; return { ...p, at: [0, TOP, z], lift: over ? mixPose(r, { lift: 0 }, k).lift + 3.4 * u * (1 - u) : p.lift, flat: false, ...extra }; };

const cam = cameraPath({ pos: [0.3, 1.8, 7.4], look: [-0.05, 1.55, 0], fov: 38, set: 's0' }).key(SH[1], { pos: [-0.05, 1.8, 4.7], look: [-0.18, 1.72, 0], fov: 36 });
const chase = (f) => { const z = maxZ(f), u = ramp(f, SH[1], SH[2]); return { pos: [1.5 - 0.5 * u, TOP + 2.5, z - 4.4 + 0.3 * u], look: [0, TOP + 1.25, z + 1.6], fov: 48 }; };
cam.dissolve(8, { ...chase(SH[1]), set: 's1' }); for (let f = SH[1] + 14; f < SH[2] - 6; f += 12) cam.key(f, chase(f)); cam.key(SH[2], chase(SH[2]));
cam.dissolve(8, { pos: [1.5, TOP + 3.3, 11.4], look: [0, TOP + 1.0, 16.2], fov: 46, set: 's2' }).key(W('slipped') - 8, { pos: [1.3, TOP + 3.1, 11.9], look: [0, TOP + 1.1, 16.6], fov: 46 }).key(W('slipped') + 8, { pos: [0.9, TOP + 2.4, 13.2], look: [0, TOP + 0.15, 17.0], fov: 43 }).key(SH[3], { pos: [0.5, TOP + 1.9, 14.3], look: [0, TOP - 0.02, 17.2], fov: 42 })
  .dissolve(8, { pos: [-6.5, TOP + 1.5, 18.6], look: [0, TOP + 0.5, 16.2], fov: 50, set: 's3' }).key(W('But') + 6, { pos: [-6.1, TOP + 1.3, 18.8], look: [0, TOP + 0.5, 16.45], fov: 48 }).key(SH[4], { pos: [-5.0, TOP + 1.0, 19.2], look: [0, TOP + 0.38, 16.75], fov: 45 })
  .dissolve(8, { pos: [0.5, 1.5, 7.6], look: [0.05, 1.8, 0], fov: 41, set: 's4' }).key(F - 1, { pos: [-0.1, 1.6, 6.3], look: [0.02, 1.78, 0], fov: 41 });

export const plan = {
  world: 'painted', frames: F, camera: cam, captions: caps, payoff: SH[4], sets: Object.fromEntries(SH.map((_, i) => ['s' + i, new THREE.Group()])),
  async build(ctx) {
    const photo = await createPhoto(ctx, { background: '#a9dcff', aperture: 0.004 }), light = createLight(ctx); plan.render = photo.render;
    const places = [town, lavaRun, finish].map((make) => { const g = new THREE.Group(); ctx.scene.add(g); return { g, tick: make(g) }; });
    const [max, rex, zoe] = [MAX, REX, ZOE].map((look) => createBuddy(ctx.scene, look)); for (const b of [max, rex, zoe]) photo.focusOn(b.head);

    const shots = {
      s0(f, t) { const down = smooth(ramp(f, 4, 34)), ha = Math.sin(t * 15) * 0.05;
        max.pose({ ...idle(t), at: [-0.2, 0.06, 0.6], yaw: 0.12, spine: [0.10 * down, 0, 0], head: [0.2 * down, 0.05, 0.04], face: 'sad', look: [0.2, 0.55 * down], blink: blinks(f, 1), tear: ramp(f, 40, 95) });
        rex.pose({ ...idle(t, 1), at: [0.92, 0.06, -1.5], yaw: -0.5, hip: [0.1 + ha, 0, 0], spine: [0.12 + ha, 0, 0], head: [-0.22 - ha, 0, 0.08], armR: [1.45 + ha, 0.05, 0.1, 0], armL: [0.75, 0.05, 1.5, 0.7], face: 'laugh' });
        zoe.pose({ ...idle(t, 2), at: [-1.3, 0.06, -1.9], yaw: 0.55, spine: [0.1 - ha, 0, 0], head: [-0.14 + ha, 0, -0.08], armL: [1.9, 0.05, 2.1, 0.5], armR: [0.8, 0.05, 1.6, 0.7], face: 'laugh' }); },
      s1(f) { max.pose(runner(maxZ(f), { face: 'brave' })); rex.pose(runner(rexZ(f), { face: 'smug' })); },
      s2(f) { const slip = W('slipped') - 8, z = Math.min(16.5, 13.4 + (f - SH[2]) * 0.182), u = ramp(f, slip, slip + 13), fall = u * u;
        if (u <= 0) return void rex.pose({ ...runner(z), at: [0, TOP, z], face: 'wow' });
        const kick = Math.sin((f - slip) * 0.42) * 0.3 * smooth(ramp(f, slip + 10, slip + 18)), hang = { at: [0, TOP - HANG, EDGE + 0.42], yaw: Math.PI, hip: [-0.05, kick * 0.3, kick * 0.2], head: [-0.25, 0, 0], armL: [2.9, 0.1, 0.1, 0], armR: [2.9, 0.1, 0.1, 0], legL: [0.25 + kick, 0.08, 0.5], legR: [0.25 - kick, 0.08, 0.7], flat: false, face: 'scared' };
        rex.pose({ ...mixPose({ ...JUMP, at: [0, TOP, z], yaw: 0, face: 'scared' }, hang, u), at: [0, TOP - HANG * fall, z + (hang.at[2] - z) * smooth(u * 1.6)], yaw: Math.PI * smooth(u), face: 'scared', look: [0, -0.5], flat: false });
        if (u > 0.85) for (const i of [0, 1]) rex.touch(i, V(i ? 0.45 : -0.45, TOP + 0.12, EDGE - 0.22)); },
      s3(f, t) { const arrive = W('But'), z = 15.75 - Math.max(0, arrive - f) * 0.15, k = smooth(ramp(f, arrive, arrive + 7)), down = smooth(ramp(f, arrive + 8, arrive + 22)), grab = smooth(ramp(f, arrive + 18, arrive + 29)), kick = Math.sin(t * 7) * 0.22 * (1 - grab * 0.7);
        const stand = { hip: [-0.05, 0, 0], head: [0.25, 0, 0], armL: [0.5, 0.35, 0.7, 0], armR: [0.5, 0.35, 0.7, 0], legL: [0.12, 0.05, 0], legR: [-0.12, 0.05, 0.05] }, kneel = { hip: [0.55, 0, 0], spine: [0.35, 0, 0], head: [-0.1, 0, 0], armL: [0.75, 0.2, 0.7, 0], armR: [1.2, 0.05, 0.3, 0], legL: [1.66, 0.08, 1.11], legR: [0.45, 0.05, 1.75] };
        max.pose({ ...mixPose(mixPose(runner(z), stand, k), kneel, down), at: [0, TOP, z], face: down > 0.5 ? 'brave' : f > arrive ? 'wow' : 'brave', look: [0, 0.5 * k], flat: f > arrive ? [true, down < 0.3] : false });
        rex.pose({ at: [0, TOP - HANG, EDGE + 0.42], yaw: Math.PI, hip: [-0.05, 0, kick * 0.2], head: [-0.3, 0, 0], armL: [2.9, 0.1, 0.1, 0], armR: [2.9, 0.1, 0.1, 0], legL: [0.25 + kick, 0.08, 0.5], legR: [0.25 - kick, 0.08, 0.7], flat: false, face: grab > 0.8 ? 'wow' : 'scared', look: [0, -0.5] });
        const meet = V(-0.5, TOP + 0.62, EDGE + 0.02); rex.touch(1, V(0.45, TOP + 0.12, EDGE - 0.22)).touch(0, V(-0.45, TOP + 0.12, EDGE - 0.22).lerp(meet.clone().add(V(0, -0.1, 0.09)), grab)); if (grab > 0) max.touch(1, max.hand(1).lerp(meet.clone().add(V(0, 0.09, -0.08)), grab)); },
      s4(f, t) { const up = smooth(ramp(f, SH[4] + 10, SH[4] + 24)), hop = Math.abs(Math.sin(t * 6.5)), top = V(0.5, 1.1 + 1.5 * up, 0.25);
        max.pose({ ...idle(t), at: [-0.3, 0.08, 0], yaw: 0.05, head: [-0.05, 0.12, 0.05], face: up > 0.6 ? 'laugh' : 'happy', look: [0.2, -0.1], blink: blinks(f, 2) }).touch(0, top);
        rex.pose({ ...idle(t, 1), at: [1.3, 0.08, -0.1], yaw: -0.25, head: [-0.05, -0.2, 0], armL: [0.3, 0.2, 0.9, 0], face: 'happy', look: [-0.5, 0], blink: blinks(f, 4) }).touch(1, top.clone().add(V(0.16, -0.24, 0.02)));
        zoe.pose({ ...idle(t, 2), at: [-1.45, 0.08, -0.85], yaw: 0.35, lift: 0.24 * hop, armL: [2.7, 0.35, 0.35 + 0.3 * hop, 0], armR: [2.7, 0.45, 0.35 + 0.3 * hop, 0], legL: [0.15, 0.05, 0.4 * (1 - hop)], legR: [0.15, 0.05, 0.4 * (1 - hop)], face: 'laugh', flat: hop < 0.15 }); } };
    return [{ update(t, f, camera, set) { const i = Number(set[1]), place = places[i === 0 ? 0 : i === 4 ? 2 : 1]; for (const p of places) p.g.visible = p === place; place.tick?.(t);
      zoe.root.visible = i === 0 || i === 4; max.root.visible = i !== 2; shots[set](f, t);
      light(i === 0 ? 'day' : i === 4 ? 'dusk' : 'lava', photo, i === 1 ? [0, TOP, maxZ(f) + 3] : i === 2 || i === 3 ? [0, TOP, 16] : [0, 1, 0]); } }, photo];
  } };
