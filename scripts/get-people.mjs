// The 3D people of kit/people.js. They are large (57 MB); when they are missing, the app runs this the first time a scene needs them (src/lib/scene/people.ts).
// By hand: node scripts/get-people.mjs. The missing files come from this app's own repository (OWN). What it does not have is read
// out of the release zips of rocketbox-threejs (only our 12 people: about 43 MB instead of 350), or of a zip placed in data/people/.
// Another character: add a line to CAST (all names: the release's index.json), describe it in kit/people.js and run it again; its hash is added to files.json.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  cache = path.join(root, "data/people"),
  out = path.join(root, "kit/people");
const OWN = "https://raw.githubusercontent.com/TheCodelogist/animation-studio/main/kit/people/";
const RELEASE = "https://github.com/ch-bas/rocketbox-threejs/releases/download/v0.2.1/";
const CAST = {
  maya: "Female_Adult_05",
  zoe: "Female_Adult_11",
  lena: "Female_Adult_17",
  amira: "Female_Adult_06",
  claire: "Business_Female_02",
  chef: "Chef_Female_01",
  leo: "Male_Adult_06",
  adam: "Male_Adult_08",
  marcus: "Male_Adult_12",
  theo: "Male_Adult_04",
  george: "Male_Adult_03",
  david: "Business_Male_05",
};
const manifest = path.join(out, "files.json"),
  known = JSON.parse(fs.readFileSync(manifest, "utf8")); // module -> sha256

// bytes from..to (exclusive) of a url, and the size of the whole file
async function range(url, from, to, tries = 3) {
  try {
    const r = await fetch(url, { headers: { range: `bytes=${from}-${to - 1}` }, signal: AbortSignal.timeout(300_000) });
    if (r.status !== 206) {
      await r.body?.cancel();
      throw new Error(`HTTP ${r.status}`);
    }
    return { bytes: Buffer.from(await r.arrayBuffer()), size: Number(r.headers.get("content-range").split("/")[1]) };
  } catch (e) {
    if (tries > 1) return range(url, from, to, tries - 1);
    throw new Error(
      `Could not download the 3D people (${e.message}). Check the internet connection and try again, or put ${path.basename(url)} in data/people/.`,
    );
  }
}

async function zip(name) {
  const file = path.join(cache, name),
    local = fs.existsSync(file) && fs.readFileSync(file),
    url = RELEASE + name;
  const read = async (from, to) => (local ? local.subarray(from, to) : (await range(url, from, to)).bytes);
  const size = local ? local.length : (await range(url, 0, 1)).size,
    tail = await read(Math.max(0, size - 66_000), size);
  const end = tail.lastIndexOf(Buffer.from("PK\x05\x06"));
  if (end < 0) throw new Error(`${name} is damaged.`);
  const count = tail.readUInt16LE(end + 10),
    start = tail.readUInt32LE(end + 16),
    b = await read(start, start + tail.readUInt32LE(end + 12)),
    entries = new Map();
  for (let i = 0, at = 0; i < count; i++) {
    const n = b.readUInt16LE(at + 28),
      offset = b.readUInt32LE(at + 42),
      size = b.readUInt32LE(at + 20),
      method = b.readUInt16LE(at + 10);
    entries.set(path.posix.basename(b.toString("utf8", at + 46, at + 46 + n)), { offset, size, method });
    at += 46 + n + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return async (wanted) => {
    const e = entries.get(wanted);
    if (!e) throw new Error(`${wanted} is not in ${name}`);
    const head = await read(e.offset, e.offset + 30),
      from = e.offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28),
      data = await read(from, from + e.size);
    return e.method ? inflateRawSync(data) : data;
  };
}

// Sandboxed scenes cannot fetch files, only import modules, so a model is stored as base64 in a module.
// Written next to the zips first: kit/people/ only ever holds complete, checked files.
const have = (name) => fs.existsSync(path.join(out, name)),
  sum = (text) => createHash("sha256").update(text).digest("hex");
function write(name, text) {
  const part = path.join(cache, `${name}.${process.pid}.part`);
  fs.writeFileSync(part, text);
  fs.renameSync(part, path.join(out, name));
  console.log(name);
}
async function save(id, sex, model) {
  const name = id + ".js";
  if (have(name)) return;
  const text = `export default { id: '${id}', sex: '${sex}', glb: '${(await model()).toString("base64")}' };\n`;
  if (known[name] && known[name] !== sum(text)) throw new Error(`The 3D model "${id}" arrived damaged. Try again.`);
  known[name] = sum(text);
  write(name, text);
}

const before = JSON.stringify(known);
fs.mkdirSync(cache, { recursive: true });
await Promise.all(
  Object.keys(known).map(async (name) => {
    if (have(name)) return;
    try {
      const r = await fetch(OWN + name, { signal: AbortSignal.timeout(300_000) }),
        text = await r.text();
      if (r.ok && sum(text) === known[name]) write(name, text);
    } catch {
      /* no answer: the zips are next */
    }
  }),
);
if (![...Object.keys(CAST), "clips-female", "clips-male"].every((id) => have(id + ".js"))) {
  const [avatars, clips] = await Promise.all([
    zip("rocketbox-threejs-high.zip"),
    zip("rocketbox-threejs-animations.zip"),
  ]);
  await Promise.all([
    ...Object.entries(CAST).map(([id, name]) =>
      save(id, name.includes("Female") ? "female" : "male", () => avatars(name + ".high.glb")),
    ),
    ...["female", "male"].map((sex) => save("clips-" + sex, sex, () => clips(`rocketbox-anims-${sex}.glb`))),
  ]);
}
if (JSON.stringify(known) !== before) fs.writeFileSync(manifest, JSON.stringify(known, null, 1) + "\n");
console.log(`${Object.keys(CAST).length} people ready in kit/people/`);
