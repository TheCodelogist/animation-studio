import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const original = process.cwd(),
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "store-")));
process.chdir(tmp);
process.env.APP_DB = path.join(tmp, "test.db");
fs.mkdirSync("projects");
after(() => {
  process.chdir(original);
  fs.rmSync(tmp, { recursive: true, force: true });
});
const { dir, getProject, listProjects, recordSpend, saveProject, spendsOf } = await import("../src/lib/core/server");
const { recordTime } = await import("../src/lib/projects/projectStore");
const { withRollback, RECORD } = await import("../src/lib/projects/steps");
const { deleteProject } = await import("../src/lib/projects/files");

const base = { title: "T", topic: "", style: "", seconds: 20, created: "2026-01-01" };
const copied = (id: string, files: Record<string, string>) => {
  fs.mkdirSync(dir(id), { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir(id), name), text);
};

test("a folder that is copied in is read once, and its files stay", () => {
  copied("old", { "project.json": JSON.stringify({ ...base, id: "old", notes: 'it\'s "quoted" 🎬' }) });
  copied("broken", { "project.json": "{" });
  copied("empty", {});
  const [p, ...rest] = listProjects();
  assert.deepEqual([p.id, p.notes, rest.length], ["old", 'it\'s "quoted" 🎬', 0]);
  assert.ok(recordTime("old") > 0);
  fs.writeFileSync(path.join(dir("old"), "project.json"), JSON.stringify({ ...base, id: "old", title: "Stale" }));
  assert.equal(getProject("old")!.title, "T");
});

test("two holders of one record keep each other's changes", () => {
  saveProject({ ...base, id: "two", notes: "n" });
  const job = getProject("two")!,
    step = getProject("two")!;
  step.sfx = [];
  delete step.notes;
  saveProject(step);
  job.stage = "done";
  saveProject(job);
  const now = getProject("two")!;
  assert.deepEqual([now.stage, now.sfx, now.notes], ["done", [], undefined]);
  job.title = "New"; // a second save by the same holder
  saveProject(job);
  assert.deepEqual([getProject("two")!.title, getProject("two")!.sfx], ["New", []]);
});

test("a failed step puts the record back", async () => {
  saveProject({ ...base, id: "back", title: "Before" });
  const failing = withRollback("back", [RECORD], async () => {
    saveProject({ ...getProject("back")!, title: "After" });
    throw new Error("stop");
  });
  await assert.rejects(failing, /stop/);
  assert.equal(getProject("back")!.title, "Before");
});

test("deleting a video removes its record, job and costs; a late cost does not come back", () => {
  saveProject({ ...base, id: "gone" });
  recordSpend("gone", { kind: "codex", what: "x", units: 1, usd: 0 });
  deleteProject("gone");
  recordSpend("gone", { kind: "codex", what: "x", units: 1, usd: 0 });
  assert.deepEqual([getProject("gone"), spendsOf("gone")], [null, []]);
  recordSpend(null, { kind: "codex", what: "topics", units: 1, usd: 0 });
  assert.equal(spendsOf(".helpers").length, 1);
});

test("a bad id is refused", () => {
  assert.throws(() => getProject("../x"), /bad project id/);
});
