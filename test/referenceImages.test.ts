import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { addImages, checkImage, MAX_IMAGE_BYTES, referenceChanges } from "../src/lib/projects/referenceImages";
import { listRefs, saveRefs } from "../src/lib/projects/refs";

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";

test("new and retained images share the six-image limit and cancelling leaves the original draft intact", () => {
  const saved = ["a.png", "b.png", "c.png", "d.png", "e.png"];
  const file = new File(["image"], "new.jpg", { type: "image/jpeg" });
  const draft = addImages(saved, [file]);
  assert.equal(draft.length, 6);
  assert.throws(() => addImages(saved, [file, file]), /up to 6/);
  assert.equal(saved.length, 5);
  assert.throws(() => referenceChanges(saved, saved, [png, png]), /up to 6/);
  assert.deepEqual(referenceChanges(saved, saved.slice(1), [png, png]).remove, ["a.png"]);
});

test("uploads must use a supported type and be nonempty and at most 15 MB", () => {
  for (const type of ["image/jpeg", "image/webp", "image/png"]) {
    checkImage({ type, size: MAX_IMAGE_BYTES });
    assert.throws(() => checkImage({ type, size: 0 }), /empty/);
    assert.throws(() => checkImage({ type, size: MAX_IMAGE_BYTES + 1 }), /15 MB/);
  }
  assert.throws(() => checkImage({ type: "image/svg+xml", size: 1 }), /PNG/);
});

test("only distinct existing names may be retained and an explicit empty list removes all", () => {
  const saved = ["one.jpg", "two.webp"];
  for (const retain of [null, undefined, "one.jpg", ["../one.jpg"], ["missing.png"], ["one.jpg", "one.jpg"]]) {
    assert.throws(() => referenceChanges(saved, retain, []));
  }
  assert.throws(() => referenceChanges(saved, [], null));
  assert.deepEqual(referenceChanges(saved, [], []).remove, saved);
  assert.deepEqual(referenceChanges(saved, ["two.webp"], [png]), { remove: ["one.jpg"], uploads: [png] });
});

test("append and replacement validate every upload before changing any saved files", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "style-refs-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  saveRefs(folder, [png]);
  const first = listRefs(folder)[0];
  saveRefs(folder, [png]);
  const before = listRefs(folder);
  assert.equal(before.length, 2);
  assert.ok(before.includes(first));
  for (const invalid of [null, "invalid", "data:image/png;base64,!!!!", png.replace("png", "jpeg")]) {
    assert.throws(() => saveRefs(folder, [png, invalid], []), /Invalid reference image/);
    assert.deepEqual(listRefs(folder), before);
  }
  assert.throws(() => saveRefs(folder, Array(5).fill(png)), /up to 6/);
  saveRefs(folder, [png], [first]);
  assert.equal(listRefs(folder).length, 2);
  assert.deepEqual(
    listRefs(folder).filter((file) => before.includes(file)),
    [first],
  );
  saveRefs(folder, [], []);
  assert.deepEqual(listRefs(folder), []);
});
