# Block Buddies (calibrated)

Library: `styles/block-buddies/blocky.js` (import 'styles/block-buddies/blocky.js'). Example: `styles/block-buddies/example/`
(five shots: a sad hero while others laugh, a chase-camera run with a jump, a fall and a hang, a rescue, a finish at sunset).
Use `world: 'painted'`, `photo = await createPhoto(ctx, { aperture })` from `kit/photo.js`, `plan.render = photo.render`, then
`light = createLight(ctx)` and call `light('day' | 'dusk' | 'lava' | 'night', photo, [x, y, z])` every frame with the middle of the action.

## Rules
- STORY: people first. Short, simple drama a child follows on mute: someone is left out, laughed at or in danger, makes a choice, and it
  turns around. For an explainer, a buddy lives through the thing that is explained (is too small, too slow, falls, tries again).
- CAST: 2-4 buddies from `createBuddy(scene, look)`, each with one strong clothes colour and its own hair. Design your own looks:
  never copy a character, face, logo or name from an existing game or channel.
- FACE: black oval eyes, thin brows, small mouth. `face` changes on the word it belongs to (FACE_NAMES: calm happy laugh sad scared brave
  angry smug wow talk), `look` shifts the eyes, `mouth` puts another mouth on any face (a sad face that talks), `tear` runs a tear, `blinks(f, seed)` for blinking. At least one face close-up per story.
- ACTING: big and readable. `run(phase)` for running (phase = metres * 2.4, so the feet do not slide), `JUMP`, `idle(t, seed)`, and
  `mixPose(a, b, u)` between poses. Anticipate, then move fast, then hold.
- TOUCH: after `pose()`, `buddy.touch(0 | 1, worldPoint)` puts a hand exactly on something: an edge, a prop, another hand. Two hands
  that hold each other meet with their middles about 0.3 apart, so the blocks do not run into each other.
- FEET: `pose()` stands the lowest part of the legs on `at[1]`; `flat: false` in the air, `[true, false]` when one knee is on the floor.
- LOOK: a clean game picture: white sun, bright shadows, clear blue sky, flat plastic colours, crisp block edges (box radius 0.02 at most in the
  world; only heads, hair and hats are round). Everything stays sharp, near and far.
- SPACE: arms are as thick as legs, so a buddy is 1.7 m wide at scale 1. Neighbours stand at least 1.75 m apart (times their scale).
- WORLD: a bright game map from plain blocks: platforms, lava, towns, trees, arches. No studs, no realistic textures, no text
  except one sign that matters.
- SAD PLACES: `rain(scene)` returns a function to call every frame with (t, middle), with `night` and a brick or dark wall. A poor buddy wears
  `patch`; a rich one has gold and white. Contrast between the two in one picture carries the story.
- CAMERA: chase camera behind a runner (4-4.5 m back, 2.5 m up, fov 48), low and close for feelings (fov 34-38), from above for danger.
  Keep whole heads in the 9:16 frame and nothing important under the caption. Dissolve 8 frames on a sentence start.
- LENS: aperture 0.004, so the background stays sharp; call `photo.focusOn(buddy.head)` for everyone.
