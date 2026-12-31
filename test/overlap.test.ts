import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error three ships no type declarations
import * as THREE from "three";
import { findOverlaps } from "../kit/overlap.js";

const box = (name: string, size: number[], at: number[], extra = {}) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial(extra));
  o.name = name;
  o.position.set(at[0], at[1], at[2]);
  return o;
};
const pairs = (s: THREE.Scene) => findOverlaps(THREE, s).map(({ a, b }) => ({ a, b }));
const scene = (...things: THREE.Object3D[]) => {
  const s = new THREE.Scene(),
    set = new THREE.Group();
  set.name = "homeSet";
  set.add(...things);
  s.add(set);
  return s;
};

test("objects that pass through each other are found, touching ones are not", () => {
  const table = () => box("table", [2, 0.1, 1], [0, 0.7, 0]);
  assert.deepEqual(pairs(scene(table(), box("cup", [0.1, 0.1, 0.1], [0, 0.75, 0]))), [{ a: "table", b: "cup" }]);
  assert.deepEqual(pairs(scene(table(), box("cup", [0.1, 0.1, 0.1], [0, 0.799, 0]))), []); // rests on it
  assert.deepEqual(pairs(scene(table(), box("cup", [0.1, 0.1, 0.1], [0, 1.2, 0]))), []);
  assert.deepEqual(pairs(scene(table(), box("beam", [0.1, 1, 0.1], [0, 0.7, 0], { transparent: true }))), []);
});

test("scenery counts against named objects, parts of one object and hidden things do not", () => {
  assert.deepEqual(pairs(scene(box("", [3, 3, 0.1], [0, 1.5, 0]), box("chair", [0.5, 0.5, 0.5], [0, 0.5, 0]))), [
    { a: "chair", b: "scenery" },
  ]);
  const cat = new THREE.Group();
  cat.name = "cat";
  cat.add(box("body", [1, 1, 1], [0, 0, 0]), box("paw", [0.2, 0.2, 2], [0, 0, 0]));
  assert.deepEqual(pairs(scene(cat)), []);
  const hidden = box("wall", [3, 3, 0.1], [0, 0, 0]);
  hidden.visible = false;
  assert.deepEqual(pairs(scene(cat.clone(), hidden)), []);
});
