import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { createLook, normaliseLook, sourceChanged, type Remix } from "../src/lib/styles/look";

// The server resolves its root when imported. Exercise handlers directly
// against a temporary filesystem and database without opening a port.
const previous = process.cwd(),
  root = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "remix-")));
process.chdir(root);
Object.assign(process.env, {
  APP_DB: join(root, "app.db"),
  APP_SETTINGS: join(root, "settings.json"),
});
fs.mkdirSync("story", { recursive: true });
fs.writeFileSync("story/methods.json", '{"methods":[]}');
fs.mkdirSync("styles");
fs.writeFileSync("styles/styles.json", JSON.stringify([{ id: "ink", name: "Ink", group: "Classic", prompt: "Ink" }]));
const db = await import("../src/lib/core/db");
const { setBrandKit } = await import("../src/lib/core/brand");
const { getProject, dir, writeJSON, saveProject, startJob } = await import("../src/lib/core/server");
const { putRecord, recordOf } = await import("../src/lib/projects/projectStore");
const { remixScene } = await import("../src/lib/scene/sceneLook");
const { POST: create } = await import("../src/app/api/projects/route");
const { GET, PUT, POST } = await import("../src/app/api/projects/[id]/[action]/route");
const { GET: videos } = await import("../src/app/api/videos/route");
after(() => {
  db.db().close();
  process.chdir(previous);
  fs.rmSync(root, { recursive: true, force: true });
});

const script = "  Here is a script.\nOne more sentence.\n";
const request = (body?: object, query = "") =>
  new Request("http://localhost/" + query, {
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  });
const createWith = (body: object) => create(request({ script, seconds: 30, ...body }));
const context = (id: string, action = "project") => ({ params: Promise.resolve({ id, action }) });
const source = (id: string) => {
  saveProject({ id, title: "Clock", topic: "Clock", seconds: 30, created: "", style: "ink" });
  fs.mkdirSync(join(dir(id), "scene"));
  fs.writeFileSync(join(dir(id), "scene/index.html"), "preview");
  fs.writeFileSync(join(dir(id), "scene/shotplan.js"), "first");
  return dir(id);
};

test("new wide videos put captions near the bottom unless a position was chosen", async () => {
  const { contract, roundBrief } = await import("../src/lib/scene/sceneBrief");
  const make = async (body: object) => getProject((await (await createWith(body)).json()).id)!;
  const wide = await make({ format: "long" });
  assert.equal(wide.captions?.pos, "bottom");
  assert.match(contract(wide, "build"), /baseline y 929/);
  assert.match(roundBrief(wide, "review"), /baseline y 929/);
  const top = await make({ format: "long", captions: { pos: "top" } });
  assert.match(contract(top, "build"), /baseline y 216/);
  const short = await make({ format: "shorts" });
  assert.match(contract(short, "build"), /baseline y 1190/);
  assert.match(contract({ ...short, format: "long" }, "build"), /baseline y 670/);
});

test("after an edit both downloads remain but only the rendered size is previewed", async () => {
  const { markChanged, markRendered, videoFiles } = await import("../src/lib/projects/steps");
  const { previewSource } = await import("../src/lib/projects/createFlow");
  const { videoPreview } = await import("../src/lib/projects/videoPreview");
  const id = "sizes",
    folder = source(id);
  fs.writeFileSync(join(folder, "output.mp4"), "old");
  for (const quality of ["4k", "1080p"] as const) {
    markChanged(id, "camera");
    const p = getProject(id)!;
    const before = videoFiles(p);
    assert.equal(previewSource(videoPreview(p)), "live");
    const file = quality === "4k" ? "output-4k.mp4" : "output.mp4";
    fs.writeFileSync(join(folder, file), "new");
    markRendered(p, quality, before);
    saveProject(p);
    markChanged(id, "render");
    const { has } = await (await GET(request(), context(id, "state"))).json();
    assert.ok(has.video && has.video4k);
    assert.deepEqual([has.videoStale, has.video4kStale], [quality === "4k", quality === "1080p"]);
    assert.equal(previewSource(has), file);
    assert.equal(previewSource(videoPreview(getProject(id)!)), file);
  }
  markChanged(id, "camera");
  fs.utimesSync(join(folder, "output.mp4"), 1, 1);
  const bothStale = videoFiles(getProject(id)!);
  assert.equal(bothStale.video4kNewer, true);
  assert.equal(previewSource({ ...bothStale, scene: true }), "live");
});

test("Create to Review keeps the frozen scene when a different version becomes current", async () => {
  const folder = source("clock");
  const archive = join(folder, "versions/1");
  fs.mkdirSync(archive, { recursive: true });
  fs.writeFileSync(join(archive, "shotplan.js"), "first");
  const versions = join(folder, "versions.json");
  writeJSON(versions, { current: 1, list: [{ n: 1 }] });
  const look: Remix = { source: "remix", baseVideo: "clock", sourceVersion: 1 };
  const project = await (await createWith({ look })).json();
  assert.deepEqual(normaliseLook(getProject(project.id)!), look);
  assert.equal(project.style, "");
  fs.writeFileSync(join(folder, "scene/shotplan.js"), "second");
  fs.mkdirSync(join(folder, "versions/2"));
  fs.writeFileSync(join(folder, "versions/2/shotplan.js"), "second");
  writeJSON(versions, { current: 2, list: [{ n: 1 }, { n: 2, duration: 29.3 }] });
  const { list } = await (await videos(request(undefined, "?id=clock"))).json();
  assert.equal(list[0].title, "Clock");
  assert.equal(list[0].styleName, "Ink");
  assert.equal(list[0].duration, 29.3);
  assert.equal(list[0].seconds, 30);
  assert.ok(sourceChanged(look, list[0].sourceVersion));
  assert.equal((await PUT(request({ look }), context(project.id))).status, 200);
  const scene = remixScene(getProject(project.id)!, look).scene;
  assert.equal(fs.readFileSync(join(scene, "shotplan.js"), "utf8"), "first");
  fs.rmSync(archive, { recursive: true });
  assert.equal((await POST(request({}), context(project.id, "build"))).status, 400);
  const refreshed = { ...look, sourceVersion: list[0].sourceVersion };
  assert.equal((await PUT(request({ look: refreshed }), context(project.id))).status, 200);
  assert.deepEqual(getProject(project.id)?.look, refreshed);
});

test("switching looks preserves approved text, setting, story and reference files", async () => {
  const saved = db.saveStyle({ name: "Paper", base: "ink", prompt: "Paper" });
  const look = createLook(new URLSearchParams({ style: `my${saved}` }));
  const project = await (
    await createWith({ look, setting: "Kitchen", editNotes: "Pan", refs: ["data:image/png;base64,iVBORw0KGgo="] })
  ).json();
  const folder = dir(project.id);
  assert.deepEqual(getProject(project.id)?.look, look);
  const refs = fs.readdirSync(join(folder, "refs"));
  assert.equal(refs.length, 1);
  source("another");
  for (const body of [
    { style: "", baseVideo: "another", manual: false },
    { look: { source: "custom" } },
    { look: { source: "manual" } },
    { look: { source: "builtin", style: "ink" } },
  ]) {
    assert.equal((await PUT(request(body), context(project.id))).status, 200);
    const stored = getProject(project.id)!;
    assert.equal(stored.baseVideo, body.baseVideo ?? "");
    assert.equal(stored.setting, "Kitchen");
    assert.equal(stored.editNotes, "Pan");
    assert.deepEqual(fs.readdirSync(join(folder, "refs")), refs);
    assert.equal(fs.readFileSync(join(folder, "narration.txt"), "utf8"), script);
  }
});

test("legacy migration clears inactive fields on read and save", () => {
  const file = join(dir("old"), "project.json");
  writeJSON(file, { id: "old", style: "ink", manual: true, baseVideo: "another" });
  const p = getProject("old")!;
  assert.equal(p.style, "");
  assert.equal(p.manual, false);
  saveProject(p);
  const stored = JSON.parse(recordOf("old")!);
  assert.deepEqual(stored.look, { source: "remix", baseVideo: "another" });
  assert.equal(stored.style, "");
});

test("polling build progress leaves project metadata unchanged after the voice is ready", async () => {
  const folder = source("progress");
  fs.mkdirSync(join(folder, "audio"));
  fs.writeFileSync(join(folder, "audio", "voice.wav"), Buffer.alloc(44));
  const job = Promise.withResolvers<void>();
  startJob("progress", "build", () => job.promise);
  try {
    const before = recordOf("progress");
    const response = await GET(request(), context("progress", "state"));
    assert.equal((await response.json()).job.status, "running");
    assert.equal(recordOf("progress"), before);
  } finally {
    job.resolve();
    await job.promise;
  }
});

test("drafts, active jobs, missing looks and self-remix are rejected", async () => {
  source("working");
  source("target");
  fs.unlinkSync(join(source("draft"), "scene/shotplan.js"));
  const job = Promise.withResolvers<void>();
  startJob("working", "scene", () => job.promise);
  try {
    for (const id of ["working", "draft", "deleted"]) {
      assert.deepEqual((await (await videos(request(undefined, "?id=" + id))).json()).list, []);
      assert.equal((await createWith({ baseVideo: id })).status, 400);
      assert.equal((await PUT(request({ baseVideo: id }), context("target"))).status, 400);
    }
    for (const body of [
      { style: "my999" },
      { style: "deleted" },
      { baseVideo: "target" },
      { baseVideo: "another", style: "ink" },
    ])
      assert.equal((await PUT(request(body), context("target"))).status, 400);
    assert.equal(getProject("target")?.style, "ink");
  } finally {
    job.resolve();
    await job.promise;
  }
});

test("profiles respect version boundaries, and reviewed edits survive saving", async () => {
  const folder = source("sample");
  const read = (id: string, query = "") => GET(request(undefined, query), context(id, "look-profile"));
  assert.equal((await read("missing")).status, 404);
  assert.equal((await read("sample", "?version=../../bad")).status, 400);
  assert.equal((await read("sample", "?version=1")).status, 409);
  for (const [n, hex] of [
    [1, "#ff2211"],
    [2, "#001122"],
  ] as const) {
    const archive = join(folder, "versions", String(n));
    fs.mkdirSync(archive, { recursive: true });
    fs.writeFileSync(join(archive, "shotplan.js"), `const accent = '${hex}';`);
  }
  writeJSON(join(folder, "versions.json"), { current: 2, list: [{ n: 1 }, { n: 2 }] });
  assert.equal((await (await read("sample")).json()).colours[0].hex, "#001122");
  const profile = await (await read("sample", "?version=1")).json();
  assert.equal(profile.sourceVersion, 1);
  assert.equal(profile.colours[0].hex, "#ff2211");
  profile.camera = "Slow push-in";
  profile.captions.pos = "top";
  source("recipient");
  const look = { source: "remix", baseVideo: "sample", sourceVersion: 1, profile };
  assert.equal((await PUT(request({ look }), context("recipient"))).status, 200);
  assert.deepEqual(getProject("recipient")?.look, look);
  assert.equal(getProject("recipient")?.captions?.pos, "top");
  assert.equal((await (await read("sample", "?version=1")).json()).captions.pos, "lower");
  fs.unlinkSync(join(folder, "scene/shotplan.js"));
  assert.equal((await read("sample")).status, 409);
});

test("selective Remix saves overrides and applies only enabled runtime captions", async () => {
  source("caption-source");
  const profile = await (await GET(request(), context("caption-source", "look-profile"))).json();
  const inherit = { characters: false, fonts: false, colours: false, captions: true, camera: false, layout: false };
  const captions = { on: false, pos: "middle", color: "#123456" };
  const look = {
    source: "remix",
    baseVideo: "caption-source",
    sourceVersion: 0,
    profile,
    inherit,
    overrides: { captions: { ...captions, grouping: "One at a time" } },
    instructions: "Use one word",
  };
  const project = await (await createWith({ look })).json();
  assert.deepEqual(project.captions, captions);
  assert.deepEqual((await (await createWith({ format: "long", look })).json()).captions, captions);
  const disabled = { ...look, inherit: { ...inherit, captions: false } };
  const save = (body: object) => PUT(request(body), context(project.id));
  const fonts = [
    { family: "Missing", weight: "" },
    { family: "Georgia", weight: "bold" },
  ];
  const withFonts = { ...look, inherit: { ...inherit, fonts: true }, overrides: { ...look.overrides, fonts } };
  assert.equal((await save({ look: withFonts })).status, 200);
  assert.deepEqual(getProject(project.id)?.captions, { ...captions, font: "Georgia" });
  assert.equal((await save({ look: { ...withFonts, inherit } })).status, 200);
  assert.deepEqual(getProject(project.id)?.captions, captions);
  assert.equal((await save({ look: disabled })).status, 200);
  assert.equal(getProject(project.id)?.captions, undefined);
  const own = { on: true, pos: "top", color: "#112233" };
  await save({ captions: own });
  assert.deepEqual(getProject(project.id)?.look, disabled);
  await save({ look });
  assert.deepEqual(getProject(project.id)?.captions, captions);
  await save({ look: disabled });
  assert.deepEqual(getProject(project.id)?.captions, own);
  await save({ look });
  await save({ captions: own });
  const stored = getProject(project.id)!.look as Remix;
  assert.deepEqual(stored.overrides?.captions, { ...own, grouping: "One at a time" });
  assert.deepEqual(stored.profile, profile);
  fs.unlinkSync(join(dir("caption-source"), "scene/shotplan.js"));
  assert.equal((await save({ look })).status, 400);
  assert.equal((await POST(request({ look }), context(project.id, "brief"))).status, 400);
  assert.equal((await POST(request({}), context(project.id, "scene"))).status, 400);
});

test("pinned selections resolve partial edits, expose brand colours and serve deterministic runtime settings", async () => {
  const folder = source("partial-edits");
  const colours = [{ role: "Primary", hex: "#ADD123" }];
  setBrandKit({ colors: colours });
  const lookup = await videos(request(undefined, "?id=partial-edits"));
  assert.deepEqual((await lookup.json()).brandColors, colours);
  fs.writeFileSync(join(folder, "scene/shotplan.js"), "captionsFromWords(WORDS, {maxWords: 3});");
  const look = {
    source: "remix",
    baseVideo: "partial-edits",
    sourceVersion: 0,
    overrides: { captions: { on: false, pos: "top", color: "#012345" }, camera: "Drift" },
  };
  const p = await (await createWith({ look })).json();
  assert.deepEqual(p.captions, look.overrides.captions);
  assert.match(p.look.profile.captions.grouping, /3 words/);
  assert.equal(p.look.profile.captions.on, true);
  const { GET: serve } = await import("../src/app/files/[...path]/route");
  fs.mkdirSync(join(dir(p.id), "scene"));
  fs.writeFileSync(join(dir(p.id), "scene/index.html"), "<head></head>");
  const response = await serve(request(), { params: Promise.resolve({ path: ["p", p.id, "scene", "index.html"] }) });
  assert.match(await response.text(), /window.CAPTION_STYLE = {"on":false,"y":0.2,"color":"#012345"}/);
  for (const captions of [null, "invalid", [], { pos: "unknown" }, { on: 1 }, { font: "Unknown" }]) {
    const result = await PUT(request({ look: { ...look, overrides: { captions } } }), context(p.id));
    assert.equal(result.status, 400);
  }
});

test("caption fonts survive extraction, frozen review, editor changes and scene serialisation", async () => {
  const folder = source("type-source");
  fs.writeFileSync(join(folder, "scene/shotplan.js"), "captionsFromWords(WORDS);");
  const captions = { on: true, pos: "lower", color: "#ffffff", font: "Georgia" };
  const editSource = (font: string) => PUT(request({ captions: { ...captions, font } }), context("type-source"));
  assert.equal((await editSource("Georgia")).status, 200);
  const profile = await (await GET(request(), context("type-source", "look-profile"))).json();
  assert.equal(profile.captions.font, "Georgia");
  assert.deepEqual(profile.fonts, [{ family: "Georgia", weight: "" }]);
  await editSource("Arial");
  const look = { source: "remix", baseVideo: "type-source", sourceVersion: 0, profile };
  const p = await (await createWith({ look })).json();
  assert.deepEqual(p.captions, captions);
  const save = (body: object) => PUT(request(body), context(p.id));
  const editor = { ...captions, font: "Courier New", size: "Large" };
  assert.equal((await save({ captions: editor })).status, 200);
  const stored = getProject(p.id)!.look as Remix;
  assert.equal(stored.overrides?.captions?.font, editor.font);
  assert.deepEqual(stored.profile, profile);
  assert.equal((await save({ look: stored })).status, 200);
  const { GET: serve } = await import("../src/app/files/[...path]/route");
  fs.mkdirSync(join(dir(p.id), "scene"));
  fs.writeFileSync(join(dir(p.id), "scene/index.html"), "<head></head>");
  const html = () =>
    serve(request(), { params: Promise.resolve({ path: ["p", p.id, "scene", "index.html"] }) }).then((r) => r.text());
  assert.match(
    await html(),
    /window.CAPTION_STYLE = {"on":true,"y":0.62,"color":"#ffffff","font":"Courier New","size":"Large"}/,
  );
  const invalid = { ...editor, font: "</script><script>bad()" };
  assert.equal(
    (await save({ look: { ...look, profile: { ...profile, captions: { ...profile.captions, font: invalid.font } } } }))
      .status,
    400,
  );
  assert.equal((await save({ captions: invalid })).status, 200);
  assert.deepEqual(getProject(p.id)?.captions, editor);
  putRecord(p.id, JSON.stringify({ id: p.id, captions: invalid }));
  assert.doesNotMatch(await html(), /bad\(\)|"font"/);
});

test("step order rejects premature runs, untouched text keeps the voice, edits flag later work", async () => {
  const id = "step-order",
    d = dir(id);
  saveProject({ id, title: id, topic: id, seconds: 20, style: "ink", created: "" });
  const post = (action: string, body = {}) => POST(request(body), context(id, action));
  const text = (text: string, previous?: string) => PUT(request({ text, previous }), context(id, "narration"));
  for (const action of ["voice", "build", "scene", "sfx", "chat", "render"])
    assert.equal((await post(action)).status, 400, action);
  assert.equal((await text(" ")).status, 400);
  assert.equal((await text(script)).status, 200);
  assert.equal((await post("script")).status, 400);
  assert.equal((await post("scene")).status, 400);
  fs.mkdirSync(join(d, "scene"));
  fs.writeFileSync(join(d, "scene/shotplan.js"), "first");
  fs.writeFileSync(join(d, "scene/words.js"), "timing");
  writeJSON(join(d, "words.json"), [{ word: "Here", start: 0, end: 1 }]);
  fs.mkdirSync(join(d, "audio"));
  fs.writeFileSync(join(d, "audio/voice.wav"), "voice");
  const { stepState, stepProblem, markChanged } = await import("../src/lib/projects/steps");
  markChanged(id, "voice");
  const problem = (action: string, options = {}) =>
    stepProblem(getProject(id)!, action, { confirmed: true, ...options });
  assert.equal((await text(script)).status, 200);
  assert.equal(stepState(getProject(id)!).voiceStale, false);
  assert.equal(problem("scene"), undefined);
  assert.equal((await text("Manual change", script)).status, 200);
  assert.equal((await text("Lost update", script)).status, 409);
  assert.equal(fs.readFileSync(join(d, "narration.txt"), "utf8"), "Manual change");
  for (const action of ["scene", "sfx", "render"]) assert.match(problem(action)!, /whole voice/);
  assert.ok(problem("voice", { only: [0] }));
  assert.equal(problem("voice"), undefined);
  assert.equal(problem("build"), undefined);
  assert.ok(getProject(id)?.stale?.scene);
  assert.ok(getProject(id)?.stale?.video);
  markChanged(id, "scene");
  assert.equal(getProject(id)?.stale?.scene, false);
});

test("a failing agent restores manual edits and blocks concurrent jobs, options and text writes", async () => {
  const id = "step-busy",
    folder = source(id);
  const { startStep } = await import("../src/lib/projects/steps");
  const gate = Promise.withResolvers<void>();
  fs.writeFileSync(join(folder, "narration.txt"), "original");
  const job = startStep(id, "scene", async () => {
    fs.writeFileSync(join(folder, "scene/shotplan.js"), "bad");
    fs.writeFileSync(join(folder, "narration.txt"), "bad");
    await gate.promise;
    throw Error("Mock browser check failed");
  });
  try {
    for (const action of [
      "script",
      "voice",
      "scene",
      "build",
      "music",
      "music-upload",
      "music-options",
      "sfx",
      "sfx-options",
      "chat",
      "level",
      "brief",
    ])
      assert.equal(
        (await POST(request({ depth: "thorough", confirmed: true }), context(id, action))).status,
        409,
        action,
      );
    for (const action of ["project", "narration", "refs", "camera"])
      assert.equal((await PUT(request({ text: "lost" }), context(id, action))).status, 409);
    assert.equal(getProject(id)?.depth, undefined);
  } finally {
    gate.resolve();
  }
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(job.status, "error");
  assert.match(job.error!, /Mock browser check failed/);
  assert.equal(fs.readFileSync(join(folder, "scene/shotplan.js"), "utf8"), "first");
  assert.equal(fs.readFileSync(join(folder, "narration.txt"), "utf8"), "original");
});

test("music can precede scenes, replacement requires confirmation and failed uploads leave it intact", async () => {
  const id = "music-first";
  saveProject({ id, title: id, topic: id, seconds: 20, style: "ink", created: "" });
  const post = (action: string, body = {}) => POST(request(body), context(id, action));
  assert.equal((await post("music", { source: "procedural" })).status, 200);
  await new Promise((resolve) => setImmediate(resolve));
  const file = join(dir(id), "audio/music.wav"),
    before = fs.readFileSync(file);
  assert.equal((await post("music-upload", { data: "bad", confirmed: true })).status, 400);
  assert.equal((await post("music-upload", { data: "data:audio/wav;base64,YmFk", confirmed: true })).status, 400);
  assert.deepEqual(fs.readFileSync(file), before);
  for (const action of ["music-upload", "music", "music-options", "sfx-options"])
    assert.equal((await post(action, { remove: true, clear: true })).status, 400);
  assert.equal((await post("music-options", { remove: true, confirmed: true })).status, 200);
  assert.ok(!fs.existsSync(file));
});

test("an address without a handler is refused, also the names every object has", async () => {
  saveProject({ id: "actions", title: "actions", topic: "", seconds: 20, style: "ink", created: "" });
  for (const action of ["nothing", "constructor", "__proto__"]) {
    assert.equal((await GET(request(), context("actions", action))).status, 404);
    assert.equal((await POST(request({}), context("actions", action))).status, 404);
    assert.equal((await PUT(request({}), context("actions", action))).status, 404);
  }
});
