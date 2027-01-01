# Privacy and safety

## What leaves your computer

Your projects stay on your disk. Three services can receive something, and only when you use them:

|               | Receives                                                                              |
| ------------- | ------------------------------------------------------------------------------------- |
| Your AI agent | The topic, the script, the scene code and the pictures you add                        |
| ElevenLabs    | The text to be read, and descriptions of sounds if you choose it for music or effects |
| Openverse     | Search words, if you choose it for music or effects                                   |

You can choose your agent and sound source in [**Settings**](/screens/settings).

The app doesn't collect statistics and doesn't contact us.

## Keep it on your own computer

The app is made for one person on one computer. It only answers at `127.0.0.1` and has no log-in. **Don't put it on the internet**, not behind a tunnel or a proxy either. Anyone who can open it can use your AI account and delete your videos.

## What an agent may do

An agent that writes code should have limits. These are the ones in the app:

- While they build or change a scene, Codex and Antigravity work in a temporary copy of that one video. Claude works in the folder of the video with its own tool permissions.
- The app only accepts changes to the scene files, the narration and the edit request. It reverts everything else and tells you what it skipped. Unsafe changes or a failed restore still stop the job.
- The scene runs in a sandboxed frame and cannot reach the app.

::: warning The limit of these checks
An agent can still _read_ other files on your disk. If that worries you, run the app under a separate user account.
:::

## Your rights

- **The videos are yours.** The licence of the app covers its code and not what you make with it. You can sell your videos.
- **The app is free software** under the GNU AGPL-3.0. If you change it and offer it to others over a network, you have to give those users your source code under the same licence.
- **Fonts, 3D people and other parts by third parties** are listed in [THIRD_PARTY.md](https://github.com/TheCodelogist/animation-studio/blob/main/THIRD_PARTY.md). All of them allow commercial use.

This is a summary. The [licence text](https://github.com/TheCodelogist/animation-studio/blob/main/LICENSE) is what counts.

## Found a security problem?

Please report it privately with **Security → Report a vulnerability** in the [repository](https://github.com/TheCodelogist/animation-studio/security).
