import { test } from "node:test";
import assert from "node:assert/strict";
import { directionMeta } from "../kit/direction.js";
import { validateReview } from "../src/lib/scene/directionChecks";
import { codexArgs } from "../src/lib/agents/agents";

const sound = { at: "contact", name: "metal click", seconds: 1, syncOffset: 0.1 };
const event = { id: "gear-lock", subject: "gear", from: 10, to: 89, contact: 89, sound };
const info = { frames: 90, targets: [], effects: [], text: [] };
const read = (direction: unknown) => validateReview({ ...info, direction }, 90).audio!;

test("legacy scenes omit direction, earlier contact flags still work and quiet plans stay quiet", () => {
  assert.deepEqual(directionMeta(undefined, 90), {});
  assert.deepEqual(read({ events: [] }).cues, []);
  assert.deepEqual(read({ events: [{ ...event, sound: false }] }).cues, []);
  assert.equal(read({ events: [{ ...event, sound: true }] }).cues[0].frame, 89);
});

test("only bounded data fields survive the stage and trusted review boundary", () => {
  const direction = {
    events: [
      {
        ...event,
        sound: {
          ...sound,
          get url() {
            throw Error("getter");
          },
        },
      },
    ],
    silences: [{ from: 60, to: 89, recovery: 12, gain: Infinity }],
  };
  const clean = JSON.parse(JSON.stringify(directionMeta(direction, 90))).direction;
  assert.deepEqual(clean, { events: [event], silences: [{ from: 60, to: 89, recovery: 12 }] });
  assert.deepEqual(read(clean).cues, [
    { eventId: "gear-lock", frame: 89, name: "metal click", seconds: 1, syncOffset: 0.1 },
  ]);
  assert.throws(
    () =>
      read({
        events: [
          {
            ...event,
            get sound() {
              throw Error("getter");
            },
          },
        ],
      }),
    /Invalid sound/,
  );
});

test("malformed or ambiguous sound metadata is rejected even on a forged browser response", () => {
  for (const bad of [
    null,
    1,
    "click",
    {},
    [],
    { ...sound, at: "end" },
    { ...sound, name: "bad\nname" },
    { ...sound, name: "x".repeat(41) },
    { ...sound, seconds: Infinity },
    { ...sound, seconds: 0.49 },
    { ...sound, seconds: 5 },
    { ...sound, syncOffset: -1 },
    { ...sound, syncOffset: 1 },
    { ...sound, syncOffset: "0" },
    { ...sound, syncOffset: NaN },
    { ...sound, at: "peak" },
  ])
    assert.throws(() => read({ events: [{ ...event, sound: bad }] }));
  for (const bad of [
    { id: "constructor" },
    { id: "../a" },
    { contact: 90 },
    { contact: undefined },
    { to: 90 },
    { sound: { ...sound, at: "peak" }, track: "missing" },
  ])
    assert.throws(() => read({ events: [{ ...event, ...bad }] }));
  assert.throws(() => read({ events: [event, event] }));
  assert.throws(() => validateReview({ ...info, direction: { events: [event] } }, 30), /duration/);
  assert.throws(() => read({ events: Array.from({ length: 17 }, (_, i) => ({ ...event, id: "id" + i })) }));
  assert.throws(() => read({ events: Array(513) }));
});

test("music silences have finite, bounded scene frames and a positive recovery", () => {
  const gap = { from: 20, to: 60, recovery: 15 };
  for (const bad of [
    null,
    {},
    Array(17).fill(gap),
    ...[
      { from: -1 },
      { to: 20 },
      { to: 90 },
      { recovery: 0 },
      { recovery: 301 },
      { recovery: "1" },
      { recovery: 1.5 },
      { to: NaN },
    ].map((x) => [{ ...gap, ...x }]),
  ])
    assert.throws(() => read({ events: [], silences: bad }));
});

test("movement metadata does not expand the animation workspace or enable network tools", () => {
  const args = codexArgs({}, [], { cwd: "/sandbox/projects/example", jail: true });
  assert.equal(args[args.indexOf("--sandbox") + 1], "workspace-write");
  for (const flag of [
    "sandbox_workspace_write.network_access=false",
    "sandbox_workspace_write.writable_roots=[]",
    "sandbox_workspace_write.exclude_slash_tmp=true",
    "web_search=disabled",
  ])
    assert.ok(args.includes(flag));
  assert.match(args.join(" "), /Only change scene files, narration.txt and edit\/request.json/);
  assert.doesNotMatch(args.join(" "), /direction\.json|audio\/sfx/);
});
