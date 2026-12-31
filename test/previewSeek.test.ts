import { test } from "node:test";
import assert from "node:assert/strict";
import { withEdit } from "../kit/edit.js";

test("preview seeks paint the latest time while direct seeks remain synchronous", async (t) => {
  const draws: number[] = [],
    queue = new Map<number, () => void>();
  let id = 0,
    receive: (event: object) => void;
  const browser = {
    window: { READY: true, renderAt: (time: number) => draws.push(time) },
    parent: {},
    addEventListener: (type: string, fn: typeof receive) => {
      if (type === "message") receive = fn;
    },
    requestAnimationFrame: (fn: () => void) => {
      queue.set(++id, fn);
      return id;
    },
    cancelAnimationFrame: (key: number) => queue.delete(key),
  };
  Object.assign(globalThis, browser);
  t.after(() => {
    for (const key of Object.keys(browser)) Reflect.deleteProperty(globalThis, key);
  });
  t.mock.method(globalThis, "setInterval", () => 0);
  await withEdit({ frames: 1, camera: { at: () => ({ pos: [0, 0, 1], pitch: 0, yaw: 0 }) } });
  const seek = (time: number) => receive({ source: browser.parent, data: { __editor: true, op: "seek", t: time } });
  seek(0);
  seek(12);
  seek(52.8);
  assert.equal(queue.size, 1);
  assert.deepEqual(draws, []);
  queue.get(id)!();
  assert.deepEqual(draws, [52.8]);
  seek(71);
  seek(12);
  queue.get(id)!();
  assert.deepEqual(draws, [52.8, 12]);
  seek(30);
  (window as unknown as { __edit: { seek(t: number): void } }).__edit.seek(0);
  assert.equal(queue.size, 0);
  assert.deepEqual(draws, [52.8, 12, 0]);
});
