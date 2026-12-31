// node --import tsx scripts/check-source-package.mjs
// Full export and playback check. Requires the same browser as Render.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const cwd = process.cwd(),
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "source-check-")));
try {
  for (const name of ["kit", "LICENSE"]) fs.cpSync(name, path.join(tmp, name), { recursive: true });
  fs.symlinkSync(path.join(cwd, "node_modules"), path.join(tmp, "node_modules"), "junction");
  process.chdir(tmp);
  process.env.APP_DB = path.join(tmp, "test.db");
  process.env.APP_SETTINGS = path.join(tmp, "config.json");
  const { exportPackage, downloadPackage } = await import("../src/lib/projects/sourcePackage.ts");
  const { writeStarter } = await import("../src/lib/scene/scene.ts");
  const { launch } = await import("../src/lib/scene/sceneBrowser.ts");
  const { ffmpegPath } = await import("../src/lib/core/ffmpeg.ts");
  const { saveProject, writeJSON, dir, runPy } = await import("../src/lib/core/server.ts");
  const p = {
    id: "example",
    style: "custom",
    created: "now",
    format: "long",
    seconds: 2,
    topic: "Example",
    title: "Example",
    captions: { on: true },
    sceneSession: "private-session",
    sfx: [{ id: "tap", file: "01.wav", t: 0.25, len: 0.4, off: 0.1 }],
    music: { file: "music.wav", duck: true },
  };
  saveProject(p);
  const d = dir(p.id);
  fs.mkdirSync(path.join(d, "scene"));
  fs.mkdirSync(path.join(d, "audio/sfx"), { recursive: true });
  const words = [
    { word: "Hello", start: 0, end: 0.5 },
    { word: "world", start: 0.6, end: 1.4 },
  ];
  writeJSON(path.join(d, "words.json"), words);
  fs.writeFileSync(path.join(d, "scene/words.js"), "export const WORDS = " + JSON.stringify(words));
  writeStarter(p);
  const ff = ffmpegPath();
  for (const [i, name] of ["voice.wav", "sfx/01.wav", "music.wav"].entries())
    execFileSync(ff, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=" + (220 + i * 200) + ":duration=1.4",
      path.join(d, "audio", name),
    ]);
  await exportPackage(p, "http://127.0.0.1:4800", console.log, console.log);
  fs.writeFileSync("source.zip", Buffer.from(await downloadPackage(p).arrayBuffer()));
  const unzip = await runPy(["-I", "-m", "zipfile", "-e", "source.zip", "unpacked"], tmp);
  assert.equal(unzip.code, 0, unzip.out);
  const video = fs.readdirSync("unpacked", { recursive: true }).find((f) => f.endsWith("video_clean.mp4"));
  const { stderr } = spawnSync(ff, ["-hide_banner", "-i", path.join("unpacked", video)], { encoding: "utf8" });
  assert.match(stderr, /yuv420p\(tv/, "the video has the colour range every player expects");
  const root = path.resolve("unpacked");
  assert.doesNotMatch(fs.readFileSync("unpacked/source/project.json", "utf8"), /private-session/);
  assert.equal(fs.readdirSync("unpacked/layers").filter((n) => n.endsWith(".png")).length, 4);
  const types = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".wav": "audio/wav" };
  const server = http.createServer((req, res) => {
    const file = path.resolve(root, "." + new URL(req.url, "http://localhost").pathname);
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile())
      return res.writeHead(404).end();
    res.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream");
    res.end(fs.readFileSync(file));
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  try {
    const host = "http://127.0.0.1:" + server.address().port;
    const browser = await launch();
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await page.route("**/*", (route) => {
        if (
          route
            .request()
            .url()
            .startsWith(host + "/")
        )
          return route.continue();
        errors.push(route.request().url());
        return route.abort();
      });
      await page.goto(host + "/player/index.html");
      // the sound has two seconds; a slow computer needs longer. The default too: loading the sound sets the speed back to it
      await page.evaluate("audio.defaultPlaybackRate = audio.playbackRate = 0.1");
      await page.getByRole("button", { name: "Play" }).click();
      // pressed inside the page: while a slow computer draws, a click from outside waits until the sound is over
      await page.waitForFunction(
        "audio.currentTime > 0.15 && +bar.value > 0 && toggle.textContent === 'Pause' && (toggle.click(), true)",
      );
      await page.locator("input").fill("1");
      assert.ok(await page.evaluate("audio.paused && audio.currentTime === 1 && scene.contentWindow.__edit.t === 1"));
      const standins = await page.evaluate("[...scene.contentWindow.FONT_STANDINS]"); // kit/fonts.js
      if (process.platform === "darwin") assert.deepEqual(standins, []);
      else assert.ok(standins.includes("Chalkboard SE")); // a font only a Mac has
      console.log("Fonts missing here, drawn with open ones: " + (standins.join(", ") || "none"));
      assert.deepEqual(errors, []);
      console.log("Standalone player passed with local modules, sound, pause and seek.");
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }
} finally {
  process.chdir(cwd);
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {
    /* Windows keeps the open database locked; the system clears its temporary folder. A real failure above must stay visible */
  }
}
