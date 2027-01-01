# How it works

Most AI video tools generate pixels. Animation Studio has an AI agent write a **3D scene**, and then films that scene. You can open the result, change one thing in it and film it again.

## The four steps

1. **Script.** The agent researches your topic and writes the narration, one sentence per line. If you paste your own script, this step is skipped.
2. **Voice.** ElevenLabs reads the script, and the app stores when each word is spoken. Without a key, the app estimates that timing and the video has captions but no narrator.
3. **Scene.** The agent writes the scene in [three.js](https://threejs.org): the objects, the light, the movement and the camera. It knows the word timing, so the kettle clicks when the narrator says "clicks". It opens the scene in a browser, looks at pictures of it and corrects what looks wrong.
4. **Render.** A hidden browser draws the scene frame by frame, 30 frames for every second. The free program ffmpeg joins the frames and the sound into an MP4.

You [approve the script and the look](/screens/create#review-and-look) between steps 1 and 2. Writing a script uses your agent's plan.

## Who does what

|                                                              | Does                                                         | Runs                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------ | --------------------------------------------------- |
| **Animation Studio**                                         | The editor, the checks, the sound mix and the render         | On your computer                                    |
| **Your AI agent** (Claude Code, Codex or Antigravity) | Research, script, scenes and changes                         | Its app on your computer, its model at the provider |
| **ElevenLabs** (optional)                                    | The narrator, and music or effects if you choose it for them | At ElevenLabs                                       |

The app has no AI of its own and no server. It uses the agent you have signed in to, with the plan you already pay for.

## What this is good at

- Explaining how something works, why something happened, or how big something is
- Short vertical videos and wide ones up to an hour
- A series that should look the same every time
- Things nobody can film: the inside of a lock, a black hole, a battle 2,200 years ago

It isn't made for footage of real people or places. For that, a camera or a video model is the better tool.

**Next:** [install the app](./install) or [see how a first video is made](./first-video).
