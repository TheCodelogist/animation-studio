import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "stop-job-")));
process.chdir(root);
const { dir, getJob, run, saveProject, startJob, stopJob } = await import("../src/lib/core/server");
const { startStep } = await import("../src/lib/projects/steps");
after(() => fs.rmSync(root, { recursive: true, force: true }));

const wait = async (ready: () => boolean) => {
  for (let i = 0; i < 200 && !ready(); i++) await new Promise((r) => setTimeout(r, 25));
  assert.ok(ready());
};
const project = (id: string) => {
  fs.mkdirSync(dir(id), { recursive: true });
  saveProject({ id, title: id, topic: "", style: "", seconds: 20, created: "2026-01-01" });
};
// writes its number, then never ends by itself
const endless = `require("node:fs").writeFileSync("pid", String(process.pid)); setInterval(() => {}, 1000)`;
const alive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

test("Stop ends the program of the job, puts the files back and does not go on", async () => {
  project("one");
  const words = path.join(dir("one"), "words.json");
  fs.writeFileSync(words, "before");
  let wentOn = false;
  startStep("one", "voice", async (_log, step) => {
    fs.writeFileSync(words, "half made");
    await run(process.execPath, ["-e", endless], dir("one")).catch(() => {}); // an optional part: its error is ignored
    step("the next part");
    wentOn = true;
  });
  const file = path.join(dir("one"), "pid");
  await wait(() => fs.existsSync(file) && !!fs.readFileSync(file, "utf8"));
  assert.equal(stopJob("one"), true);
  await wait(() => getJob("one")!.status !== "running");
  const job = getJob("one")!;
  assert.deepEqual([job.status, job.stopped, wentOn], ["error", true, false]);
  assert.match(job.error!, /^Stopped/);
  assert.equal(fs.readFileSync(words, "utf8"), "before");
  assert.equal(alive(Number(fs.readFileSync(file, "utf8"))), false);
});

test("Stop touches only its own video, and an ended job cannot be stopped", async () => {
  project("two");
  project("three");
  const other = Promise.withResolvers<void>();
  startJob("two", "render", () => other.promise);
  assert.equal(stopJob("three"), false);
  other.resolve();
  await wait(() => getJob("two")!.status === "done");
  assert.equal(getJob("two")!.stopped, undefined);
  assert.equal(stopJob("two"), false);
});
