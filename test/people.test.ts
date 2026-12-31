import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// The scene animator only reads the header of kit/people.js: a name there that has no file breaks its scene.
test("every person named in the kit header can be fetched, and the other way round", () => {
  const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");
  const header = read("kit/people.js").split("import * as THREE")[0],
    cast = header.slice(header.indexOf("// CAST"), header.indexOf("// All times"));
  const named = [...cast.matchAll(/\b([a-z]+) \(/g)].map((m) => m[1]).sort();
  const fetched = [
    ...read("scripts/get-people.mjs")
      .match(/const CAST = \{([\s\S]*?)\};/)![1]
      .matchAll(/([a-z]+): "/g),
  ]
    .map((m) => m[1])
    .sort();
  assert.equal(named.length, 12);
  assert.deepEqual(named, fetched);
});

test("the download list has every person and both motion files", () => {
  const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");
  const cast = [
    ...read("scripts/get-people.mjs")
      .match(/const CAST = \{([\s\S]*?)\};/)![1]
      .matchAll(/([a-z]+): "/g),
  ].map((m) => m[1] + ".js");
  assert.deepEqual(
    Object.keys(JSON.parse(read("kit/people/files.json"))).sort(),
    [...cast, "clips-female.js", "clips-male.js"].sort(),
  );
});

test("a people download during an agent job stays, anything else new in kit/people is reverted", async () => {
  const { verifyCodexRun } = await import("../src/lib/agents/jail"),
    { createHash } = await import("node:crypto"),
    os = await import("node:os");
  const people = (await import("../kit/people/files.json")).default as Record<string, string>;
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "people-"))),
    project = path.join(root, "projects/video"),
    folder = path.join(root, "kit/people");
  const saved = people["maya.js"];
  try {
    fs.mkdirSync(project, { recursive: true });
    fs.mkdirSync(folder, { recursive: true });
    people["maya.js"] = createHash("sha256").update("model").digest("hex");
    const job = (name: string, text: string) =>
      verifyCodexRun(root, project, [], undefined, async () => fs.writeFileSync(path.join(folder, name), text), {
        agent: "claude",
      });
    await job("maya.js", "model");
    assert.ok(fs.existsSync(path.join(folder, "maya.js")));
    await assert.rejects(job("maya.js", "changed"), /jail violation/);
    assert.equal(fs.readFileSync(path.join(folder, "maya.js"), "utf8"), "model");
    await assert.rejects(job("zoe.js", "not the real file"), /jail violation/);
    assert.ok(!fs.existsSync(path.join(folder, "zoe.js")));
  } finally {
    people["maya.js"] = saved;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("missing people come from the app's own repository, damaged ones are not kept", async () => {
  const { spawnSync } = await import("node:child_process"),
    os = await import("node:os");
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "get-people-"))),
    kit = path.resolve("kit/people"),
    out = path.join(root, "kit/people");
  try {
    fs.mkdirSync(path.join(root, "scripts"));
    fs.cpSync("scripts/get-people.mjs", path.join(root, "scripts/get-people.mjs"));
    fs.cpSync(kit, out, { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
    // stands in for the network: our repository answers, "zoe" arrives damaged, the zips are out of reach
    const net = `import fs from "node:fs"; globalThis.fetch = async (url) => {
      console.log("GET " + url);
      const name = String(url).split("/TheCodelogist/animation-studio/main/kit/people/")[1];
      if (!name) return new Response("", { status: 404 });
      return new Response(name === "zoe.js" ? "damaged" : fs.readFileSync(${JSON.stringify(kit)} + "/" + name));
    };`;
    const run = () =>
      spawnSync(
        process.execPath,
        ["--import", "data:text/javascript," + encodeURIComponent(net), path.join(root, "scripts/get-people.mjs")],
        { encoding: "utf8" },
      );
    fs.rmSync(path.join(out, "maya.js"));
    const good = run();
    assert.equal(good.status, 0, good.stderr);
    assert.equal(good.stdout.match(/GET /g)!.length, 1, "only the missing file is asked for");
    assert.ok(fs.readFileSync(path.join(out, "maya.js")).equals(fs.readFileSync(path.join(kit, "maya.js"))));
    fs.rmSync(path.join(out, "zoe.js"));
    const bad = run();
    assert.match(bad.stderr, /Could not download the 3D people/);
    assert.match(bad.stdout, /ch-bas/, "the second source was tried");
    assert.ok(!fs.existsSync(path.join(out, "zoe.js")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
