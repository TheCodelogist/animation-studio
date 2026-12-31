# Painted Cartoon Hosts

Flat 2D ball-head cartoon characters act in a painted 3D set. This guide has the rules of the look and the calls you need.
`example/` is a finished scene in this style: read it first. The comment at the top of each file in `kit/` lists all its options.

## 1. The look

- **Two colours per surface.** Give every surface a lit colour and a shade colour. The shade is never grey and never black:
  it moves toward indigo, plum or crimson (`shadeOf(lit)`; `paint.js` throws on a grey shade).
- **One colour family plus one accent** per set. The accent marks the thing the story is about.
- **Shadows are hard and have a hue.** One sun, 30-50 degrees off the view axis, so the subject and the faces turned to the
  camera are lit. Shade is an accent: a wall return, a cast shadow.
- **Distance** goes toward the haze colour. The sky is a vertical gradient, lighter at the horizon.
- **Night** is indigo and readable, with small warm pools at the lamps.
- **Flat characters**: white ball head with a dark plum ink outline, stroke limbs, flat clothes. They wear colours the set
  does not have.
- At least two lighting states or places in a video of 45 s or more.

Do not use full-frame bloom, blur or grain, neutral grey metal, or ink outlines on everything.

## 2. Camera

- Stay in few, connected places and link the beats with smooth moves: push, pan, crane, orbit, a fly through a door.
- **No hard cuts.** A change of place or time is a short dissolve on a moving camera (12 frames), started on the first word
  of a sentence. Match the subject across it when both shots show it.
- Moves ease in and out. Something acts in every frame; a hold is at most 1.6 s.
- A shot lasts 0.8-8 s, mostly 2-3 s. Alternate close shots (head 250-600 px) and wide ones (figure at least 80 px tall).
- Aim about 0.35 m below the head in close shots, so the caption does not cover the hands.
- Rare accents: a slow creep for a mood turn, a 14-frame rattle, a 1-2 frame kick on an impact.

```js
import { cameraPath } from 'kit/camera.js';
const camera = cameraPath({ pos: [1.6, 0.9, 6.2], look: [0, 1.45, 0], fov: 46, set: 'kitchen' })
  .pushIn(40, { target: [0, 1.45, 0], factor: 0.6 })                    // move until 60 % of the distance is left
  .orbit(30, { target: [0, 1.2, 0], deg: 40, rise: 0.3 })
  .drift(18, { by: [0.1, 0.02, 0] })                                    // use this instead of a hold
  .dissolve(12, { pos: [40.2, 1.3, 7.5], look: [40, 1.2, 0], fov: 46, set: 'cut' })
  .whip(12, { yaw: -80, roll: 6 }).craneUp(24, { rise: 4, back: 3 }).flyOut(45, { dist: 60, rise: 12 })
  .shake(B.clack, 14, 0.04).kick(B.slam, [0, 10]);                      // by frame, on a word
```

Every move takes `(frames, options)`; `target`, `look`, `fov`, `soft` and `roll` work on all of them. The frames must add up
to at least `plan.frames - 1`. The stage stops with a message on a jump, a rest of more than 48 frames or a turn over 14
degrees per frame. After a slow move, give a fast one `soft: 1`.

## 3. Beats and captions

Everything hangs on a spoken word: each pose, expression, camera move, effect and dissolve starts on the frame of its word.

```js
import { captionsFromWords, wordFrame } from 'kit/captions.js';
import { WORDS } from './words.js';
const caps = captionsFromWords(WORDS);          // 1-3 words per caption; caps.frames = length of the video
const B = { rock: wordFrame(caps, 'rock') };    // wordFrame(caps, 'rock', 1) = the 2nd "rock"
```

Pass `caps` as `plan.captions`. The kit draws them; do not move or restyle them, and keep faces and hands off their line.

## 4. Characters

```js
import { createCharacter, PRESETS, FAMILIES, speak, crowd } from 'kit/character.js';
const hero = createCharacter({
  outfit: { top: '#27b0a5', bottom: '#614f49', buttons: true, pockets: true },   // also suspenders, scarf, belt, stripes, tie, bowtie, apron, bib, jacket, collar, pattern
  hat: 'cap', hair: '#5f3e23', headSize: 0.55,                                   // head diameter in metres; the figure is about 3.1 heads tall
  sun: world.sunArray, shadow: '#2c3478',                                        // the painted world's sun and a hued shadow
});
hero.timeline([
  { f: 0, pos: [0, 0, 0], pose: 'stand', expr: 'focus', facing: 'right' },
  { f: B.bang, pose: 'startle', expr: 'shock', mark: 'sweat', ease: 2, pop: true },
  { f: B.walks, pose: 'walk' }, { f: B.walks + 60, pos: [-3, 0, 0] },            // about 0.75 m per 16-frame step cycle
]);
ctx.scene.add(hero.object);                                                      // and return hero among the modules
```

- **Keys**: `pose`, `expr`, `facing`, `prop`, `mark` and `visible` swap on frame `f`. `pos` and `scale` run between the keys
  that carry them (`move: 'smooth'` or `'snap'`). `ease` blends a pose over some frames, `pop` squashes the head for two.
- **Poses**: `stand akimbo idle crouch saw startle cower walk run point shrug lookUp sit handsOnHead wave bend leanIn lean
  kneel slump reachDown`, or your own object: `{ handR: [0.5, -0.3], elbowR: 1, footL: [-0.4, 0], turn: 0.6, lean: 0.1 }` in
  head units, y down, origin at the feet.
- **Expressions**: `neutral focus smug joy laugh grin smirk flinch shock worry angry rage sleepy blink`, or
  `[eyes, mouth, brow]`. They swap on one frame, never fade.
- **Marks**: `sweat blush steam breath`. One per strong emotion, on its word.
- **Hats**: `engineer cap beanie tophat guard bowler toque bicorne hardhat`. `PRESETS`: `engineer tycoon captain cook guard
  builder lady kid inmate`. `FAMILIES` are colour pairs for two opposing sides.
- **Acting**: a new pose or expression every 0.4-1 s while he is in the picture, with short blinks between them. A speaking
  character snaps once per caption: `...speak(caps, { from, to })`.
- **Standing on something that moves**: `hero.ride((frame) => [0, liftY(frame), 0])`.
- **Holding a 3D prop**: `carry(hero, object, { stops, legs })` and `hero.pin('R', fn)`. The hand is on the grip before the
  thing moves. Things never travel by themselves.
- The figure is a card that turns to the camera. Keep him 0.5 m clear of anything taller than his waist, and his feet on
  the floor. On a small raised surface use `shadow: false`.

## 5. The painted world

```js
import { paintWorld, signTexture } from 'kit/paint.js';
const world = paintWorld({ sun: { az: 150, el: 40 }, sky: { zenith: '#1f4fa8', horizon: '#9cc4f0' }, haze: { color: '#9dbcec' } });
scene.add(world.sky);
const wall = world.material({ lit: '#6fa8e8', detail: 'panels', soft: 0.45 });   // shade = shadeOf(lit) unless you pass one
world.shadowBox([0, 0.5, 0], [2, 1, 0.6]);                                       // what casts a shadow: centre, size
```

- `plan.world = 'painted'`; the sets are groups: `ctx.sets.kitchen = group`. Return `world` among the modules.
- **Metal** is three bands: a pale sky band on top, a coloured body, a deep underside (`metal: { sky, body, deep }`).
- **Glowing things** (lamps, windows, arrows of light) are `emissive: true`.
- **Emphasis**: `emphasize(material, { on, reach, wipe, ramp })` recolours the part the narrator talks about, on the verb.
- Everything is code: no image, model, font or video files. Every pixel is a function of the time: no `Math.random()`, no clock.

## 6. Telling the story

- Frame 0 shows the odd event large and readable on a phone.
- Numbers, names and adjectives are things in the set: a sign, a gauge, a coin beside the part. No split screens.
- Show the mechanism once, filling the frame, for 2.4-6 s. A cutaway place may leave the character out.
- Effects are events the viewer can read: a crown of water, a hot star with sparks, a plume (`kit/fx.js`).
- The biggest change comes with the last sentence. Keep it on screen for at least half a second after the last word.
