import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const original = process.cwd(),
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "silent-")));
process.chdir(tmp);
fs.mkdirSync("story", { recursive: true });
fs.copyFileSync(path.join(original, "story/methods.json"), "story/methods.json");
process.env.APP_DB = path.join(tmp, "test.db");
process.env.APP_SETTINGS = path.join(tmp, "settings.json"); // no ElevenLabs key
after(() => {
  process.chdir(original);
  fs.rmSync(tmp, { recursive: true, force: true });
});
const { dir, saveProject } = await import("../src/lib/core/server");
const { voiceJob } = await import("../src/lib/projects/projectJobs");
const { stepProblem } = await import("../src/lib/projects/steps");

test("without a key the words get an estimated timing, and a timing that fits is never replaced", async () => {
  const p = {
    id: "quiet",
    title: "T",
    topic: "",
    style: "",
    seconds: 20,
    created: "2026-01-01",
    stage: "script" as const,
  };
  saveProject(p);
  const d = dir(p.id),
    words = path.join(d, "words.json"),
    make = () => voiceJob({ id: p.id, p, body: {}, base: "", log() {}, step() {} });
  fs.writeFileSync(path.join(d, "narration.txt"), "One is here. Two is here.");
  assert.equal(stepProblem(p, "scene", {}), "Make the voice first.");
  await make();
  const first = fs.readFileSync(words, "utf8");
  assert.equal(JSON.parse(first).length, 6);
  assert.ok(!fs.existsSync(path.join(d, "audio", "voice.wav")));
  assert.equal(stepProblem(p, "scene", {}), undefined); // the scene can be built without a voice
  await assert.rejects(make, /ElevenLabs key/);
  assert.equal(fs.readFileSync(words, "utf8"), first);
});
