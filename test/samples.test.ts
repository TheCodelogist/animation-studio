import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const original = process.cwd(),
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "samples-")));
process.chdir(tmp);
process.env.APP_DB = path.join(tmp, "data", "test.db");
fs.mkdirSync("data");
for (const f of ["story", "styles"]) fs.symlinkSync(path.join(original, f), f);
after(() => {
  process.chdir(original);
  fs.rmSync(tmp, { recursive: true, force: true });
});
const { dir, getProject, listProjects, saveProject } = await import("../src/lib/core/server");
const { installSamples } = await import("../src/lib/projects/samples");
const { deleteProject } = await import("../src/lib/projects/files");
const { stepState } = await import("../src/lib/projects/steps");
const { GET } = await import("../src/app/api/projects/route");
const { effectFor } = await import("../src/lib/sound/proceduralSound");

// whoever has just downloaded the app can render a sample: no agent has to think about its sounds first
test("every sample brings its sound effects, and the app can make each of them from its name", () => {
  for (const id of fs.readdirSync(path.join(original, "samples"))) {
    const { sfx } = JSON.parse(fs.readFileSync(path.join(original, "samples", id, "project.json"), "utf8"));
    assert.ok(sfx?.length, id);
    for (const x of sfx) assert.ok(x.source === "procedural" && effectFor(x.name), id + ": " + x.name);
  }
});

const sample = (id: string) => {
  fs.mkdirSync(path.join("samples", id, "scene"), { recursive: true });
  const project = {
    id,
    title: id,
    topic: "",
    style: "",
    seconds: 20,
    created: "2026-01-01T00:00:00.000Z",
    sample: true,
  };
  fs.writeFileSync(path.join("samples", id, "project.json"), JSON.stringify(project));
  fs.writeFileSync(path.join("samples", id, "words.json"), '[{"word":"Hi","start":0,"end":1}]');
  fs.writeFileSync(path.join("samples", id, "scene", "words.js"), "x");
  fs.writeFileSync(path.join("samples", id, "narration.txt"), "Hi");
};
const ids = async (query: string) => {
  const { items } = await (await GET(new Request("http://local/api/projects?" + query))).json();
  return items.map((c: { id: string }) => c.id).sort();
};

test("every style has exactly one sample", () => {
  const read = (file: string) => JSON.parse(fs.readFileSync(path.join(original, file), "utf8"));
  const styles = (read("styles/styles.json") as { id: string }[]).map((s) => s.id);
  const shown = fs.readdirSync(path.join(original, "samples")).map((id) => read(`samples/${id}/project.json`).style);
  assert.deepEqual(shown.sort(), styles.sort());
});

test("samples are copied once; changed, deleted and same-named ones are left alone", async () => {
  sample("one");
  sample("two");
  fs.mkdirSync(dir("two"), { recursive: true });
  saveProject({ id: "two", title: "My own", topic: "", style: "", seconds: 20, created: "2026-01-02" });
  installSamples();
  assert.equal(getProject("one")!.sample, true);
  assert.equal(stepState(getProject("one")!).voiceStale, false, "the copied text is not newer than its timing");
  assert.equal(getProject("two")!.title, "My own");
  assert.deepEqual([await ids("samples=1"), await ids("")], [["one"], ["two"]]);

  fs.writeFileSync(path.join(dir("one"), "narration.txt"), "Changed");
  sample("three"); // a later version of the app brings a new one
  installSamples();
  assert.equal(fs.readFileSync(path.join(dir("one"), "narration.txt"), "utf8"), "Changed");
  assert.equal(fs.readFileSync("samples/one/narration.txt", "utf8"), "Hi");
  deleteProject("one");
  installSamples();
  assert.deepEqual(
    listProjects()
      .map((p) => p.id)
      .sort(),
    ["three", "two"],
  );
});
