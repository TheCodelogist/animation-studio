import { test } from "node:test";
import assert from "node:assert/strict";
import { cameraPath, project } from "../kit/camera.js";
import { applyShots } from "../kit/edit.js";
import { focusTrack, frameSubject, track } from "../kit/direction.js";

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);

test("visible width uses the vertical FOV and the output aspect ratio", () => {
  const look = [1, 2, 3];
  for (const aspect of [9 / 16, 16 / 9]) {
    for (const fov of [30, 50, 90]) {
      const shot = frameSubject({ look, width: 6, aspect, fov });
      near(shot.distance * 2 * Math.tan((fov * Math.PI) / 360) * aspect, 6);
      near(shot.pos[2], 3 + shot.distance);
      if (fov === 90) near(shot.distance, 3 / aspect);
      assert.equal(cameraPath(shot).at(0).fov, fov);
    }
  }
  const portrait = cameraPath(frameSubject({ look, width: 6, aspect: 9 / 16 })).at(0);
  near(project(portrait, [-2, 2, 3]).x, 0);
  near(project(portrait, [4, 2, 3]).x, 1080);
});

test("the viewing direction is normalised and the named target stays centred", () => {
  const shot = frameSubject({ look: [4, 6, 1], direction: [3, 4, 0], width: 10, aspect: 1, fov: 90 });
  near(shot.pos[0], 1);
  near(shot.pos[1], 2);
  const centre = project(cameraPath(shot).at(0), shot.look);
  near(centre.x, 540);
  near(centre.y, 960);
  near(centre.depth, 5);
});

test("impossible framing and missing or malformed subjects are rejected", () => {
  const valid = { look: [0, 0, 0], width: 4, aspect: 1 };
  for (const bad of [
    { fov: 180 },
    { fov: -1 },
    { width: 0 },
    { aspect: Infinity },
    { aspect: 0 },
    { look: [0, 1] },
    { direction: [0, NaN, 1] },
    { direction: [0, 0, 0] },
  ])
    assert.throws(() => frameSubject({ ...valid, ...bad }));
  const keys = [{ frame: 0, subject: "gear" }];
  assert.throws(() => focusTrack({}, keys), /subject/);
  assert.throws(() => focusTrack({ gear: [0, 0] }, keys), /3D/);
  assert.throws(() => focusTrack({ gear: track([{ frame: 0, value: 1 }]) }, keys).at(0), /3D/);
});

test("focus eases between live subjects, tracks after handover and seeks backwards", () => {
  const gear = track([
    { frame: 0, value: [0, 4, 0] },
    { frame: 40, value: [40, 4, 0] },
  ]);
  const focus = focusTrack({ latch: [0, 0, 0], gear }, [
    { frame: 10, subject: "latch" },
    { frame: 30, subject: "gear" },
  ]);
  assert.deepEqual(focus.at(0), [0, 0, 0]);
  assert.deepEqual(focus.at(20), [10, 2, 0]);
  assert.deepEqual(focus.at(30), [30, 4, 0]);
  assert.deepEqual(focus.at(35), [35, 4, 0]);
  assert.ok(focus.at(15)[1] < 1);
  assert.deepEqual(focus.at(20), [10, 2, 0]);
});

test("editor camera holds take precedence over framing and leave the underlying path intact", () => {
  const frame = (x: number) => frameSubject({ look: [x, 2, 0], width: 4, aspect: 16 / 9 });
  const path = cameraPath(frame(0)).key(60, frame(6));
  const hold = { from: 5, to: 55, pos: [1, 5, 7], yaw: 0.3, pitch: 0.1, fov: 30 };
  const mid = path.at(30),
    edited = applyShots(mid, [hold], 30);
  assert.deepEqual(edited.pos, hold.pos);
  assert.equal(edited.fov, 30);
  near(edited.yaw, hold.yaw);
  assert.deepEqual(path.at(30), mid);
  assert.deepEqual(applyShots(path.at(60), [hold], 60), path.at(60));
});
