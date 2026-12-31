import assert from "node:assert/strict";
import { test } from "node:test";

// the face is painted on a canvas: a context that accepts every call is enough here
const context = new Proxy({} as Record<string, unknown>, { get: (o, k) => o[k as string] ?? (() => {}) });
(globalThis as any).document = { createElement: () => ({ getContext: () => context }) };

test("block buddies stand on the ground, reach what they touch and draw the same frame twice", async () => {
  const THREE = await import("three" as string);
  const { createBuddy, rain, run, mixPose, JUMP, FACE_NAMES } = await import(
    "../styles/block-buddies/blocky.js" as string
  );
  const look = { top: "#2f7df0", top2: "#1f57bd", legs: "#39405a", hair: "#6b3a1e", style: "spiky" };
  const buddy = createBuddy(new THREE.Group(), look);
  const lowest = () =>
    Math.min(...buddy.legs.map((leg: unknown[]) => new THREE.Box3().setFromObject(leg[1], true).min.y));

  for (const face of FACE_NAMES) {
    buddy.pose({ at: [0, 1, 0], legL: [1.5, 0, 1.2], face });
    assert.ok(Math.abs(lowest() - 1) < 1e-3, face);
  }
  assert.throws(() => buddy.pose({ face: "nope" }), /have: calm/);

  buddy.pose({ at: [0, 0, 0] });
  const near = new THREE.Vector3(0.5, 1.7, 0.55);
  assert.ok(buddy.touch(0, near).hand(0).distanceTo(near) < 1e-3);
  assert.ok(Number.isFinite(buddy.touch(1, new THREE.Vector3(0, 90, 0)).hand(1).y)); // out of reach: a straight arm

  const hand = () =>
    buddy
      .pose(mixPose(run(1.2), JUMP, 0.4))
      .hand(1)
      .toArray();
  const first = hand();
  buddy.pose(run(4));
  assert.deepEqual(hand(), first);

  const child = createBuddy(new THREE.Group(), { ...look, scale: 0.7 }).pose({
    at: [0, 1, 0],
    lift: 0.5,
    face: "sad",
    mouth: "talk",
  });
  assert.ok(Math.abs(new THREE.Box3().setFromObject(child.legs[0][1], true).min.y - 1.5) < 1e-3);
  createBuddy(new THREE.Group(), { ...look, style: "long", patch: "#ffb648" }).pose({ face: "sad", tear: 0.5 });
  const fall = rain(new THREE.Group(), 16, 50);
  const drops = () => [...fall(1.3, [2, 0, 0]).instanceMatrix.array];
  const before = drops();
  fall(7);
  assert.deepEqual(drops(), before);
});
