import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { stopLeftovers, trackAgent } from "../src/lib/core/leftovers";

process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "leftovers-")));
const alive = (pid: number) => {
  const r = spawnSync("ps", ["-o", "stat=", "-p", String(pid)], { encoding: "utf8" }).stdout.trim();
  return !!r && !r.startsWith("Z");
};
const files = () => fs.readdirSync("data/agents");

test("the next start ends only agents whose app is gone", { skip: process.platform === "win32" }, async () => {
  const p = trackAgent(spawn("sleep", ["60"]), "sleep"),
    closed = new Promise((r) => p.once("close", r)),
    file = path.join("data/agents", String(p.pid));
  stopLeftovers();
  assert.ok(alive(p.pid!), "an agent of a running app stays");
  fs.writeFileSync(file, "999999 codex"); // the number now belongs to another program
  stopLeftovers();
  assert.ok(alive(p.pid!));
  assert.deepEqual(files(), []);
  fs.writeFileSync(file, "999999 sleep");
  stopLeftovers();
  await closed;
  assert.ok(!alive(p.pid!));
  assert.deepEqual(files(), []);
});
