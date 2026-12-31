import { test } from "node:test";
import assert from "node:assert/strict";
import { logoPlanes } from "../kit/brand.js";

test("the closing logo retains its own image, colour and proportions after scene updates", () => {
  function plane(src: string) {
    const texture = { image: { src, width: 400, height: 160 }, colorSpace: "linear" };
    let tint = 0x46f5bd;
    return {
      geometry: { type: "PlaneGeometry", parameters: { width: 2, height: 1 } },
      material: {
        isMeshBasicMaterial: true,
        alphaMap: texture,
        map: null,
        opacity: 0.5,
        color: {
          set(value: number) {
            tint = value;
          },
        },
      },
      scale: { x: 2, y: 2 },
      tint: () => tint,
    };
  }
  const logo = plane("logo"),
    other = plane("other"),
    original = logo.material.alphaMap;
  const guard = logoPlanes(
    { traverse: (visit: (mesh: typeof logo) => void) => [logo, other].forEach(visit) },
    "logo",
    "srgb",
  );
  guard.update();
  guard.update();
  assert.equal(logo.material.map, original);
  assert.equal(original.colorSpace, "srgb");
  assert.equal(logo.material.alphaMap, null);
  assert.equal(logo.material.opacity, 0.5);
  assert.equal(logo.tint(), 0xffffff);
  assert.deepEqual(logo.scale, { x: 2, y: 1.6 });
  assert.equal(other.tint(), 0x46f5bd);
  assert.deepEqual(other.scale, { x: 2, y: 2 });
});
