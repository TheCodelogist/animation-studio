import assert from "node:assert/strict";
import { test } from "node:test";
import { changeBrief, previewSource } from "../src/lib/projects/createFlow";
import {
  createLook,
  reviewLook,
  legacyFields,
  lookFields,
  normaliseLook,
  remixHref,
  sourceChanged,
  styleLook,
  submittedLook,
  type Look,
} from "../src/lib/styles/look";
import { saveLook, type LookDraft } from "../src/lib/styles/saveLook";

const remix = { source: "remix", baseVideo: "opening", sourceVersion: 3 } as const;
const looks: Look[] = [
  styleLook("paper"),
  styleLook("my7"),
  remix,
  styleLook("custom"),
  styleLook(""),
  { source: "manual" },
];

test("all source transitions replace the previous selection, including Manual and Auto", () => {
  for (const before of looks)
    for (const after of looks) {
      const project = { ...lookFields(before), ...lookFields(submittedLook({ look: after })) };
      assert.deepEqual(normaliseLook(project), after);
      assert.deepEqual(submittedLook(project), after);
      assert.ok([project.style, project.manual, project.baseVideo].filter(Boolean).length <= 1);
      if (after.source !== "remix") assert.equal("sourceVersion" in project.look, false);
    }
});

test("review mode survives reload in both directions without replacing the saved look", () => {
  for (const look of looks) {
    assert.equal(reviewLook({ look }, "manual").source, "manual");
    assert.deepEqual(reviewLook({ look }, "style"), look.source === "manual" ? { source: "auto" } : look);
    assert.deepEqual(reviewLook({ look }, null), look);
  }
});

test("legacy projects prefer Remix over a preset or manual, old payloads still work", () => {
  assert.deepEqual(normaliseLook({ style: "paper", baseVideo: "opening", manual: true }), {
    source: "remix",
    baseVideo: "opening",
  });
  assert.equal(normaliseLook({ style: "my7" }).source, "saved");
  assert.equal(normaliseLook({ style: "paper", manual: true }).source, "manual");
  for (const look of looks) assert.deepEqual(legacyFields(submittedLook(legacyFields(look))), legacyFields(look));
});

test("Create links restore the same look on Review and detect a new version without adopting it", () => {
  const link = new URL(remixHref("opening", 3), "http://localhost");
  const look = createLook(link.searchParams);
  assert.deepEqual(look, remix);
  assert.equal(sourceChanged(remix, 3), false);
  assert.equal(sourceChanged(remix, 4), true);
  assert.deepEqual(normaliseLook(lookFields(look)), remix);
  for (const id of ["paper", "my7", "custom", ""]) {
    assert.deepEqual(createLook(new URLSearchParams({ style: id })), styleLook(id));
  }
});

test("only untouched suggestions are discarded on source change", () => {
  const brief = { style: "Ink", setting: "Kitchen", story: "Pan" };
  assert.deepEqual(changeBrief(brief, true), { ...brief, style: "" });
  assert.deepEqual(changeBrief(brief, false), brief);
  assert.deepEqual(changeBrief(brief, true, "Paper"), { ...brief, style: "Paper" });
});

test("reject missing versions, mismatched fields, mixed sources and unknown choices", () => {
  for (const look of [
    null,
    "custom",
    { source: "what" },
    { ...remix, style: "paper" },
    { ...remix, baseVideo: "../other" },
    { ...remix, sourceVersion: undefined },
    { ...remix, sourceVersion: -1 },
    { ...remix, sourceVersion: "3" },
    { source: "auto", baseVideo: "opening" },
    { source: "builtin", style: "my7" },
    { source: "saved", style: "paper" },
  ])
    assert.throws(() => submittedLook({ look }), /one valid/);
  for (const body of [
    { style: "paper", baseVideo: "opening" },
    { manual: true, style: "paper" },
    { look: remix, style: "paper" },
  ])
    assert.throws(() => submittedLook(body), /one valid/);
});

test("the MP4 takes priority over a live scene, drafts have no player", () => {
  assert.equal(previewSource({ video: false, video4k: true, scene: true }), "output-4k.mp4");
  assert.equal(previewSource({ video: true, video4k: true, scene: true }), "output.mp4");
  assert.equal(previewSource({ video: true, scene: false }), "output.mp4");
  assert.equal(previewSource({ video: false, scene: true }), "live");
  assert.equal(previewSource({ video: false, scene: false }), "none");
});

const look: LookDraft = {
  look: remix,
  styleName: "Remix of Opening",
  suggestedStyle: false,
  brief: { style: "", setting: "", story: "" },
  refs: [],
};

test("a failed project save reports the server error and never submits the references", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "No such video." }, { status: 400 }),
  );
  await assert.rejects(saveLook("story", look), /No such video/);
  assert.equal(request.mock.callCount(), 1);
});

test("a failed reference save rejects even when the response has no JSON error", async (t) => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    calls.push(url);
    const body = JSON.parse(String(options.body));
    if (url.endsWith("/project")) {
      assert.equal(body.style, "");
      assert.equal(body.baseVideo, "opening");
      return Response.json({});
    }
    assert.equal(options.method, "PUT");
    assert.deepEqual(body, { retain: [], refs: [] });
    return new Response("Too large", { status: 413 });
  });
  await assert.rejects(saveLook("story", look), /Could not save the style references/);
  assert.deepEqual(calls, ["/api/projects/story/project", "/api/projects/story/refs"]);
});

test("an untouched selection skips replacement", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  await saveLook("story", { ...look, refs: null });
  assert.equal(request.mock.callCount(), 1);
});

test("the shared picker offers six choices with custom directions and images", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { StylePickerDialog } = await import("../src/components/styles/StylePicker");
  const html = renderToStaticMarkup(
    createElement(StylePickerDialog, {
      value: { source: "custom" },
      notes: "Watercolour",
      images: [],
      onChange() {},
      onClose() {},
    }),
  );
  for (const text of [
    "Built-in style",
    "My saved styles",
    "From one of my videos",
    "Custom",
    "Auto",
    "Build it myself",
    "Watercolour",
    "Add image",
    "Analyze references",
    "Cancel",
    "Use this look",
  ])
    assert.ok(html.includes(text), text);
  assert.equal(html.match(/type="radio"/g)?.length, 6);
  assert.match(html, /role="radiogroup"/);
  assert.doesNotMatch(html, /Manual|Use Auto/);
});

test("the Remix summary names the playable source and offers refresh only after a version change", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { RemixSummary } = await import("../src/components/styles/RemixPicker");
  const summary = (sourceVersion: number) =>
    renderToStaticMarkup(
      createElement(RemixSummary, {
        look: remix,
        onRefresh() {},
        onChangeVideo() {},
        video: {
          id: "opening",
          title: "Flying planes",
          styleName: "Ink",
          seconds: 30,
          sourceVersion,
          scene: true,
          video: false,
          video4k: false,
          format: "shorts",
        },
      }),
    );
  assert.match(summary(3), /Play Flying planes/);
  assert.match(summary(3), /Change video/);
  assert.doesNotMatch(summary(3), /Source changed/);
  assert.match(summary(4), /Source changed.*Refresh to version 4/);
  assert.match(summary(4), /Version 3/);
});
