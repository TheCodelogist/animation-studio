import { test } from "node:test";
import assert from "node:assert/strict";
import { cinematicAllowed, frameSettings, submittedCinematic } from "../src/lib/scene/cinematic";
import { createCinema, shutter } from "../kit/cinema.js";
import { directionMeta } from "../kit/direction.js";

const project = { style: "photoreal" };

test("cinematic exports default off and require a literal boolean", () => {
  assert.equal(frameSettings(project).cinematic, false);
  for (const value of [null, "true", "false", 1, 0, [], { samples: 32 }]) {
    assert.throws(() => submittedCinematic(project, value));
    assert.equal(frameSettings({ ...project, cinematic: value }).cinematic, false);
  }
  for (const value of [true, false]) {
    const cinematic = submittedCinematic(project, value);
    assert.equal(frameSettings({ ...project, cinematic }).cinematic, value);
  }
});

test("only explicitly compatible built-ins can enable the pass, including after a look change", () => {
  for (const style of ["toy-bricks", "photoreal"]) assert.ok(cinematicAllowed({ look: { source: "builtin", style } }));
  for (const style of ["painted-hosts", "flat-shapes", "unlisted", "my17", "custom", ""]) {
    assert.throws(() => submittedCinematic({ style }, true));
    assert.equal(frameSettings({ style, cinematic: true }).cinematic, false);
    assert.equal(submittedCinematic({ style }, false), false);
  }
  assert.equal(cinematicAllowed({ ...project, baseVideo: "another" }), false);
  assert.equal(cinematicAllowed({ ...project, look: { source: "builtin", style: "painted-hosts" } }), false);
});

test("resume keys preserve legacy exports and separate cinematic frames and caption changes", () => {
  const captions = { on: true, pos: "lower", color: "#ffffff" };
  const original = { ...project, captions };
  const on = { ...original, cinematic: true };
  const key = frameSettings(on).cacheKey;
  assert.equal(frameSettings(original).cacheKey, JSON.stringify(captions));
  assert.equal(frameSettings({ ...original, cinematic: false }).cacheKey, frameSettings(original).cacheKey);
  assert.notEqual(key, frameSettings(original).cacheKey);
  assert.notEqual(key, frameSettings({ ...on, style: "painted-hosts" }).cacheKey);
  assert.notEqual(key, frameSettings({ ...on, captions: { ...captions, on: false } }).cacheKey);
  assert.equal(key, frameSettings({ ...on }).cacheKey);
});

test("each shutter uses at most two independent samples and leaves the overlay at the requested time", () => {
  const steps: (number | string)[] = [];
  const draw = shutter(
    (t: number) => steps.push(t),
    () => steps.push("capture"),
    () => steps.push("blend"),
    90,
  );
  draw(1);
  assert.deepEqual(steps, [1 + 1 / 90, "capture", 1, "blend"]);
  const first = steps.splice(0);
  draw(0);
  draw(1);
  assert.deepEqual(steps.slice(-4), first);
  steps.length = 0;
  draw(89 / 30);
  assert.deepEqual(steps, [89 / 30]);
});

// Only CPU-side Three.js objects and a recording renderer. No WebGL context.
const THREE = await import(import.meta.resolve("three"));
for (const world of ["painted", "lit"])
  test(world + " follows animated targets, respects hidden sets and restores render state", () => {
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    const scene = new THREE.Scene(),
      set = new THREE.Group();
    const wheel = new THREE.Group(),
      latch = new THREE.Group();
    wheel.name = "wheel";
    latch.name = "latch";
    wheel.position.set(0, 1, -4);
    latch.position.set(2, 1, -8);
    set.add(wheel, latch);
    scene.add(set);
    const lit = world === "lit" ? { depthTexture: new THREE.DepthTexture(120, 120) } : null;
    let target = null,
      depthPasses = 0,
      focus = 0;
    const renderer = {
      domElement: { width: 120, height: 120 },
      shadowMap: { enabled: true },
      setRenderTarget(value: unknown) {
        target = value;
      },
      copyFramebufferToTexture() {},
      clearDepth() {},
      render(object: typeof scene) {
        if (object === scene) {
          depthPasses++;
          assert.ok(scene.overrideMaterial.isMeshDepthMaterial);
          assert.equal(renderer.shadowMap.enabled, false);
        } else {
          focus = object.material.uniforms.focus.value;
          if (lit) assert.equal(object.material.uniforms.zMap.value, lit.depthTexture);
        }
      },
    };
    const { direction } = directionMeta(
      {
        events: [
          { id: "pull", subject: "lever", target: "latch", from: 10, to: 25 },
          { id: "turn", subject: "wheel", from: 0, to: 29 },
        ],
      },
      30,
    );
    assert.ok(direction);
    const cinema = createCinema({ THREE, renderer, scene, camera, lit }, direction.events);
    const key = scene.children.find((o: typeof scene) => o.isSpotLight);
    const sample = (frame: number) => {
      cinema.prepare(frame);
      cinema.apply();
      return focus;
    };
    assert.equal(sample(0), 4);
    assert.ok(key.intensity > 0);
    assert.equal(sample(13), 6);
    assert.equal(sample(17), 8);
    latch.position.x = 3;
    sample(18);
    assert.equal(key.target.position.x, 3);
    assert.equal(sample(26), 4);
    latch.position.x = 100;
    assert.equal(sample(18), 0);
    assert.equal(key.intensity, 0);
    assert.equal(sample(0), 4);
    assert.deepEqual(key.target.position.toArray(), [0, 1, -4]);
    set.visible = false;
    assert.equal(sample(17), 0);
    assert.equal(key.intensity, 0);
    assert.equal(depthPasses, lit ? 0 : 8);
    assert.equal(target, null);
    assert.equal(scene.overrideMaterial, null);
    assert.equal(renderer.shadowMap.enabled, true);
  });
