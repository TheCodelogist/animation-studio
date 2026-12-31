# Problems and answers

## The app does not start

**macOS says the file cannot be opened or checked.**
Go to **System Settings → Privacy & Security**, scroll down, click **Open Anyway** and start it again.

**Windows shows "Windows protected your PC".**
Click **More info → Run anyway**.

**A different program opens at the address.**
That program uses port 4800. Close it and start Animation Studio again.

**The browser part fails on Linux.**
The app can install the system libraries on Ubuntu and Debian only. On other systems, install Chrome or the libraries for Chromium with your package manager.

## The agent

**It says "No AI agent found", although I just installed one.**
Close the window of the app and start it again. Programs only see a new command after a restart.

**The agent is found but not ready.**
Open a terminal, run `claude`, `codex` or `agy`, and sign in. Then press **Check again** in [**Settings**](/screens/settings).

**A job stops because my plan is used up.**
Wait until your plan resets, or choose another agent in **Settings**. The steps that were finished are kept.

**The agent changed something I didn't ask for.**
Press **Undo**. Then try again with one wish per message, and mark the place on the picture.

## The picture

**The scene is slow in the editor.**
The preview draws as fast as your graphics card can. The render draws every frame completely, so the video is smooth even if the preview isn't.

**The scene stays black.**
Your browser needs WebGL 2. Turn on hardware acceleration in its settings, or use a current version of Chrome, Edge, Firefox or Safari.

**Text or fonts look a little different on another computer.**
If a font is missing, the app uses a free one that looks similar.

## The sound

**Nobody speaks.**
The narrator needs an ElevenLabs key. Add one in **Settings** and press **Make voice again**.

**An effect comes too late.**
Drag it on the **Effects** lane, or move by single frames with the arrow keys and paste a copy at the red line.

## General questions

**Can I use the videos commercially?**
Yes, they are yours. Check the terms of your agent, of ElevenLabs and of any music you add.

**In which languages can the narrator speak?**
The writing process and its checks are made for English. You can paste a script in another language, but the captions and checks aren't tested for it.

**Can several people use one installation?**
No. The app has no accounts. Everyone installs their own copy.

**Can it post to YouTube or Instagram?**
No. It gives you the file and you upload it yourself.

**Does it work without the internet?**
Editing by hand, the offline sounds and rendering do. The agent and the narrator need a connection.

## Still stuck?

Open an [issue](https://github.com/TheCodelogist/animation-studio/issues) and say which system you use, what you did and what the window of the app shows. Please remove keys and private paths first.
