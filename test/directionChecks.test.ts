import { test } from "node:test";
import assert from "node:assert/strict";
import { cameraPath } from "../kit/camera.js";
import { cameraEffects } from "../kit/review.js";
import { directionMeta } from "../kit/direction.js";
import {
  overlapWarnings,
  pictureWarnings,
  readSample,
  reviewFrames,
  reviewSheets,
  sheetLayout,
  reviewWarnings,
  seekError,
  validateReview,
} from "../src/lib/scene/directionChecks";

const move = { id: "hit", subject: "hammer", from: 30, peak: 39, contact: 48, to: 60 };
const track = {
  id: "swing",
  keys: [
    { frame: 30, value: 0 },
    { frame: 60, value: 1 },
  ],
};
const info = { frames: 300, direction: { events: [move] }, payoff: 280, targets: ["hammer"], text: [], effects: [] };
const plan = validateReview(info, 300);
const picture = (frame: number, brightness = [50, 110, 90, 140]) => ({ frame, brightness });

test("review revalidates track keys, references, ranges and counts at the browser boundary", () => {
  const check = (changes: object, tracks: unknown = [track]) =>
    validateReview({ ...info, direction: { events: [{ ...move, ...changes }], tracks } }, 300);
  assert.deepEqual(check({ target: "hammer", track: "swing" }).tracks, ["swing"]);
  assert.throws(
    () => validateReview({ ...info, targets: [], direction: { events: [{ ...move, target: "handle" }] } }, 300),
    /missing target/,
  );
  assert.throws(() => check({ track: "absent" }), /missing track/);
  for (const bad of [
    { id: "a/b" },
    { from: Infinity },
    { peak: 10 },
    { contact: 61 },
    { to: 300 },
    { target: "constructor" },
    { sound: "true" },
    { effect: 1 },
    { chars: 0 },
    { chars: 1025 },
    { track: {} },
  ])
    assert.throws(() => check(bad));
  for (const keys of [
    [],
    [{ frame: 1, value: NaN }],
    [{ frame: 10, value: [Infinity, 1] }],
    [{ frame: 300, value: 1 }],
    [...track.keys].reverse(),
    Array(4097),
  ])
    assert.throws(() => check({}, [{ ...track, keys }]));
  assert.throws(() => check({}, [track, track]));
  assert.throws(() => check({}, Array(513)));
  assert.throws(() => validateReview({ ...info, direction: { events: Array(513) } }, 300));
  assert.throws(() =>
    validateReview(
      {
        ...info,
        map: [
          [0, 0],
          [1, NaN],
        ],
      },
      300,
    ),
  );
  assert.throws(() => validateReview({ ...info, targets: ["unrelated"] }, 300));
  assert.throws(() => validateReview({ ...info, frames: Infinity }, 300));
  assert.deepEqual(info.direction.events[0], move);
});

test("legacy direction stays optional and a subject name alone does not require a mesh", () => {
  assert.deepEqual(directionMeta(undefined, 300), {});
  const old = { id: "turn", subject: "gear", from: 0, to: 299 };
  const raw = directionMeta({ events: [old] }, 300);
  assert.deepEqual(raw.direction, { events: [old] });
  assert.deepEqual(reviewWarnings(validateReview({ ...info, ...raw, targets: [] }, 300), [], "", false), []);
});

test("sample opening, payoff, final frame, movement and even intervals within a fixed budget", () => {
  const { stills, scan } = reviewFrames(plan);
  for (const f of [0, 25, 30, 39, 48, 60, 75, 125, 175, 225, 275, 280, 299]) assert.ok(stills.includes(f));
  for (const f of [47, 48, 49]) assert.ok(scan.includes(f));
  assert.deepEqual(
    stills,
    [...new Set(stills)].sort((a, b) => a - b),
  );
  const long = reviewFrames({
    ...plan,
    frames: 100000,
    events: Array.from({ length: 512 }, (_, i) => ({
      ...move,
      from: i * 100,
      peak: i * 100 + 10,
      contact: i * 100 + 20,
      to: i * 100 + 30,
    })),
  });
  assert.ok(long.stills.length <= 23 && long.scan.length <= 500);
  assert.deepEqual(reviewFrames({ ...plan, events: [], payoff: undefined, frames: 1 }), { stills: [0], scan: [0] });
});

test("two bounded sheets cover every sample once with six priority tiles", () => {
  const { stills } = reviewFrames(plan);
  const groups = reviewSheets(stills, plan, [175]);
  assert.deepEqual(groups[0], [0, 39, 48, 175, 280, 299]);
  assert.deepEqual(
    groups.flat().sort((a, b) => a - b),
    stills,
  );
  for (let count = 1; count <= 23; count++) {
    const frames = Array.from({ length: count }, (_, i) => i);
    const sheets = reviewSheets(frames);
    assert.ok(sheets.length <= 2 && sheets[0].length <= 6);
    assert.deepEqual(
      sheets.flat().sort((a, b) => a - b),
      frames,
    );
    for (const sheet of sheets)
      for (const landscape of [true, false]) {
        const { columns, rows, width, height } = sheetLayout(sheet.length, landscape);
        assert.ok(columns * rows >= sheet.length);
        assert.equal(width / height, landscape ? 16 / 9 : 9 / 16);
        assert.ok(columns * width <= 1536 && rows * height <= 1536);
      }
  }
});

test("voice remapping applies once to payoff, cues, effects and reading spans", () => {
  const warped = validateReview(
    {
      ...info,
      map: [
        [0, 0],
        [20, 10],
      ],
      effects: [{ from: 39, to: 42 }],
      text: [{ chars: 12, from: 10, to: 24, box: [0.2, 0.2, 0.8, 0.4] }],
    },
    600,
  );
  assert.equal(warped.payoff, 560);
  assert.deepEqual(warped.events[0], { ...move, from: 60, peak: 78, contact: 96, to: 120 });
  assert.deepEqual(warped.effects, [{ from: 78, to: 84 }]);
  assert.equal(warped.text[0].from, 20);
  assert.equal(move.contact, 48);
});

test("only repeated seek mismatches are errors, including colour changes at constant brightness", () => {
  const a = [30, 40, 50],
    b = [40, 30, 50];
  assert.equal(seekError(30, a, a, a, a), "");
  assert.equal(seekError(30, a, b, a, a), "");
  assert.equal(seekError(30, a, [30, 40, 51], a, [30, 40, 51]), "");
  assert.match(seekError(30, a, b, a, b), /1s.*repeatedly/);
  const pixels = Array(4096).fill(100);
  const result = readSample({ pixels, boxes: [null] }, 30, ["hammer"]);
  assert.ok(Math.abs(result.brightness[0] - 100) < 1e-6);
  assert.throws(() => readSample({ pixels, boxes: [[0, NaN, 1, 1]] }, 30, ["hammer"]));
  pixels[0] = null;
  assert.throws(() => readSample({ pixels, boxes: [] }, 30, []));
});

test("blank, clipped and static warnings identify times without mistaking equal means for stillness", () => {
  assert.match(pictureWarnings([picture(45, [92, 92, 92])], [])[0], /1.5s.*blank/);
  assert.match(pictureWarnings([picture(90, [0, 255, 255, 0])], [])[0], /3s.*clipping/);
  const sequence = [0, 15, 30, 45, 60].map((f) => picture(f));
  assert.match(pictureWarnings(sequence, [])[0], /0s–2s.*static/);
  sequence[2].brightness.reverse();
  assert.deepEqual(pictureWarnings(sequence, []), []);
  assert.deepEqual(pictureWarnings([picture(0), picture(150)], []), []);
});

test("rapid lighting changes and transient flashes are advisory except during declared effects", () => {
  const bright = picture(30, [190, 210, 230, 240]);
  const flash = [picture(29), bright, picture(31)];
  assert.match(pictureWarnings(flash.slice(0, 2), [])[0], /lighting/);
  assert.match(pictureWarnings(flash, [])[0], /1s.*flash/);
  assert.deepEqual(pictureWarnings(flash, [{ from: 30, to: 30 }]), []);
  const effect = validateReview({ ...info, direction: { events: [{ ...move, effect: true }] } }, 300);
  assert.deepEqual(pictureWarnings(flash, effect.effects), []);
});

test("movement warnings cover contacts, unused tracks, concurrent starts and gaps after overlapping moves", () => {
  const events = Array.from({ length: 4 }, (_, i) => ({ ...move, id: "hit" + i, to: i ? 60 : 210 }));
  const busy = validateReview({ ...info, direction: { events, tracks: [track] } }, 300);
  const warnings = reviewWarnings(
    busy,
    [30, 45, 60].map((f) => picture(f)),
    "",
    false,
  ).join("\n");
  assert.match(warnings, /1.6s.*contact sound/);
  assert.match(warnings, /Unused movement track swing/);
  assert.match(warnings, /no visible movement/);
  assert.match(warnings, /4 simultaneous/);
  assert.doesNotMatch(warnings, /inactive/);
  const quiet = reviewWarnings({ ...plan, events: [{ ...move, sound: true }] }, [], "", false).join("\n");
  assert.match(quiet, /2.03s–10s inactive/);
  assert.doesNotMatch(quiet, /contact sound/);
});

test("framing thresholds respect wide compositions and deliberate close-ups", () => {
  const warnings = (bounds: number[], style: string) =>
    reviewWarnings(plan, [{ ...picture(48), boxes: new Map([["hammer", bounds]]) }], style, false).join("\n");
  const small = [0.4, 0.4, 0.46, 0.46],
    crop = [-0.5, 0, 0.5, 1];
  assert.match(warnings(small, "feature-3d"), /too small/);
  assert.doesNotMatch(warnings(small, "isometric"), /too small/);
  assert.match(warnings(crop, "feature-3d"), /cropped/);
  assert.doesNotMatch(warnings(crop, "microscope"), /cropped/);
});

test("caption safe areas follow the format and reading time includes the last frame", () => {
  const text = [{ chars: 10, from: 30, to: 43, box: [0.1, 0.8, 0.8, 0.85] }];
  const warnings = reviewWarnings({ ...plan, text }, [], "", false).join("\n");
  assert.match(warnings, /1s text outside/);
  assert.match(warnings, /1s text may be too brief/);
  text[0].to++;
  assert.doesNotMatch(reviewWarnings({ ...plan, text }, [], "", true).join("\n"), /text/);
});

test("camera flashes and through washes exempt their actual frames", () => {
  const camera = cameraPath({ pos: [0, 0, 6] })
    .through(40, { pos: [0, 0, 3] })
    .flash(30, 2);
  const effects = cameraEffects(camera.meta(41), 41);
  assert.deepEqual(effects, [
    { from: 17, to: 20 },
    { from: 30, to: 31 },
  ]);
  const burst = (f: number) => [picture(f - 1), picture(f, [200, 250, 220, 240]), picture(f + 1)];
  assert.deepEqual(pictureWarnings(burst(18), effects), []);
  assert.deepEqual(pictureWarnings(burst(30), effects), []);
  assert.match(pictureWarnings(burst(35), effects)[0], /flash/);
});

test("named labels use their projected bounds and declared reading span", () => {
  const label = validateReview({ ...info, direction: { events: [{ ...move, chars: 30 }] } }, 300);
  const samples = [{ ...picture(48), boxes: new Map([["hammer", [0.2, 0.1, 0.55, 0.2]]]) }];
  const warnings = reviewWarnings(label, samples, "blueprint", false).join("\n");
  assert.match(warnings, /text outside/);
  assert.match(warnings, /too brief/);
});

test("overlap warnings name each pair once and reject bad data", () => {
  const o = { a: "cat", b: "phone", at: [0, 1, 2] };
  assert.deepEqual(
    overlapWarnings([
      { frame: 30, found: [o, o] },
      { frame: 60, found: [o] },
    ]),
    ["cat and phone pass through each other at 1s and 1 more frames, near [0, 1, 2]"],
  );
  assert.throws(() => overlapWarnings([{ frame: 0, found: [{ ...o, at: ["x"] }] }]));
  assert.throws(() => overlapWarnings([{ frame: 0, found: null }]));
});
