import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDraft, readDraft, writeDraft } from "../src/lib/browser/sessionDraft";

test("session drafts parse form fields and individual modes", () => {
  assert.deepEqual(parseDraft('{"door":"script","seconds":45}'), { door: "script", seconds: 45 });
  assert.equal(parseDraft('"manual"'), "manual");
});

test("missing, malformed and unavailable session drafts fall back to null", () => {
  for (const raw of [null, "", "{", "undefined"]) assert.equal(parseDraft(raw), null);
  writeDraft("draft", "manual");
  assert.equal(readDraft("draft"), null);
  writeDraft("draft", null);
});
