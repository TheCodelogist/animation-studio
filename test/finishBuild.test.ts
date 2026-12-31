import fs from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { finishBuild } from "../src/lib/projects/finishBuild";
import type { Project } from "../src/lib/core/server";
import { makeSfx, NoMatchingEffects } from "../src/lib/sound/sfx";

process.env.APP_DB = ":memory:"; // read when the database is first used

function build(needed = true, failure?: Error) {
  const project: Project = { id: "unit", title: "", topic: "", style: "", seconds: 10, created: "", stage: "voice" };
  const events: string[] = [];
  const record = (message: string) => {
    events.push(message);
  };
  const services = {
    saveProject: (p: Project) => record(`saved ${p.stage}`),
    makePoster: async () => "poster",
    needsEffects: () => {
      record("checked");
      return needed;
    },
    makeSfx: async (id: string, source: string) => {
      record(`${id} ${source}`);
      if (failure) throw failure;
    },
  };
  const run = (stage: Project["stage"] = "voice") => finishBuild(project, "", stage, record, record, services);
  return { project, events, run };
}

test("a successful build saves the scene before requesting local effects once", async () => {
  const { run, events } = build();
  await run();
  assert.deepEqual(events, [
    "saved scene",
    "checked",
    "Adding sound effects",
    "unit procedural",
    "Added local sound effects.",
  ]);
});

test("existing clips and intentionally quiet scenes skip the sound step", async () => {
  const { run, events } = build(false);
  await run();
  assert.deepEqual(events, ["saved scene", "checked"]);
});

test("resuming after scene completion does not retry effects", async () => {
  const { run, events } = build();
  await run("scene");
  assert.deepEqual(events, ["saved scene"]);
});

test("missing sounds and planner failures leave the build ready to open", async () => {
  for (const error of [new NoMatchingEffects(), new Error("failed\nmore details")]) {
    const { run, project, events } = build(true, error);
    await run();
    assert.equal(project.stage, "scene");
    assert.deepEqual(events.slice(0, 4), ["saved scene", "checked", "Adding sound effects", "unit procedural"]);
    assert.equal(events.length, 5);
    assert.match(events[4], /^Automatic sound effects skipped: .+\.$/);
  }
});

test("automatic procedural effects never infer cues for an undirected scene", async (t) => {
  t.mock.method(fs, "readFileSync", () => JSON.stringify({ list: [] }));
  const noop = () => {};
  await assert.rejects(
    makeSfx("unit", "procedural", noop, noop, "", false, undefined, { cuesOnly: true }),
    NoMatchingEffects,
  );
});
