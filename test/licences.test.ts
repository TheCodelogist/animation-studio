import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { ffmpegPath } from "../src/lib/core/ffmpeg";

// What may be passed on, also commercially (THIRD_PARTY.md). A new licence is a decision, not an accident.
const FREE = /^(MIT|ISC|BlueOak-1\.0\.0|0BSD|Apache-2\.0|BSD-[23]-Clause)$/;
const KNOWN: Record<string, string> = {
  "caniuse-lite": "CC-BY-4.0",
};

test("every npm package has a licence that allows passing it on", () => {
  const { packages } = JSON.parse(fs.readFileSync("package-lock.json", "utf8")) as {
    packages: Record<string, { license?: string }>;
  };
  const bad = Object.entries(packages).filter(([where, { license = "" }]) => {
    const name = where.split("node_modules/").at(-1)!;
    return where && !FREE.test(license) && !(KNOWN[name] === license) && !name.startsWith("@img/sharp-"); // LGPL, optional
  });
  assert.deepEqual(bad, []);
});

test("no picture, sound or font is hidden in the code of a style", () => {
  const found = (fs.readdirSync("styles", { recursive: true }) as string[])
    .map((f) => "styles/" + f.split(path.sep).join("/"))
    .filter((f) => /\.(js|html)$/.test(f))
    .filter((f) => /[A-Za-z0-9+/=]{2000}/.test(fs.readFileSync(f, "utf8")));
  assert.deepEqual(found, []);
});

test("ffmpeg is a build that may be passed on", () => {
  const said = execFileSync(ffmpegPath(), ["-hide_banner", "-L"], { encoding: "utf8" });
  assert.match(said, /GNU General Public License/);
  assert.doesNotMatch(said, /nonfree|not legally redistributable/);
});
