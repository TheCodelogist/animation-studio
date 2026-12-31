import { test } from "node:test";
import assert from "node:assert/strict";
import type { Job, JobKind, JobOptions } from "../src/components/editor/jobInfo";
import { estimate, jobProgress } from "../src/components/editor/jobProgress";

const options: JobOptions = {
  depth: "lite",
  method: "auto",
  voiceMode: "tight",
  only: [],
  tones: {},
  musicPrompt: "",
  musicSource: "procedural",
  bed: "warm",
  sfxSource: "procedural",
  quality: "1080p",
  cinematic: false,
};
const started = "2026-01-01T00:00:00Z";
const at = (kind: JobKind, job: Partial<Job> | null, change: Partial<JobOptions> = {}) =>
  jobProgress({
    kind,
    options: { ...options, ...change },
    live: job && { kind, status: "running", step: "", log: [], started, ...job },
    seconds: 30,
    chars: 600,
    agent: "Claude",
    canUseCinema: true,
    now: new Date(started).getTime() + 60_000,
  });

test("a render counts its frames, then joins them", () => {
  const drawing = at("render", { step: "Render: frame 450/900 · ~2 min left" });
  assert.deepEqual([drawing.at, drawing.percent, drawing.minutesLeft, drawing.elapsed], [0, 48, 2, 60]);
  assert.equal(at("render", { step: "Joining the video" }).at, 1);
});

test("an export goes on after its last frame", () => {
  const steps = ["Preparing", "Rendering", "Joining", "Mixing", "Packaging"].map((step) => at("export", { step }));
  assert.deepEqual(
    steps.map((p) => p.at),
    [0, 1, 1, 2, 3],
  );
  assert.deepEqual(
    steps.slice(2).map((p) => p.percent),
    [95, 97, 99],
  );
});

test("a new voice shows the scene steps only when it rebuilds the scene", () => {
  assert.deepEqual(at("voice", {}).steps, ["Voice"]);
  const log = ["scene.js opened in the browser"];
  const both = at("voice", { log }, { voiceMode: "rebuild" });
  assert.equal(both.steps[both.at], "Browser check");
});

test("a job without a frame count never claims to be finished", () => {
  assert.ok(at("script", { started: "2025-12-31T00:00:00Z" }).percent <= 95);
  assert.deepEqual([at("scene", null).percent, at("scene", null).minutesLeft], [0, null]);
});

test("4K and cinematic make the estimate longer", () => {
  const time = (change: Partial<JobOptions>, canUseCinema = true) =>
    estimate({ kind: "render", options: { ...options, ...change }, live: null, seconds: 30, chars: 0, canUseCinema });
  assert.deepEqual(
    [time({}), time({ quality: "4k" }), time({ cinematic: true }), time({ cinematic: true }, false)],
    [90, 315, 180, 90],
  );
});
