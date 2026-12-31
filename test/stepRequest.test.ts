import { test } from "node:test";
import assert from "node:assert/strict";
import { stepRequest } from "../src/components/editor/useJobDialog";

test("each step of the editor asks for the right action", () => {
  assert.deepEqual(stepRequest("voice", { voiceMode: "rebuild" }), ["build", { forceVoice: true }]);
  assert.deepEqual(stepRequest("voice", { voiceMode: "part", only: [2], tones: { 2: "calm" } }), [
    "voice",
    { only: [2], tones: { 2: "calm" } },
  ]);
  assert.deepEqual(stepRequest("voice", { voiceMode: "fit" }), ["voice", { fit: true, tight: false }]);
  assert.deepEqual(stepRequest("render", { quality: "4k", cinematic: true }), [
    "render",
    { quality: "4k", cinematic: true },
  ]);
  assert.deepEqual(stepRequest("export", {}), ["export", {}]);
});
