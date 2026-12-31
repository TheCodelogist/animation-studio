import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { finishedFrames } from "../src/lib/scene/render";

test("the finished video keeps its picture only while nothing that draws it changed", (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "finished-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const video = path.join(d, "output.mp4"),
    record = path.join(d, "frames.json");
  assert.equal(finishedFrames(video, record, "a"), 0, "never rendered");
  fs.writeFileSync(video, "12345");
  assert.equal(finishedFrames(video, record, "a"), 0, "a video from before the record");
  fs.writeFileSync(record, JSON.stringify({ stamp: "a", frames: 90, bytes: 5 }));
  assert.equal(finishedFrames(video, record, "a"), 90, "only the sound changed");
  assert.equal(finishedFrames(video, record, "b"), 0, "the scene changed");
  fs.writeFileSync(video, "123");
  assert.equal(finishedFrames(video, record, "a"), 0, "another file");
  fs.rmSync(video);
  assert.equal(finishedFrames(video, record, "a"), 0, "deleted in File cleanup");
});
