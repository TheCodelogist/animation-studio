import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// The files are only on computers that downloaded them (.gitignore).
for (const [folder, field] of [
  ["models", "glb: '"],
  ["panorama", "url: 'data:image/webp;base64,"],
] as const)
  test(
    `every file in kit/${folder} is licensed and named in the header of kit/${folder}.js`,
    { skip: !fs.existsSync(`kit/${folder}`) },
    () => {
      const header = fs.readFileSync(`kit/${folder}.js`, "utf8").split("\nimport ")[0];
      for (const f of fs.readdirSync(`kit/${folder}`).filter((f) => f.endsWith(".js"))) {
        const code = fs.readFileSync(`kit/${folder}/${f}`, "utf8"),
          id = f.slice(0, -3);
        assert.match(code.slice(0, 250), /polyhaven\.com\/a\/.*CC0/, f);
        assert.ok(code.includes(`id: '${id}', ${field}`), f);
        assert.match(header, new RegExp(`\\b${id}\\b`), `${id} is missing in the header`);
      }
    },
  );
