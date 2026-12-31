# Thumbprint Clay (calibrated)

Library: `styles/clay-diorama/clay.js` (import 'styles/clay-diorama/clay.js'). Example: `styles/clay-diorama/example/`
(3 shots: a tabletop clay kitchen with a figure and a kettle, a close shot with clay steam, a see-through cutaway of the
kettle base). Use `plan.world = 'painted'` (a plain scene: the lights come from `lightDiorama()`).

## Rules
- MATERIAL: everything visible is `clay(color)` on `lumpy(geometry)`; no glossy plastic, no pure white or black.
  Metal parts are the only exception (a dull `MeshStandardMaterial` with metalness ~0.8).
- PALETTE: warm, slightly dusty colours (`PAL`); one or two accents per shot.
- SET: a tabletop miniature on `backdrop()` (a paper sweep: no horizon). Props are chunky and rounded; nothing thin.
- LIGHT: call `lightDiorama(ctx)` at the END of `build` (it turns on shadows for every mesh present then). One warm key
  from above-left, soft shadows, a cool fill.
- LENS: `plan.render = tiltShift(ctx, { focus, amount })` inside `build`; focus 0.4-0.5 keeps the subject sharp.
- MOTION: characters and props move on `stepped(t)` (12 fps, stop-motion). The camera stays smooth.
- FRAMING: in 9:16 the frame is narrow. Keep the hero prop 2-3 m from the camera so it fills about half the width.
  Never put the camera inside or right behind an object.
- CUTAWAY: make a shell see-through by setting `material.transparent = true` once in build and animating `opacity`.
