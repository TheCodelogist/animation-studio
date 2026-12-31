import test from "node:test";
import assert from "node:assert/strict";
import { checkVideo, frameTimes } from "../src/lib/browser/videoFrames";

test("reference video frames are evenly spaced inside the clip", () => {
  assert.deepEqual(frameTimes(30, 4), [6, 12, 18, 24]);
  assert.deepEqual(frameTimes(0, 4), []);
});

test("reference videos are limited to 30 seconds", () => {
  assert.doesNotThrow(() => checkVideo(30));
  assert.throws(() => checkVideo(31), /30 seconds/);
  assert.throws(() => checkVideo(NaN), /could not be read/);
});
