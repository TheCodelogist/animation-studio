import { test } from "node:test";
import assert from "node:assert/strict";
import { pchip } from "../kit/camera.js";
import { directionMeta, follow, stagger, track } from "../kit/direction.js";

test("tracks require increasing scene frames, consistent values and valid move options", () => {
  const first = { frame: 2, value: 0 };
  assert.throws(() => track([]), /keys/);
  for (const frame of [-1, 1, 2, 3.5, NaN, Infinity, "4"])
    assert.throws(() => track([first, { frame, value: 1 }]), /frames/);
  for (const value of [NaN, Infinity, "red", "#12345g", [], [0, NaN], [0, , 0]])
    assert.throws(() => track([{ frame: 0, value }]), /values/);
  for (const value of [[1, 2], "#ffffff"]) assert.throws(() => track([first, { frame: 5, value }]), /values/);
  assert.throws(
    () =>
      track([
        { frame: 0, value: [0, 1] },
        { frame: 5, value: [1, 2, 3] },
      ]),
    /values/,
  );
  assert.throws(() => track([{ ...first, ease: "constructor" }]), /easing/);
  assert.throws(() => track([{ ...first, anticipate: "yes" }]), /anticipation/);
  assert.throws(() => track([first]).at(NaN), /frame/);
});

test("default curves match camera PCHIP, clamp at both ends and seek in any order", () => {
  const frames = [3, 10, 32, 45],
    values = [2, 5, -4, -6];
  const curve = pchip(frames, values),
    motion = track(frames.map((frame, i) => ({ frame, value: values[i] })));
  for (const f of [45, 3, 32, 9.5, 31.75, -10, 99, 10, 9.5]) assert.equal(motion.at(f), curve(f));
  assert.equal(track([{ frame: 9, value: 2 }]).at(-1), 2);
});

test("vectors are independent snapshots and colours interpolate by channel with bounded overshoot", () => {
  const start = [1, 2, 3],
    move = track([
      { frame: 0, value: start },
      { frame: 10, value: [5, 0, 7] },
    ]);
  start[0] = 99;
  move.at(0)[1] = 99;
  assert.deepEqual(move.at(0), [1, 2, 3]);
  assert.deepEqual(move.at(5), [3, 1, 5]);
  const tint = track([
    { frame: 0, value: "#ff0000" },
    { frame: 10, value: "#0000ff" },
    { frame: 20, value: "#00ff00", ease: "settle" },
  ]);
  assert.equal(tint.at(18), "#00ff00");
  assert.equal(tint.at(0), "#ff0000");
  assert.equal(tint.at(10), "#0000ff");
  assert.equal(
    track([
      { frame: 0, value: "#ff0000" },
      { frame: 10, value: "#0000ff" },
    ]).at(5),
    "#800080",
  );
});

test("destination presets shape the move and hit exact keys, including a held step", () => {
  const move = (ease: string) =>
    track([
      { frame: 0, value: 0 },
      { frame: 20, value: 1, ease },
    ]);
  for (const ease of ["soft", "snap", "launch", "fall", "settle", "hold"]) {
    assert.equal(move(ease).at(0), 0);
    assert.equal(move(ease).at(20), 1);
  }
  assert.equal(move("soft").at(10), 0.5);
  assert.ok(move("snap").at(5) < move("soft").at(5));
  assert.ok(move("launch").at(10) > 0.5);
  assert.ok(move("fall").at(10) < 0.5);
  assert.ok(move("settle").at(15) > 1);
  assert.equal(move("hold").at(19.999), 0);
});

test("anticipation reverses along the travel vector inside the move, stagger delays each copy", () => {
  const move = track([
    { frame: 10, value: [8, 0] },
    { frame: 30, value: [0, 16], anticipate: true },
  ]);
  const third = stagger(move, 2, 3);
  assert.deepEqual(move.at(10), [8, 0]);
  assert.deepEqual(move.at(14), [9, -2]);
  assert.deepEqual(move.at(30), [0, 16]);
  for (const f of [36, 20, 0, 22.5, 20]) assert.deepEqual(third.at(f), move.at(f - 6));
  assert.throws(() => stagger(move, -1, 3), /index/);
});

test("follow lags, overshoots, damps and settles exactly without playback history", () => {
  const step = track([
    { frame: 0, value: 0 },
    { frame: 5, value: 10, ease: "hold" },
  ]);
  const tail = follow(step, { frames: 18 });
  assert.equal(tail.at(23), 10);
  assert.equal(tail.at(5), 0);
  assert.ok(tail.at(11) > 10 && tail.at(17) < 10);
  assert.ok(Math.abs(tail.at(17) - 10) < Math.abs(tail.at(11) - 10));
  const pair = follow(
    track([
      { frame: 0, value: [0, 0] },
      { frame: 5, value: [10, -10], ease: "hold" },
    ]),
  );
  const seeks = [18.75, 2, 7, 10, 100, 7, 18.75];
  const snapshots = seeks.map((f) => pair.at(f));
  for (let f = 0; f <= 30; f++) pair.at(f);
  assert.deepEqual(
    seeks.map((f) => pair.at(f)),
    snapshots,
  );
  assert.deepEqual(pair.at(11), [tail.at(11), -tail.at(11)]);
  assert.throws(() => follow(step, { frames: Infinity }), /frames/);
});

test("optional metadata omits legacy plans and copies only bounded, serialisable event fields", () => {
  assert.deepEqual(directionMeta(undefined, 30), {});
  const span = { id: "open-1", subject: "lid", from: 0, to: 29 };
  const event = {
    ...span,
    toJSON: () => {
      throw new Error("unexpected callback");
    },
  };
  const meta = directionMeta({ events: [event], extra: BigInt(42) }, 30);
  event.to = 60;
  assert.deepEqual(JSON.parse(JSON.stringify(meta)), { direction: { events: [span] } });
  const getter = {
    ...span,
    get id() {
      throw new Error("unexpected getter");
    },
  };
  assert.throws(() => directionMeta({ events: [getter] }, 30), /Invalid plan.direction event/);
  assert.throws(() => directionMeta({ events: [span] }, Infinity), /scene length/);
  for (const events of [null, "invalid", Array(513), [null], [span, span]])
    assert.throws(() => directionMeta({ events }, 30), /direction/);
  for (const bad of [
    { from: -1 },
    { from: 10, to: 9 },
    { to: 30 },
    { to: "1" },
    { from: NaN },
    { to: 1.5 },
    { id: {} },
    { id: "__proto__" },
    { subject: "constructor" },
    { subject: "a".repeat(65) },
    { id: "bad/name" },
  ])
    assert.throws(() => directionMeta({ events: [{ ...span, ...bad }] }, 30), /event/);
});
