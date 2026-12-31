import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import type { GalleryPage } from "../src/lib/styles/styleGallery";

// The server resolves its project root at import time. Keep every fixture in this test's process.
const original = process.cwd(),
  root = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "saved-styles-")));
process.chdir(root);
Object.assign(process.env, { APP_DB: join(root, "app.db") });
fs.mkdirSync("styles");
fs.writeFileSync(
  "styles/styles.json",
  JSON.stringify([{ id: "ink", name: "Ink", group: "Classic", prompt: "Black ink." }]),
);
const db = await import("../src/lib/core/db");
const { dir, getProject, saveProject, startJob } = await import("../src/lib/core/server");
const { exampleDirs, findStyle } = await import("../src/lib/styles/styles");
const { GET, POST } = await import("../src/app/api/styles/route");
const preview = await import("../src/app/api/styles/preview/route");
after(() => {
  db.db().close();
  process.chdir(original);
  fs.rmSync(root, { recursive: true, force: true });
});

function source(id: string, style = "") {
  saveProject({ id, title: "Flying planes", topic: "Flight", style, seconds: 60, created: "" });
  const scene = join(dir(id), "scene");
  fs.mkdirSync(scene);
  fs.writeFileSync(join(scene, "shotplan.js"), "export const plan = 1;");
  fs.writeFileSync(join(dir(id), "poster.jpg"), "still");
  return scene;
}

const request = (query: string, body?: object) =>
  new Request("http://localhost/api/styles" + query, {
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  });
const post = (body: object) => POST(request("", body));
async function save(body: object) {
  const response = await post(body);
  assert.equal(response.status, 200);
  const { id } = await response.json();
  assert.match(id, /^my\d+$/);
  return { id, number: Number(id.slice(2)), copy: db.styleCopyDir(Number(id.slice(2))) };
}
async function gallery(q: string): Promise<GalleryPage> {
  return (await GET(request("?" + new URLSearchParams({ gallery: "1", group: "My saved styles", q })))).json();
}

test("saving without an MP4 freezes only scene code, the poster and source metadata", async () => {
  const parent = await save({ name: "Base", base: "ink" });
  const scene = source("planes", parent.id);
  saveProject({ ...getProject("planes")!, captions: { on: true, pos: "lower", color: "#ffffff", font: "Impact" } });
  fs.writeFileSync(join(dir("planes"), "versions.json"), '{"current":3}');
  fs.writeFileSync(join(dir("planes"), "narration.txt"), "script");
  fs.mkdirSync(join(scene, "helpers"));
  fs.mkdirSync(join(scene, "data"));
  for (const file of [
    "env.js",
    "helpers/cloud.mjs",
    "words.js",
    "timing.js",
    "voice.js",
    "voice-timing.js",
    "index.html",
    "extra.txt",
    ".hidden.js",
    "data/private.js",
  ])
    fs.writeFileSync(join(scene, file), "sample");
  fs.symlinkSync("env.js", join(scene, "link.js"));
  const { id, number, copy } = await save({ name: "Aviation", video: "planes" });
  assert.equal(db.getSavedStyle(number)?.base, "ink");
  assert.deepEqual(fs.readdirSync(copy, { recursive: true }).sort(), [
    "env.js",
    "helpers",
    join("helpers", "cloud.mjs"),
    "look.json",
    "poster.jpg",
    "shotplan.js",
  ]);
  const { profile, ...metadata } = JSON.parse(fs.readFileSync(join(copy, "look.json"), "utf8"));
  assert.deepEqual(metadata, { version: 2, videoTitle: "Flying planes", sceneVersion: 3 });
  assert.equal(profile.sourceVersion, 3);
  assert.equal(profile.version, 1);
  assert.equal(profile.captions.pos, "lower");
  assert.equal(profile.captions.font, "Impact");
  fs.writeFileSync(join(scene, "shotplan.js"), "edited");
  fs.rmSync(dir("planes"), { recursive: true });
  assert.deepEqual(await (await GET(request("?profile=" + id))).json(), profile);
  assert.equal(exampleDirs(findStyle(id))[0], copy);
  assert.equal(fs.readFileSync(join(copy, "shotplan.js"), "utf8"), "export const plan = 1;");
  assert.equal(await (await preview.GET(request("?id=" + id))).text(), "still");
  assert.equal((await gallery("Flying planes")).items.find((s) => s.id === id)?.videoTitle, "Flying planes");
});

test("plain edits ignore echoed video IDs and work after deletion, even with no notes or base", async () => {
  const scene = source("draft");
  fs.writeFileSync(join(scene, "shotplan.js"), "const ink = '#abc123';");
  const { id, number, copy } = await save({ name: "Original", video: "draft" });
  fs.writeFileSync(join(scene, "shotplan.js"), "changed");
  await save({ id, name: "Edited", video: "draft", prompt: "Soft light" });
  assert.equal(fs.readFileSync(join(copy, "shotplan.js"), "utf8"), "const ink = '#abc123';");
  assert.deepEqual(
    (await gallery("Edited")).items.map((s) => s.id),
    [id],
  );
  const frozen = await (await GET(request("?profile=" + id))).json();
  assert.equal(frozen.colours[0].hex, "#abc123");
  assert.equal((await preview.GET(request("?id=" + id))).status, 200);
  fs.rmSync(dir("draft"), { recursive: true });
  assert.equal((await post({ id, refresh: true })).status, 400);
  assert.equal((await post({ id, name: "Renamed", prompt: "" })).status, 200);
  assert.equal(db.getSavedStyle(number)?.video, "draft");
  assert.equal(db.getSavedStyle(number)?.prompt, "");
  assert.equal((await gallery("Renamed")).total, 1);
  assert.equal(fs.readFileSync(join(copy, "shotplan.js"), "utf8"), "const ink = '#abc123';");
});

test("active jobs and unusable scenes cannot be frozen", async () => {
  const scene = source("blocked"),
    body = { name: "Blocked", video: "blocked" };
  const job = Promise.withResolvers<void>();
  startJob("blocked", "scene", () => job.promise);
  try {
    assert.equal((await post(body)).status, 400);
  } finally {
    job.resolve();
    await job.promise;
  }
  fs.writeFileSync(join(scene, "shotplan.js"), "");
  assert.equal((await post(body)).status, 400);
  fs.unlinkSync(join(scene, "shotplan.js"));
  fs.symlinkSync("../poster.jpg", join(scene, "shotplan.js"));
  assert.equal((await post(body)).status, 400);
  assert.equal((await gallery("Blocked")).total, 0);
});

test("a copy error leaves no partial style or temporary files", async (t) => {
  source("failed");
  const before = fs.readdirSync("styles");
  t.mock.method(fs, "copyFileSync", () => {
    throw new Error("Copy failed");
  });
  assert.equal((await post({ name: "Incomplete", video: "failed" })).status, 400);
  assert.equal((await gallery("Incomplete")).total, 0);
  assert.deepEqual(fs.readdirSync("styles"), before);
});

test("explicit refresh rolls back both the row and example on promotion failure, then can retry", async (t) => {
  const scene = source("retry");
  const { id, number, copy } = await save({ name: "Before", video: "retry" });
  fs.writeFileSync(join(scene, "shotplan.js"), "after");
  const rename = fs.renameSync;
  const failure = t.mock.method(fs, "renameSync", (from: string, to: string) => {
    if (to === copy && from.endsWith("example")) throw new Error("Promotion failed");
    rename(from, to);
  });
  const body = { id, refresh: true, name: "After" };
  assert.equal((await post(body)).status, 400);
  failure.mock.restore();
  assert.equal(db.getSavedStyle(number)?.name, "Before");
  assert.equal(fs.readFileSync(join(copy, "shotplan.js"), "utf8"), "export const plan = 1;");
  assert.equal((await save(body)).id, id);
  assert.equal(fs.readFileSync(join(copy, "shotplan.js"), "utf8"), "after");
});

test("legacy snapshots without a manifest keep working before and after source deletion", async () => {
  source("legacy");
  const number = db.saveStyle({ name: "Legacy", base: "", prompt: "", video: "legacy" });
  const copy = db.styleCopyDir(number),
    id = `my${number}`;
  fs.mkdirSync(copy, { recursive: true });
  fs.writeFileSync(join(copy, "shotplan.js"), "legacy plan");
  assert.equal(await (await GET(request("?profile=" + id))).json(), null);
  assert.equal((await gallery("Legacy")).items[0].videoTitle, "Flying planes");
  fs.rmSync(dir("legacy"), { recursive: true });
  await save({ id, name: "Legacy style", video: "legacy" });
  assert.equal((await gallery("Legacy")).items[0].videoTitle, null);
  assert.equal(exampleDirs(findStyle(id))[0], copy);
  assert.equal(fs.readFileSync(join(copy, "shotplan.js"), "utf8"), "legacy plan");
});

test("failed promotion of a new snapshot rolls back the insert and directory", async (t) => {
  source("promotion");
  const before = fs.readdirSync("styles");
  t.mock.method(fs, "renameSync", () => {
    throw new Error("Promotion failed");
  });
  assert.equal((await post({ name: "Unpublished", video: "promotion" })).status, 400);
  assert.equal((await gallery("Unpublished")).total, 0);
  assert.deepEqual(fs.readdirSync("styles"), before);
});

test("a style can play its source video until the video is deleted", async () => {
  const scene = source("preview");
  fs.writeFileSync(join(scene, "index.html"), "preview");
  const { id } = await save({ name: "Shared preview", video: "preview" });
  const entry = async () => {
    const page: GalleryPage = await (await GET(request("?gallery=1&source=saved&q=Shared+preview"))).json();
    assert.equal(page.items[0].id, id);
    return page.items[0];
  };
  assert.equal((await entry()).preview?.scene, true);
  fs.rmSync(dir("preview"), { recursive: true });
  assert.equal((await entry()).preview, undefined);
  assert.equal((await entry()).videoTitle, "Flying planes");
});

test("saved styles come first in both pickers", async () => {
  const { id } = await save({ name: "Z sample", prompt: "Paper" });
  const list: { id: string; group: string }[] = await (await GET(request(""))).json();
  assert.ok(
    list.findIndex((s) => s.id === id) >= 0 &&
      list.findIndex((s) => s.id === id) < list.findIndex((s) => s.id === "ink"),
  );
  assert.equal(list.find((s) => s.id === id)?.group, "My saved styles");
  assert.ok((await gallery("Z sample")).items.some((s) => s.id === id && s.saved?.prompt === "Paper"));
});

test("a saved style cannot be deleted", async () => {
  assert.ok(!("DELETE" in (await import("../src/app/api/styles/route"))));
});
