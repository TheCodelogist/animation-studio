# Inside a scene

This page is for people who know some JavaScript and want to understand or change the code the agent writes.

## The files

Each video is a folder in `projects/`. The scene is in `scene/`:

|                     |                                                      |
| ------------------- | ---------------------------------------------------- |
| `index.html`        | Loads the scene. You rarely touch it.                |
| `shotplan.js`       | The plan: length, camera, captions and what is built |
| `env.js` and others | The objects, split up the way the agent found useful |
| `words.js`          | Every spoken word with its start and end in seconds  |

## A complete scene

This is all it takes. A box jumps when the narrator says "world".

```js
import { cameraPath } from "kit/camera.js";
import { captionsFromWords, wordFrame } from "kit/captions.js";
import { WORDS } from "./words.js";

const captions = captionsFromWords(WORDS);
const frames = 120; // 4 seconds
const jump = wordFrame(captions, "world"); // the frame in which "world" is spoken

export const plan = {
  world: "painted",
  frames,
  captions,
  camera: cameraPath({ pos: [0, 1.2, 9], look: [0, 0.5, 0], fov: 40 }).key(frames - 1, {
    pos: [3, 2, 8],
    look: [0, 0.5, 0],
    fov: 36,
  }),

  build({ THREE, scene }) {
    scene.background = new THREE.Color("#f3e9d8");
    scene.add(new THREE.HemisphereLight("#ffffff", "#c9a27a", 3));
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.6, 1.6),
      new THREE.MeshStandardMaterial({ color: "#ff6a5e" }),
    );
    scene.add(box);

    return [
      {
        update(t, frame) {
          const p = Math.min(1, Math.max(0, (frame - jump) / 24));
          box.position.y = Math.sin(p * Math.PI) * 1.5;
          box.rotation.y = t * 0.6;
        },
      },
    ];
  },
};
```

## The one rule

**A frame may only depend on its own time.** `update(t, frame)` gets the time and sets every position from it. It never adds a little to the last position, and it never uses a clock or `Math.random()`.

That is why you can jump anywhere on the timeline, why the render continues after a crash, and why the MP4 matches the preview. If you need chance, use `rng(seed)` from `kit/surfaces.js`. It gives the same numbers every time.

## The camera

`cameraPath` starts with a position, a point to look at and a field of view. Each `.key(frame, …)` is a place the camera reaches at that frame, and the path between them is smooth. `.dissolve(frames, …)` fades to the next shot.

[Angles you set in the editor](/screens/editor#camera-angle) are not written into this file. They are stored separately and laid over the path, so the agent can rebuild the scene without losing them.

## The kit

`kit/` holds the building blocks that all scenes share. The comments at the top of each file explain how to use it.

|                                       |                                                                   |
| ------------------------------------- | ----------------------------------------------------------------- |
| `stage.js`                            | Sets up the renderer, runs the plan and draws the captions on top |
| `camera.js`, `captions.js`            | Camera paths and captions                                         |
| `lit.js`                              | A world with sun, shadows and sky, for `world: "lit"`             |
| `cinema.js`                           | Bloom, grain and depth of field for the cinematic styles          |
| `character.js`, `people.js`           | Drawn characters and realistic 3D people                          |
| `surfaces.js`, `photo.js`, `shiny.js` | Wood, fabric, metal, glass and photographed materials             |
| `fx.js`                               | Smoke, sparks, rain, light beams, explosions                      |
| `geomap.js`                           | Maps of the world with real borders                               |

## Sounds that follow the picture

A plan can name its events. The app reads them and places the effects:

```js
direction: {
  events: [
    { id: "turn-pencil", subject: "eraser", from: 77, to: 102, peak: 88,
      sound: { at: "peak", name: "soft wooden flick", seconds: 0.57 } },
  ],
},
```

`subject` is the name of the object that moves, and all numbers are frames.

## Try it yourself

The safest way to edit by hand is **Download → Project files (ZIP)**. The ZIP contains the scene, everything it loads and a small player that works without the app. Start a local web server in it, change `source/scene/shotplan.js` and reload the page.

The 32 folders in [`samples/`](https://github.com/TheCodelogist/animation-studio/tree/main/samples) are finished scenes to learn from. A short one is [How a dam makes electricity](https://github.com/TheCodelogist/animation-studio/tree/main/samples/how-a-dam-makes-electricity/scene).
