import { test } from "node:test";
import assert from "node:assert/strict";
import { seekArrow } from "../src/components/editor/useEditorKeys";

test("only playhead arrows prevent scrolling", (t) => {
  const seeks: number[] = [];
  const press = (key: string, options = {}, role = "") => {
    const preventDefault = t.mock.fn();
    const target = { closest: (selector: string) => selector.includes(`[role=${role}]`) };
    seekArrow({ key, target, preventDefault, ...options } as any, 2, { seek: (time) => seeks.push(time) });
    return preventDefault.mock.callCount();
  };
  for (const role of ["slider", "tab", "menu"]) assert.equal(press("ArrowRight", {}, role), 0);
  assert.equal(press("ArrowRight"), 1);
  assert.equal(press("ArrowLeft", { shiftKey: true }), 1);
  for (const options of [{ defaultPrevented: true }, { metaKey: true }, { ctrlKey: true }, { altKey: true }])
    assert.equal(press("ArrowLeft", options), 0);
  assert.deepEqual(seeks, [2 + 1 / 30, 1]);
});
