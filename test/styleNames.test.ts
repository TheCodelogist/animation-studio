import assert from "node:assert/strict";
import { test } from "node:test";
import styles from "../styles/styles.json";

// Saved projects and looks refer to these IDs independently of the gallery order.
const expectedIds = [
  "block-buddies",
  "clay-diorama",
  "clean-line",
  "deadpan-toon",
  "exploded-view",
  "hand-painted",
  "ink-hero",
  "microscope",
  "newgen-bent-starlight",
  "newgen-boundary-lens",
  "newgen-cosmic-web",
  "newgen-crescent-board",
  "newgen-forum-walk",
  "newgen-lens-ballet",
  "newgen-marble-sorter",
  "newgen-ocean-relay",
  "newgen-portrait-atlas",
  "newgen-steel-corridor",
  "newgen-surgical-layers",
  "newgen-track-replay",
  "newgen-vanishing-divide",
  "newgen-winding-trace",
  "painted-hosts",
  "photoreal",
  "real-people",
  "scale",
  "silhouette",
  "thermal",
  "toy-bricks",
  "versus",
  "voxel",
  "x-ray",
];

test("built-in style IDs stay compatible with saved projects and looks", () => {
  assert.deepEqual(styles.map(({ id }) => id).sort(), expectedIds);
});

test("gallery names are distinct, short and free of collection prefixes", () => {
  const seen = new Set<string>();
  for (const { id, name } of styles) {
    assert.ok(name?.trim(), `Missing name for ${id}`);
    assert.equal(name, name.trim(), `Extra whitespace in ${id}`);
    assert.ok(name.length <= 24, `Name too long for ${id}: ${name}`);
    assert.ok(name.split(/\s+/).length <= 3, `Too many words in ${name}`);
    assert.doesNotMatch(name, /newgen|\b(style|look)\b/i, id);
    const key = name.toLowerCase();
    assert.ok(!seen.has(key), `Duplicate name for ${id}: ${name}`);
    seen.add(key);
  }
});
