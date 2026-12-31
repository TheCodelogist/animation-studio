import { test } from "node:test";
import assert from "node:assert/strict";
import { styleBrief, styleGallery } from "../src/lib/styles/styleGallery";

const general = Array.from({ length: 25 }, (_, i) => ({
  id: `newgen-${i}`,
  name: `Glass ${i}`,
  group: "Tech",
  prompt: "  Stack glass panels. Light the edges. ",
}));
general.push({ id: "ink", name: "Sketch", group: "Classic", prompt: "Draw in ink." });

test("gallery filters before paging and keeps the complete group list", () => {
  const first = styleGallery(general, [], new URLSearchParams("group=Themed+presets"));
  assert.equal(first.items.length, 24);
  assert.equal(first.total, 25);
  assert.deepEqual(first.groups, ["All", "My saved styles", "Themed presets", "Tech", "Classic"]);
  const last = styleGallery(general, [], new URLSearchParams("page=100&group=Themed+presets&q=EDGES"));
  assert.equal(last.page, 2);
  assert.deepEqual(
    last.items.map((s) => s.id),
    ["newgen-24"],
  );
  assert.equal(last.items[0].summary, "Stack glass panels.");
  assert.equal(last.items[0].description, "Stack glass panels. Light the edges.");
  assert.equal(styleGallery(general, [], new URLSearchParams("group=Classic&q=sketch")).total, 1);
  assert.equal(styleGallery(general, [], new URLSearchParams("group=Classic&q=glass")).total, 0);
});

test("previous collection and topic queries still find the same styles", () => {
  for (const group of ["Newgen", "Newgen · Tech"]) {
    assert.equal(styleGallery(general, [], new URLSearchParams({ group })).total, 25);
  }
});

test("saved styles use their picker IDs and fall back to the base description", () => {
  const saved = { id: 7, name: "Paper", base: "ink", prompt: "Fold paper.", created: "", video: null };
  const result = styleGallery(general, [saved, { ...saved, id: 8, prompt: "" }], new URLSearchParams("q=paper"));
  assert.deepEqual(
    result.items.map((s) => [s.id, s.group, s.summary]),
    [
      ["my7", "My saved styles", "Fold paper."],
      ["my8", "My saved styles", "Draw in ink."],
    ],
  );
});

test("the writer gets a short description of the selected look, including saved overrides", () => {
  const saved = { id: 7, name: "Paper", base: "ink", prompt: "Fold paper. Use blue.", created: "", video: null };
  assert.match(styleBrief(general, [], "ink"), /Sketch — Draw in ink\./);
  assert.match(styleBrief(general, [saved], "my7"), /Paper — Fold paper\.$/);
  assert.equal(styleBrief(general, [], "my7"), "");
  assert.equal(styleBrief(general, [], ""), "");
});

test("My saved styles is one group, excluding general styles before paging", () => {
  const own = {
    id: 1,
    name: "Glass",
    base: "",
    prompt: "Glossy",
    created: "",
    video: "demo",
    videoTitle: "Air travel",
  };
  const saved = [own, { ...own, id: 2, video: null, videoTitle: null }];
  const params = new URLSearchParams({ group: "My saved styles" });
  const page = styleGallery(general, saved, params);
  assert.deepEqual(
    page.items.map((s) => s.id),
    ["my1", "my2"],
  );
  params.set("q", "TRAVEL");
  assert.deepEqual(
    styleGallery(general, saved, params).items.map((s) => s.videoTitle),
    ["Air travel"],
  );
});

test("source tabs constrain all searches and pages", () => {
  const own = { id: 1, name: "Glass", base: "", prompt: "Glossy", created: "", video: "demo" };
  const saved = styleGallery(general, [own], new URLSearchParams("source=saved&q=Glass"));
  assert.deepEqual(
    saved.items.map((s) => s.id),
    ["my1"],
  );
  assert.ok(!saved.groups.includes("Themed presets"));
  const builtin = styleGallery(general, [own], new URLSearchParams("source=builtin&q=Glass"));
  assert.equal(builtin.total, 25);
  assert.ok(!builtin.groups.includes("My saved styles"));
});
