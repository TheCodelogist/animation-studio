# Security

Please don't report security problems in a public issue. Use **Security → Report a vulnerability** in this repository instead, and tell us what happens, how to reproduce it and which version you are using. Only the latest version gets fixes.

## Where the app may run

Animation Studio is made for one person on one computer. It only answers on `127.0.0.1` and has no log-in. Don't put it on the internet or behind a tunnel or proxy, because anyone who can reach it can use your AI accounts and delete your videos.

## What an agent may do

While they build or change a scene, Codex and Antigravity work in a temporary copy of that one video. Claude works in the video's own folder with its own tool permissions. In both cases the app only accepts changes to the scene files, the narration and the edit request. It reverts anything else and marks the job as failed.

The scene itself runs in a sandboxed frame and cannot reach the app.

These checks have a limit: an agent can still read other files on your disk. If that worries you, run the app under a separate user account.

`npm run check:codex-jail` tests the protection with one small, real Codex call.
