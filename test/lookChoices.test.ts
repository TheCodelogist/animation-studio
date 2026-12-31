import assert from "node:assert/strict";
import { test } from "node:test";
import { canUseLook, lookChoices, lookName, videoDuration } from "../src/lib/styles/lookChoices";
import { createLook, type Look } from "../src/lib/styles/look";
import { MAX_REFERENCES } from "../src/lib/projects/referenceImages";

test("six sources explain who builds the scenes and what is reused", () => {
  assert.deepEqual(Object.keys(lookChoices), ["auto", "builtin", "saved", "remix", "custom", "manual"]);
  assert.match(lookChoices.auto.description, /from your script/);
  assert.match(lookChoices.builtin.description, /AI builds every scene/);
  assert.match(lookChoices.saved.note, /saved copy/);
  assert.match(lookChoices.remix.note, /review and edit which details carry over/);
  assert.match(lookChoices.custom.description, /AI builds the scenes from your description/);
  assert.match(lookChoices.manual.description, /shot by shot.*Nothing is generated/);
});

test("toolbar and review names use display titles while retaining deep link values", () => {
  const cases: [string, string | undefined, string][] = [
    ["", undefined, "Auto"],
    ["manual=1", undefined, "Build it myself"],
    ["style=custom", undefined, "Custom"],
    ["style=flat", "Dot-Eyed Toons", "Dot-Eyed Toons"],
    ["style=co2", "Sketch", "Sketch"],
    ["remix=planes&version=3", "Flight", "Remix of Flight"],
  ];
  for (const [query, name, expected] of cases)
    assert.equal(lookName(createLook(new URLSearchParams(query)), name), expected);
});

test("confirmation requires a complete selection for the active source", () => {
  assert.ok(canUseLook({ source: "auto" }, "", 0));
  assert.ok(canUseLook({ source: "manual" }, "", 0));
  assert.ok(!canUseLook(undefined, "Notes", 1));
  assert.ok(!canUseLook({ source: "custom" }, "  ", 1));
  assert.ok(canUseLook({ source: "custom" }, "Ink", 0));
  assert.ok(canUseLook({ source: "custom" }, "Ink", MAX_REFERENCES));
  assert.ok(!canUseLook({ source: "custom" }, "Ink", MAX_REFERENCES + 1));
  assert.ok(!canUseLook({ source: "builtin", style: "" }, "", 0));
  assert.ok(!canUseLook({ source: "saved", style: "ink" }, "", 0));
  assert.ok(canUseLook({ source: "saved", style: "my1" }, "", 0));
  assert.ok(!canUseLook({ source: "saved", style: "my1" }, "", 0, false));
  const video: Look = { source: "remix", baseVideo: "demo" };
  assert.ok(!canUseLook(video, "", 0));
  assert.ok(canUseLook({ ...video, sourceVersion: 0 }, "", 0));
  assert.ok(!canUseLook({ ...video, sourceVersion: -1 }, "", 0));
  assert.ok(!canUseLook({ ...video, sourceVersion: 1, style: "ink" } as Look, "", 0));
});

test("video rows distinguish estimates and round at minute boundaries", () => {
  assert.equal(videoDuration(59.8, 30), "1:00");
  assert.equal(videoDuration(undefined, 65), "~1:05");
});
