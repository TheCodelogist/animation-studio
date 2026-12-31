import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("every scanned surface is registered, licensed and has its three maps", () => {
  const files = fs.readdirSync("kit/photo").filter((f) => f.endsWith(".js") && f !== "loft.js");
  const registered = [...fs.readFileSync("kit/photo.js", "utf8").matchAll(/import\('\.\/photo\/(\w+\.js)'\)/g)]
    .map((m) => m[1])
    .filter((f) => f !== "loft.js");
  assert.deepEqual(files.sort(), registered.sort());
  for (const f of files) {
    const code = fs.readFileSync(`kit/photo/${f}`, "utf8");
    assert.match(code.slice(0, 200), /polyhaven\.com\/a\/.*CC0/, f);
    for (const slot of ["map", "normalMap", "roughnessMap"])
      assert.ok(code.includes(`${slot}: "data:image/jpeg;base64,/9j/`), `${f} ${slot}`);
  }
});
