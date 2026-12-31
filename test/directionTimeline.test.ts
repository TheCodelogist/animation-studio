import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Timeline } from "../src/components/editor/Timeline";
import { directionMeta } from "../kit/direction.js";
import { timelineDirection } from "../kit/directionTimeline.js";
import { directionTracks, type DirectionTracks } from "../src/lib/scene/directionTimeline";

const hit = {
  id: "lock",
  subject: "gear",
  from: 30,
  to: 59,
  target: "latch",
  contact: 59,
  sound: { at: "contact", name: "metal click", seconds: 1, syncOffset: 0.25 },
};
const message = timelineDirection({ direction: { events: [hit] } }, 60, null, 60)!;

test("direction is optional even with camera metadata, and never sends keys or scene objects", () => {
  assert.equal(timelineDirection({ kicks: [{ frame: 1, frames: 2 }] }, 60, null, 60), undefined);
  assert.equal(directionTracks(undefined, 60), undefined);
  const meta = directionMeta(
    {
      events: [{ ...hit, track: "slide", sound: { at: "peak", name: "click" } }],
      tracks: [
        {
          id: "slide",
          keys: [
            { frame: 30, value: 0 },
            { frame: 45, value: 1, ease: "hold" },
          ],
        },
      ],
    },
    60,
  );
  const packet = timelineDirection(
    { ...meta, emphasis: [{ from: 1, to: 4, mesh: "gear", check: () => {} }] },
    60,
    null,
    60,
  )!;
  assert.ok(!("tracks" in packet));
  assert.deepEqual(structuredClone(packet).accents, [{ kind: "Emphasis", from: 1, to: 4, subject: "gear" }]);
  assert.deepEqual(directionTracks(packet, 60)?.sound, [{ label: "click · lock peak", start: 1.5 }]);
});

test("all lanes use voice time once, including inclusive ends, lighting and final contact without file offset", () => {
  const meta = {
    direction: {
      events: [hit, { id: "lift", subject: "lever", effect: true, from: 0, to: 14, sound: true }],
      silences: [{ from: 15, to: 30, recovery: 15 }],
    },
    washes: [
      { frame: 30, frames: 3 },
      { frame: 45, frames: 2, amp: 1 },
    ],
    kicks: [{ frame: 59, frames: 2 }],
    shakes: [{ from: 30, frames: 15 }],
    holds: [[0, 14]],
    dissolves: [{ from: 15, frames: 6 }],
  };
  const packet = timelineDirection(
    meta,
    60,
    [
      [0, 0],
      [2, 1],
      [3, 2],
    ],
    90,
  );
  const tracks = directionTracks(structuredClone(packet), 90)!;
  assert.deepEqual(tracks.movement, [
    { label: "lift · lever", start: 0, end: 1 },
    { label: "lock · gear", start: 2, end: 3 },
  ]);
  assert.deepEqual(
    tracks.lighting.map((i) => i.label),
    ["Lighting · lever", "Wash", "Target · latch", "Flash"],
  );
  assert.equal(tracks.lighting[1].start, 1.8);
  assert.equal(tracks.lighting[3].start, 2.5);
  assert.deepEqual(
    tracks.camera.map((i) => i.label),
    ["Plan hold", "Dissolve", "Shake", "Kick"],
  );
  assert.equal(tracks.camera[3].end, 3);
  assert.deepEqual(tracks.sound, [
    { label: "lever · lift start", start: 0 },
    { label: "Music pause", start: 1, end: 2 },
    { label: "metal click · lock contact", start: 2 + (59 / 30 - 1) },
  ]);
  assert.equal(meta.direction.events[0].from, 30);
});

test("untrusted ready messages cannot inject tracks, names, invalid times or excessive counts", () => {
  const bad = (overrides: object) => assert.equal(directionTracks({ ...message, ...overrides }, 60), undefined);
  for (const field of [
    { id: "constructor" },
    { subject: "../mesh" },
    { target: "x".repeat(65) },
    { effect: 1 },
    { from: 1.5 },
    { from: NaN },
    { to: 60 },
    { contact: 29 },
    { sound: { ...hit.sound, name: "<script>" } },
  ])
    bad({ events: [{ ...hit, ...field }] });
  for (const events of [
    null,
    "hit",
    [hit, hit],
    Array(513),
    Array.from({ length: 17 }, (_, i) => ({ ...hit, id: "e" + i })),
  ])
    bad({ events });
  for (const map of [
    "warp",
    [],
    Array(16385),
    [
      [0, 0],
      [2, 0],
    ],
    [[0, Infinity]],
    [
      [0, 0],
      [4, 2],
    ],
  ])
    bad({ map });
  for (const accents of [
    Array(513),
    [null],
    [{ kind: "Arbitrary", from: 0, to: 1 }],
    [{ kind: "Kick", from: -1, to: 1 }],
    [{ kind: "Emphasis", from: 0, to: 1, subject: {} }],
  ])
    bad({ accents });
  bad({ frames: 61 });
  assert.equal(directionTracks(message, Infinity), undefined);
  assert.equal(directionTracks(message, 60)?.movement.length, 1);
});

test("the kit caps camera spans and drops malformed optional effects without losing movements", () => {
  assert.equal(
    timelineDirection(
      {
        direction: { events: [hit] },
        get kicks() {
          throw Error("bad camera");
        },
      },
      60,
      null,
      60,
    ),
    undefined,
  );
  const packet = timelineDirection(
    {
      direction: { events: [hit] },
      kicks: Array(600).fill({ frame: 1, frames: 2 }),
      shakes: [null, { from: "0", frames: 1 }, { from: NaN, frames: 1 }],
    },
    60,
    null,
    60,
  );
  const tracks = directionTracks(packet, 60)!;
  assert.equal(tracks.camera.length, 512);
  assert.ok(tracks.camera.every((i) => i.label === "Kick"));
  assert.equal(tracks.movement.length, 1);
});

test("legacy sound flags follow the same earliest sixteen cues as generated effects", () => {
  const events = Array.from({ length: 18 }, (_, i) => ({
    id: "action" + i,
    subject: "gear",
    from: i,
    to: i,
    sound: i !== 0,
  })).reverse();
  const packet = timelineDirection({ direction: { events } }, 60, null, 60);
  const sound = directionTracks(packet, 60)!.sound;
  assert.equal(sound.length, 16);
  assert.equal(sound[0].start, 1 / 30);
  assert.equal(sound.at(-1)?.start, 16 / 30);
});

test("only directed scenes display the four read-only lanes with accessible seek buttons", () => {
  const noop = () => {};
  const render = (direction?: DirectionTracks) =>
    renderToStaticMarkup(
      createElement(Timeline, {
        duration: 2,
        t: 0,
        words: [],
        scene: { shots: [], captions: [] },
        music: null,
        shots: [],
        sel: null,
        onSeek: noop,
        onSel: noop,
        onDrag: noop,
        onDragEnd: noop,
        direction,
      }),
    );
  const legacy = render(),
    directed = render(directionTracks(message, 60));
  for (const label of ["Movement", "Lighting and focus", "Camera events", "Sound sync markers"]) {
    assert.ok(!legacy.includes(label));
    assert.ok(directed.includes(label));
  }
  assert.match(directed, /aria-label="Seek to Sound sync markers · metal click · lock contact · 1.967s"/);
});
