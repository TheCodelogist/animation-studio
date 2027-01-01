# Animation Studio

[![CI](https://github.com/TheCodelogist/animation-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/TheCodelogist/animation-studio/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

Animation Studio turns a topic, or a text you wrote yourself, into a narrated 3D animation. It runs on your own computer and uses the AI agent you already have: Claude Code, Codex or Antigravity.

The agent doesn't generate video. It writes a [three.js](https://threejs.org) scene, and the app renders that scene to an MP4. Since the result is code, you can still change any part of it later: move a camera, rewrite one sentence, or ask for a different colour in a single shot.

![The editor, with the steps on the left, the live scene in the middle, the chat on the right and the timeline below](website/public/shots/editor.jpg)

- 32 styles, from clay to X-ray. You can also describe your own or upload reference pictures.
- Videos from 15 seconds to 1 hour, wide or vertical, in 1080p or 4K.
- An editor with a timeline, camera angles, captions, music, sound effects and a chat with the agent.
- 32 finished samples that you can open and render without an agent.

![The samples that come with the app](website/public/shots/samples.jpg)

The [website](https://thecodelogist.github.io/animation-studio/) has a step-by-step guide and lets you run the samples in your browser.

## Example

<a href="https://www.youtube.com/shorts/-DXV9UDc6FQ"><img src="website/public/shots/example.jpg" width="240" alt="A bee unrolls its tongue around a drop of nectar. Click to watch the video on YouTube."></a>

[**How do bees turn flower nectar into sugary honey?**](https://www.youtube.com/shorts/-DXV9UDc6FQ) (YouTube, 45 seconds)

This video was made with Animation Studio. It started with nothing more than that question. No ready-made style was used: the look came from a short description, "sculpted bees, translucent nectar and finely textured wax".

## How it works

1. **Script.** The agent researches the topic and writes the narration. You can edit it or paste your own.
2. **Voice.** ElevenLabs reads the text. Without a key you get captions and sound effects, but no narrator.
3. **Scene.** The agent writes the 3D scene to match the timing of the words, opens it in a browser and corrects what looks wrong.
4. **Render.** A hidden browser draws every frame, and ffmpeg joins the frames with the sound.

A one-minute video takes roughly 25 minutes from topic to MP4. Most of that is the agent working on the scene. Longer videos and 4K take longer.

### What it costs

The app is free. The agent counts against your own Claude, ChatGPT or Google plan, and building a scene is a big job, so expect it to use a noticeable part of a small plan. The narrator uses your ElevenLabs credits, and ElevenLabs asks for a paid plan if you publish commercially. Editing by hand and rendering cost nothing.

### What leaves your computer

Your projects stay on your disk and there is no account to create. The app sends your topic, text and pictures to the agent you chose, and the narration to ElevenLabs if you use it. If you pick Openverse for music or sound effects, it also searches there.

## Install

If you already use Claude Code, Codex or Antigravity, open it in an empty folder and paste this:

```text
Install this app for me and open it: https://github.com/TheCodelogist/animation-studio
```

Your agent may ask for permission. This was tested with Codex on a Mac that already had Node.js and Python.

Next time, double-click the start file. On Linux, run `bash StartOnLinux.sh`.

**To install it yourself**, follow the steps below. You need macOS, Windows 10/11 or Linux.

### 1. Node.js and Python 3

|         | Node.js 22.13 or newer                                               | Python 3                                                                                         |
| ------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| macOS   | LTS installer from [nodejs.org](https://nodejs.org)                  | If it is missing, the start file offers to install it. Click **Install**.                        |
| Windows | LTS installer from [nodejs.org](https://nodejs.org)                  | Installer from [python.org](https://www.python.org/downloads/). Tick **Add python.exe to PATH**. |
| Linux   | [nodejs.org](https://nodejs.org/en/download) or your package manager | Usually already there. If not: `sudo apt install python3`                                        |

### 2. An AI agent

You need one of these to make your own animations. If you only want to try the samples, skip this step and come back later.

Paste the command into a terminal (**Terminal** on macOS, **PowerShell** on Windows). Then run the agent once and sign in with your own account.

| Agent                    | macOS, Linux                                                   | Windows                                                 | Sign in  |
| ------------------------ | -------------------------------------------------------------- | ------------------------------------------------------- | -------- |
| Claude Code              | `curl -fsSL https://claude.ai/install.sh \| bash`              | `irm https://claude.ai/install.ps1 \| iex`              | `claude` |
| Codex CLI                | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh`        | `irm https://chatgpt.com/codex/install.ps1 \| iex`      | `codex`  |
| Google Antigravity CLI   | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` | `irm https://antigravity.google/cli/install.ps1 \| iex` | `agy`    |

On Windows, please use these commands and not `npm install -g`. The app needs the `.exe` that they install.

### 3. Animation Studio

On GitHub choose **Code → Download ZIP** and unpack it, or clone it:

```bash
git clone https://github.com/TheCodelogist/animation-studio.git
```

## Start

|         |                                          |
| ------- | ---------------------------------------- |
| macOS   | Double-click `StartOnMac.command`        |
| Windows | Double-click `StartOnWindows.bat`        |
| Linux   | Run `bash StartOnLinux.sh` in a terminal |

The first start downloads the packages, ffmpeg and a browser for rendering. Then the app opens at http://127.0.0.1:4800. Leave the window open while you work and close it when you are done.

To see a result right away, open **Samples**, pick one and press **Render**.

For your own videos, choose your agent under **Settings → AI agents**. Claude Code is selected at first. If you want a narrator, add your [ElevenLabs API key](website/guide/sound.md#the-narrator) in **Settings** too.

### If it does not start

- **macOS says the file cannot be opened or checked.** Go to **System Settings → Privacy & Security**, scroll down, click **Open Anyway** and start it again.
- **Windows shows "Windows protected your PC".** Click **More info → Run anyway**.
- **It says "No AI agent found" although you just installed one.** Close the window and start again.
- **A different program opens at the address.** That program is using port 4800. Close it and start again.
- **The browser part fails on Linux.** The app can install the system libraries only on Ubuntu and Debian. On other systems, install Chrome or the libraries for Chromium with your package manager.

### Update

Download the new version, or run `git pull`, and start the app as usual. If you downloaded a new ZIP, first copy `projects/`, `data/` and `settings.local.json` from the old folder into the new one. That is where your videos and settings are.

The app also backs up its database to `data/backup/` once a day and keeps the last seven copies.

## Using the editor

**Create a video.** Open **Create Animation**, enter a title, a topic and a length, and let the agent write the script or paste your own. Then pick a style, or describe the look you want and add reference pictures.

**Change the camera.** Click **Camera angle** and drag in the scene. Hold Shift or use the right mouse button to pan, and use the wheel to zoom. **Use this angle** adds it to the timeline, where you can drag the blue bar to change how long it stays.

**Ask for a change.** Describe it in the chat. It helps to attach a screenshot or to mark the spot in the scene. You can choose a different agent or model for each message.

**Undo and save.** Undo (⌘Z) covers your camera changes and the agent's edits. Save (⌘S) stores the camera changes.

**Render.** The app draws the video and saves it as `output.mp4`. If the app closes halfway, the render continues where it stopped. If only the sound changed, a new render takes seconds.

**Download.** Get the video in 1080p or 4K, or choose **Project files (ZIP)** for a version without captions, separate audio tracks, subtitles and the scene code.

**Free some space.** **File cleanup** deletes rendered videos you no longer need. The project itself stays, so you can render it again at any time.

Under **Settings → Brand kit** you can add your name, colours and logo, and new scenes will use them. If you like the look of a finished video, save it as a style and use it again.

The app doesn't post anything for you. When you publish a video, tell people it was made with AI where the platform asks for it. If the music needs a credit, the editor shows the line to copy.

## Keep it on your own computer

There is no log-in, because the app only answers on the computer it runs on. Please don't put it on the internet: anyone who can open it can use your AI account and your ElevenLabs credits, and can delete your videos. [SECURITY.md](.github/SECURITY.md) explains what the agents are allowed to touch.

## Development

```bash
npm install
npx playwright install chromium
npm run dev
```

| Command                                               | What it does                                                |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| `npm run lint`, `npm run typecheck`, `npm run format` | ESLint, TypeScript in strict mode, Prettier                 |
| `npm test`                                            | Runs the tests. They use fake agents, so they cost nothing. |
| `npm run check:render`                                | Renders a short video with sound                            |

[CONTRIBUTING.md](.github/CONTRIBUTING.md) describes the folders and how to send a change. Contributors assign the rights to their contribution to the project owner, as set out in [CLA.md](.github/CLA.md).

## Support

[Report a bug](https://github.com/TheCodelogist/animation-studio/issues/new?template=bug_report.yml) or [request a feature](https://github.com/TheCodelogist/animation-studio/issues/new?template=feature_request.yml).

Animation Studio is free. If it saved you time, you can [buy me a coffee](https://buymeacoffee.com/thecodelogist). A star helps too.

## Licence

Animation Studio is released under the [GNU AGPL-3.0](LICENSE). In short:

- You can use, change and share it for free, also for commercial videos.
- If you change it and offer it to others over a network, for example as a hosted service, you have to give those users the source code of your version under the same licence.
- The videos you make are yours. The licence covers the app, not what you create with it.

This summary doesn't replace the licence text. Everything in the app that comes from others is listed in [THIRD_PARTY.md](THIRD_PARTY.md).
