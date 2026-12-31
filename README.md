# Animation Studio

[![CI](https://github.com/TheCodelogist/animation-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/TheCodelogist/animation-studio/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

Turn a topic or your own text into a narrated 3D animation, on your own computer, with the AI agent you already use.

- **It writes code, not pixels.** Claude Code, Codex or Gemini researches the topic, writes the script and builds a real **three.js** scene. You can change everything afterwards.
- **An editor, not a prompt box.** Move the camera, mark a spot, send a screenshot to the agent, change one sentence. Camera moves and the agent's changes can be undone.
- **30 styles** from clay to X-ray, or your own from reference pictures.
- **15 seconds to 1 hour**, wide or vertical, in 1080p or 4K.
- **Local.** No account with us and no upload to us. Your agent and, if you want a narrator, ElevenLabs are the services it talks to; music from Openverse is optional.

![The editor: the steps on the left, the live scene in the middle, the chat on the right, the timeline below](.github/screenshots/editor.jpg)

![The samples that come with the app](.github/screenshots/samples.jpg)

## Install

Works on macOS, Windows 10/11 and Linux. No Docker needed. You install a few things once; the start file does the rest.

**1. Node.js and Python 3**

| | Node.js 22.13 or newer | Python 3 |
|---|---|---|
| macOS | LTS installer from [nodejs.org](https://nodejs.org) | The start file offers it when it is missing: click **Install** |
| Windows | LTS installer from [nodejs.org](https://nodejs.org) | Installer from [python.org](https://www.python.org/downloads/): tick **Add python.exe to PATH** |
| Linux | [nodejs.org](https://nodejs.org/en/download) or your package manager | Usually there already, else `sudo apt install python3` |

**2. An AI agent**, to make your own animations. Only want to open and render the samples? Skip this step, you can add one later. One is enough; with more you can switch between them. Paste the command into a terminal (macOS: **Terminal**, Windows: **PowerShell**), then run the agent once and sign in with your own account.

| Agent | macOS, Linux | Windows | Sign in |
|---|---|---|---|
| Claude Code | `curl -fsSL https://claude.ai/install.sh \| bash` | `irm https://claude.ai/install.ps1 \| iex` | `claude` |
| Codex CLI | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` | `irm https://chatgpt.com/codex/install.ps1 \| iex` | `codex` |
| Antigravity CLI (Gemini) | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` | `irm https://antigravity.google/cli/install.ps1 \| iex` | `agy` |

On Windows use these commands, not `npm install -g`: the app needs the `.exe` they install.

**3. This project.** On GitHub choose **Code → Download ZIP** and unpack it, or:

```bash
git clone https://github.com/TheCodelogist/animation-studio.git
```

## Start

| | |
|---|---|
| macOS | Double-click **`StartOnMac.command`** |
| Windows | Double-click **`StartOnWindows.bat`** |
| Linux | `bash StartOnLinux.sh` in a terminal |

The first start installs everything else (packages, ffmpeg, a browser for rendering) and takes a few minutes. Then the app opens at http://127.0.0.1:4800. Keep the window open while you work; close it to stop the app. Next time, start it the same way.

**First steps**

1. Open **Settings → AI agents** and pick your default agent. Claude Code is the initial default.
   Each tab has separate model and reasoning effort choices for scripts and animations.
   With **Auto**, the app picks the effort per request and step for every agent.
2. For a narrator, enter your own ElevenLabs API key in **Settings**. Without a key, videos have captions and sound effects but no voice.

**Update:** download the new version (or `git pull`) and start it again; it installs what changed. Your videos are in `projects/`, your settings in `data/` and `settings.local.json`: with a new ZIP, copy these into the new folder. The app copies its database to `data/backup/` once a day and keeps the last 7.

**If it does not start**

- **macOS says the file cannot be opened or checked:** open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**, then start it again.
- **Windows shows “Windows protected your PC”:** click **More info → Run anyway**.
- **“No AI agent found”** right after installing one: close the window and start again.
- **Another program opens at the address:** it uses port 4800. Close it and start again.
- **Linux, the browser component fails:** the system libraries install by themselves on Ubuntu and Debian only. Elsewhere install Chrome or Chromium's libraries with your package manager.

## Usage

New here? Open **Samples** in the sidebar, pick one and press **Render**: you get an MP4 with captions and sound effects, without an AI agent or a key. Yours are under **Animations**.

1. **New animation**: title, topic, length. Let your default agent write the script or paste your own text.
   Pick a style **or don't**: you can write style/editing notes and upload **style reference images**.
2. Steps on the left of the editor: **Script → Voice → 3D scene**.
3. The scene is live in the middle. **Camera angle**: drag with the mouse (right-click/Shift: pan, wheel: zoom), then
   **Use this angle**. Drag the blue bar on the timeline to change how long that angle holds.
4. In the **editor chat**, choose the agent, model and effort for that message. Describe the change and attach a screenshot or photo.
5. **Undo / Redo** (⌘Z / ⇧⌘Z) undoes both camera changes and chat edits. **Save** (⌘S)
   writes the camera edits to disk.
6. **Render** makes the saved version into `output.mp4`. If the app closes, it goes on from the last frame next time; **Stop** in the progress window ends it and keeps the last finished video. If only the
   sound changed, the picture is kept and the render takes seconds.
   **Download** then saves the video in 1080p or 4K. A size you have not rendered yet opens Render. **Project files (ZIP)** packs a video without captions, separate audio tracks, subtitles and the scene code for other programs.
7. **File cleanup** tab: pick a video and delete its 1080p video, its 4K video or the whole animation. The single
   frames of a render are deleted by themselves when it is done. Without the video, the script, voice, scene code and
   camera settings are still there, and **Render** makes it again.

## Brand kit and styles

**Brand kit.** Under **Settings → Brand kit** give your name, a short description, your colours and your logo. Every new scene uses them.

**Your own styles.** **Styles** in the sidebar shows the 30 styles that come with the app and the ones you saved. Save a finished video as a style, or write one yourself.

**No log-in.** The app is for one person and answers only on this computer. Do not put it on the internet: whoever opens it can use your AI account and your ElevenLabs credits, and delete your videos.

**Posting.** The app makes the MP4; you post it yourself. Say that it was made with AI where the platform asks for it. If the music needs a credit, the editor shows the line to copy into the description.

## Development

```bash
npm install
npx playwright install chromium
npm run dev
```

| Command | |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm run format` | ESLint, TypeScript (strict), Prettier |
| `npm test` | the tests; they use stand-ins for the agents and spend nothing |
| `npm run check:render` | renders a short video with sound |

The folders are listed in [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

[GNU AGPL-3.0](LICENSE). In short:

- You can use, study, change and share this app for free, including for your own commercial videos.
- If you change it and let other people use it over a network (for example as a hosted / SaaS service), you must offer those users the complete source code of your changed version under the same licence.
- Videos you make with the app are yours; the licence covers the app's code, not what it produces.

The 3D people (`kit/people.js`) are Microsoft Rocketbox avatars (MIT, see [kit/people/LICENSE.md](kit/people/LICENSE.md)). If the model files are missing, the app downloads them by itself from this repository the first time a video needs them (up to 57 MB, once); if it cannot be reached, from [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs). The wood, plaster, tile and light scans in `kit/photo/` are from Poly Haven (CC0).

**Contributing:** see [CONTRIBUTING.md](.github/CONTRIBUTING.md). The rights to a contribution go to the project owner ([CLA.md](.github/CLA.md)), so contributors cannot claim the code later.

All parts made by others are listed in [THIRD_PARTY.md](THIRD_PARTY.md). Dependencies come with their own licenses (e.g. the install downloads ffmpeg, a separate GPL program; it is not included in the repo). The repo contains no recordings: the sound effects are made by code. Voices come from your own ElevenLabs account, under its terms.
