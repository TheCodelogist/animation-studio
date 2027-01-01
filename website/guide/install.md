# Install

If you already use Claude Code, Codex or Antigravity, open it in an empty folder and paste this:

```text
Install this app for me and open it: https://github.com/TheCodelogist/animation-studio
```

Your agent may ask for permission. This was tested with Codex on a Mac that already had Node.js and Python.

Next time, double-click the start file. On Linux, run `bash StartOnLinux.sh`.

**To install it yourself**, follow the steps below. You need macOS, Windows 10/11 or Linux, and about ten minutes, most of it for downloading.

## 1. Node.js and Python 3

::: code-group

```text [macOS]
Node.js 22.13 or newer: download the LTS installer from https://nodejs.org
Python 3: if it is missing, the start file offers to install it. Click Install.
```

```text [Windows]
Node.js 22.13 or newer: download the LTS installer from https://nodejs.org
Python 3: download the installer from https://python.org and tick "Add python.exe to PATH".
```

```bash [Linux]
# Node.js 22.13 or newer: from https://nodejs.org or your package manager
# Python 3 is usually there already. If not:
sudo apt install python3
```

:::

## 2. An AI agent

The agent writes the scripts and the scenes. You need **one** of these three. If you only want to try the samples, you can skip this step and come back later.

::: code-group

```bash [macOS and Linux]
# Claude Code. Sign in with: claude
curl -fsSL https://claude.ai/install.sh | bash

# Codex CLI. Sign in with: codex
curl -fsSL https://chatgpt.com/codex/install.sh | sh

# Google Antigravity CLI. Sign in with: agy
curl -fsSL https://antigravity.google/cli/install.sh | bash
```

```powershell [Windows PowerShell]
# Claude Code. Sign in with: claude
irm https://claude.ai/install.ps1 | iex

# Codex CLI. Sign in with: codex
irm https://chatgpt.com/codex/install.ps1 | iex

# Google Antigravity CLI. Sign in with: agy
irm https://antigravity.google/cli/install.ps1 | iex
```

:::

Run the agent once in the terminal and sign in with your own account.

::: warning On Windows
Use these commands and not `npm install -g`. The app needs the `.exe` that they install.
:::

## 3. Animation Studio

Open the [repository](https://github.com/TheCodelogist/animation-studio), choose **Code → Download ZIP** and unpack it. If you use git:

```bash
git clone https://github.com/TheCodelogist/animation-studio.git
```

## 4. Start it

|         |                                          |
| ------- | ---------------------------------------- |
| macOS   | Double-click `StartOnMac.command`        |
| Windows | Double-click `StartOnWindows.bat`        |
| Linux   | Run `bash StartOnLinux.sh` in a terminal |

The first start downloads the packages, ffmpeg and a browser for rendering. Then the app opens at `http://127.0.0.1:4800`. Leave the window open while you work, and close it when you are done.

If macOS or Windows warns you about the file, see [Problems and answers](./help#the-app-does-not-start).

## 5. Check that it works

1. Open [**Samples**](/screens/library) and pick an animation. It plays right away.
2. Press **Render** and then **Start**. After about a minute you have your first MP4.
3. Open [**Settings**](/screens/settings), choose your agent and press **Check again**. It should say **Ready**.

![The settings with the agent, its models and the test button](/shots/settings.jpg)

A narrator is optional. If you want one, paste an [ElevenLabs API key](/guide/sound#the-narrator) in **Settings** as well.

## Update

Run `git pull`, or download the new ZIP, and start the app as usual. With a new ZIP, first copy `projects/`, `data/` and `settings.local.json` from the old folder into the new one. That is where your videos and settings are.

**Next:** [make your first video](./first-video).
