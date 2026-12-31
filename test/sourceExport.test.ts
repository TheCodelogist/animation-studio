import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

// Capture server paths in an isolated studio. Stub just the browser so the
// route, background job, encoder, ZIP and streamed download all run for real.
test("source export is private, survives a failed retry and preserves normal renders", async (t) => {
  const original = process.cwd(),
    tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio-export-")));
  t.after(() => {
    process.chdir(original);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  for (const name of ["kit", "LICENSE"]) fs.cpSync(name, path.join(tmp, name), { recursive: true });
  fs.symlinkSync(path.join(original, "node_modules"), path.join(tmp, "node_modules"), "junction");
  process.chdir(tmp);
  Object.assign(process.env, { APP_DB: path.join(tmp, "test.db"), APP_SETTINGS: path.join(tmp, "test-config.json") });
  fs.mkdirSync("story", { recursive: true });
  fs.writeFileSync("story/methods.json", '{"methods":[]}');
  const { db } = await import("../src/lib/core/db");
  const { dir, saveProject, writeJSON, getJob, runPy } = await import("../src/lib/core/server");
  const { GET, POST } = await import("../src/app/api/projects/[id]/[action]/route");
  const { writeStarter } = await import("../src/lib/scene/scene");
  const { ffmpegPath } = await import("../src/lib/core/ffmpeg");
  const { chromium } = await import("playwright");
  const id = "sample",
    root = dir(id);
  const p = {
    id,
    title: "Sample",
    created: "now",
    style: "custom",
    topic: "Example",
    seconds: 1,
    sceneSession: "private-session",
  };
  saveProject(p);
  fs.mkdirSync(path.join(root, "scene"));
  writeJSON(path.join(root, "words.json"), [{ word: "Here", start: 0, end: 0.1 }]);
  fs.writeFileSync(path.join(root, "scene/words.js"), "export const WORDS = [];");
  writeStarter(p);
  fs.writeFileSync(path.join(root, "scene/spare.js"), "export const colour = 0xff00ff;");
  fs.writeFileSync(path.join(root, "scene/access-token.js"), "private");
  fs.writeFileSync(path.join(root, "output.mp4"), "previous");
  const context = { params: Promise.resolve({ id, action: "export" }) };
  const request = (method: "GET" | "POST") =>
    new Request("http://localhost/", {
      method,
      body: method === "POST" ? "{}" : undefined,
    });
  const start = async () => {
    assert.equal((await POST(request("POST"), context)).status, 200);
    for (let i = 0; i < 500 && getJob(id)?.status === "running"; i++) await delay(20);
    return getJob(id)!;
  };
  const ff = ffmpegPath();
  const picture = (codec: string) =>
    "data:image/jpeg;base64," +
    execFileSync(ff, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=size=64x64",
      "-frames:v",
      "1",
      "-c:v",
      codec,
      "-f",
      "image2pipe",
      "-",
    ]).toString("base64");
  const jpg = picture("mjpeg"),
    // fixed bytes: the ffmpeg for Linux cannot write PNG (the app takes them from the browser)
    png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  let clean = false;
  t.mock.method(chromium, "launch", async () => ({
    close() {},
    newPage: async () => ({
      route() {},
      once() {},
      async goto() {},
      waitForFunction() {},
      addInitScript(s: string) {
        if (s.includes("CLEAN_RENDER")) clean = true;
      },
      evaluate(s: unknown) {
        if (s === "window.FRAMES") return 4;
        if (String(s).includes("window.CAPTIONS"))
          return JSON.stringify({ chunks: [{ text: "Here", from: 0, to: 3 }] });
        if (String(s).includes("__edit.shot(")) return String(s).includes("image/png") ? png : jpg;
        return null;
      },
    }),
  }));
  const job = await start();
  assert.equal(job.status, "done", job.error);
  assert.ok(clean);
  const response = await GET(request("GET"), context);
  assert.match(response.headers.get("Content-Disposition")!, /sample-source.zip/);
  fs.writeFileSync("result.zip", Buffer.from(await response.arrayBuffer()));
  const unzip = await runPy(["-I", "-m", "zipfile", "-e", "result.zip", "result"], tmp);
  assert.equal(unzip.code, 0, unzip.out);
  assert.doesNotMatch(fs.readFileSync("result/source/project.json", "utf8"), /private-session/);
  assert.doesNotMatch(fs.readFileSync("result/source/scene/index.html", "utf8"), /\/files\//);
  assert.ok(fs.existsSync("result/source/three/three.core.js"));
  assert.ok(fs.existsSync("result/source/scene/spare.js"));
  assert.ok(!fs.existsSync("result/source/scene/access-token.js"));
  assert.ok(!fs.existsSync("result/source/kit/review.js"));
  assert.ok(!fs.existsSync("result/player/mix.wav"));
  assert.ok(!fs.readdirSync("result/layers").some((n) => n.endsWith(".wav")));
  assert.equal(fs.readFileSync(path.join(root, "output.mp4"), "utf8"), "previous");
  fs.symlinkSync(path.join(root, "words.json"), path.join(root, "narration.txt"));
  const retry = await start();
  assert.equal(retry.status, "error");
  assert.match(retry.error!, /Linked/);
  assert.deepEqual(
    Buffer.from(await (await GET(request("GET"), context)).arrayBuffer()),
    fs.readFileSync("result.zip"),
  );
  assert.equal(fs.readdirSync(".next/cache/source-packages").length, 1);
  db().close();
});
