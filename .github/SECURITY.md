# Security

Please do not report security problems in a public issue. On GitHub open **Security → Report a vulnerability** in this
repository. Say what happens, how to repeat it and which version you use. Only the newest version gets fixes.

The app is made for your own computer: it answers only on `127.0.0.1` and has no log-in. Do not put it on the internet or
behind a tunnel or proxy: whoever reaches it can use your AI accounts and delete your videos.

**What an agent may do.** Building or changing a scene, Codex and Gemini work in a temporary copy of one video, Claude in the
video's folder under its own tool permissions. The app lets through only the scene files, the narration and the edit request,
puts back every other change and fails the job. The scene itself runs in a sandboxed frame without access to the app.
This is a guard, not a wall: an agent can still read files elsewhere on the disk. For stronger isolation run the app under a separate
user account. `npm run check:codex-jail` tests the guard with one real, small Codex call.
