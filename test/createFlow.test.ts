import { test } from "node:test";
import assert from "node:assert/strict";
import { findIdeas, mmss } from "../src/lib/browser/client";
import {
  currentActivity,
  briefSummary,
  clearRemixSuggestions,
  mergeBrief,
  createFlow,
  projectDoor,
  stylePickerView,
} from "../src/lib/projects/createFlow";

test("the scene step never displays a voice update from the previous step", () => {
  const log = ["== Making the voice", "voice: 18.4 s", "== Writing the scene (Codex)"];
  assert.equal(currentActivity(log), undefined);
  assert.equal(currentActivity([...log, "scene opened"]), "scene opened");
});

test("pasting skips writing and shifts all steps from review onward", () => {
  const tail = ["Review & look", "Animation being built", "Edit & render"];
  assert.deepEqual(createFlow("script", "create"), { steps: ["Your script", ...tail], at: 0 });
  assert.deepEqual(createFlow("idea", "create"), { steps: ["Idea", "Script being written", ...tail], at: 0 });
  assert.equal(createFlow("idea", "writing").at, 1);
  (["review", "building", "edit"] as const).forEach((phase, i) => {
    assert.equal(createFlow("script", phase).at, i + 1);
    assert.equal(createFlow("idea", phase).at, i + 2);
  });
});

test("project origin respects saved flags and legacy script evidence", () => {
  const project = { title: "Opening", topic: "Opening" };
  const narration = "Opening\nSecond line";
  assert.equal(projectDoor({ project: { ...project, pasted: true }, narration: "Edited" }), "script");
  assert.equal(projectDoor({ project: { title: "Old" }, narration }), "script");
  assert.equal(projectDoor({ project: { title: "Old", scriptSession: "session" }, narration }), "idea");
  assert.equal(projectDoor({ project, narration }), "script");
  assert.equal(projectDoor({ project, narration, script: "Draft" }), "idea");
  assert.equal(projectDoor({ project: { ...project, pasted: false }, narration }), "idea");
});

test("only preset looks have a gallery preview, including while metadata loads", () => {
  const preset = { name: "Watercolor", group: "Painting" };
  assert.deepEqual(stylePickerView("style", "wash", preset), { kind: "preset", ...preset });
  assert.equal(stylePickerView("style", "wash").name, "wash");
  assert.deepEqual(stylePickerView("style", ""), { kind: "auto", name: "Auto" });
  assert.deepEqual(stylePickerView("style", "custom"), { kind: "custom", name: "Custom" });
  assert.deepEqual(stylePickerView("manual", "wash", preset), { kind: "manual", name: "Build it myself" });
});

test("brief summaries keep all three fields on one line and mark empty fields as Auto", () => {
  const brief = { style: "  Ink  wash ", setting: " \n ", story: "Pull back\nslowly." };
  assert.deepEqual(briefSummary(brief), { style: "Ink wash", setting: "Auto", story: "Pull back slowly." });
  assert.equal(brief.story, "Pull back\nslowly.");
});

test("suggestions update requested fields only and keep edits made during generation", () => {
  const original = { style: "Paper", setting: "Home", story: "Pan" };
  const suggestion = { style: "Ink", setting: "School", story: "Zoom" };
  assert.deepEqual(mergeBrief(original, original, suggestion, ["style"]), { ...original, style: "Ink" });
  const all = ["style", "setting", "story"] as const;
  assert.deepEqual(mergeBrief(original, original, suggestion, all), suggestion);
  assert.deepEqual(mergeBrief({ ...original, style: "Chalk" }, original, suggestion, all), {
    ...suggestion,
    style: "Chalk",
  });
  assert.deepEqual(mergeBrief(original, original, {}, all), original);
  // A later style choice supersedes only the style part of an earlier full suggestion.
  assert.deepEqual(mergeBrief(original, original, suggestion, ["setting", "story"]), { ...suggestion, style: "Paper" });
});

test("changing Remix inheritance drops stale suggestions while preserving manual edits", () => {
  const brief = { style: "Ink", setting: "Cabin", story: "Push in" };
  assert.deepEqual(clearRemixSuggestions(brief, { setting: true, story: false }), { ...brief, setting: "" });
  assert.deepEqual(clearRemixSuggestions(brief, { story: true }), { ...brief, story: "" });
  assert.deepEqual(clearRemixSuggestions(brief, {}), brief);
});

test("rounded job times carry the last half second into the next minute", () => {
  assert.deepEqual([0, 59.49, 59.5, 239.9, 240].map(mmss), ["0:00", "0:59", "1:00", "4:00", "4:00"]);
});

test("niche ideas return a retryable error on transport or response failure", async () => {
  for (const request of [
    async () => {
      throw new TypeError("fetch failed");
    },
    async () => new Response("Bad Gateway", { status: 502 }),
  ]) {
    assert.match(((await findIdeas("ice", [], request)) as { error: string }).error, /try again/i);
  }
  assert.deepEqual(
    await findIdeas("ice", [], async () => Response.json({ error: "Check CLI sign-in." }, { status: 500 })),
    { error: "Check CLI sign-in." },
  );
});

test("niche ideas accept ten new results and reject short or repeated sets", async () => {
  const ideas = Array.from({ length: 10 }, (_, i) => "Idea " + i);
  const load = (batch: string[], exclude: string[] = []) =>
    findIdeas("ice", exclude, async () => Response.json({ ideas: batch }));
  assert.deepEqual(await load(ideas), { ideas });
  assert.ok("error" in (await load(ideas.slice(1))));
  assert.ok("error" in (await load([...ideas.slice(1), " IDEA 1 "])));
  assert.ok("error" in (await load(ideas, ["idea 0"])));
});
