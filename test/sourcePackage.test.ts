import test from "node:test";
import assert from "node:assert/strict";
import { allowedSource, moduleGraph, resolveImport, subtitles } from "../src/lib/projects/sourceFiles";

test("scene imports include re-exports, relative helpers, local three and dynamic modules once", () => {
  const src: Record<string, string> = {
    "scene/shotplan.js": `import 'styles/ink/main.js'; import('./parts/sky.js'); // import 'kit/unused.js'`,
    "scene/parts/sky.js": "import '../shotplan.js'; import 'three/addons/utils/BufferGeometryUtils.js'",
    "styles/ink/main.js": "export * from './paint.js'",
    "styles/ink/paint.js": "export { tint } from 'kit/paint.js'",
    "kit/paint.js": "import 'three'; const note = \"import 'kit/extra.js'\"",
    "kit/stage.js": "if (lit) import('./lit.js'); if (review) import('./review.js')",
    "kit/lit.js": "import 'three'",
    "jsm/utils/BufferGeometryUtils.js": "import 'three'",
    "three/three.module.js": "export * from './three.core.js'",
    "three/three.core.js": "",
  };
  const seen = new Set<string>();
  const graph = moduleGraph(`<script type="module">import 'kit/stage.js'; import './shotplan.js'</script>`, (name) => {
    assert.ok(!seen.has(name) && name in src, name);
    seen.add(name);
    return src[name];
  });
  assert.ok(!seen.has("kit/lit.js"));
  assert.equal(graph.request("kit/lit.js"), true);
  assert.equal(graph.request("kit/extra.js"), false);
  assert.deepEqual(seen, new Set(Object.keys(src)));
  assert.equal(resolveImport("scene/shotplan.js", "../brand/logo.js"), "brand/logo.js");
});

test("only approved package inputs and module paths can be resolved", () => {
  for (const file of [
    "scene/index.html",
    "scene/env.js",
    "scene/sub/shape.js",
    "kit/scale.js",
    "words.json",
    "narration.txt",
    "SCRIPT.md",
    "audio/voice.wav",
    "audio/music.m4a",
    "audio/sfx/01.wav",
  ])
    assert.ok(allowedSource(file), file);
  for (const file of [
    "project.json",
    "data/app.db",
    "kit/data/private.js",
    ".env",
    "scene/.env.local.js",
    "scene/token.js",
    "scene/access-token.js",
    "scene/credentials.js",
    "settings.json",
    "settings.local.json",
    "scene/settings.local.json",
    "scene/../lib/server.js",
    "projects/other/scene/words.js",
    "versions/1/env.js",
    "scene/hidden.js/../../other.js",
    "audio/sfx/../voice.wav",
    "audio/unrelated.wav",
    "lib/core/server.ts",
    "kit/\\private.js",
    "styles/x/.git/config.js",
    "/kit/camera.js",
    "node_modules/three/build/three.core.js",
  ])
    assert.ok(!allowedSource(file), file);
  for (const spec of [
    "https://cdn/a.js",
    "/files/p/other/scene/test.js",
    "kit/../lib/foo.js",
    "./%2e%2e/private.js",
    "../../other/scene/foo.js",
    "../words.json",
    "../project.json",
    "three/addons/../../../app/test.js",
    "../audio/voice.wav",
  ])
    assert.throws(() => resolveImport("scene/shotplan.js", spec), /Unsupported/);
});

test("SRT uses inclusive caption frames, real voice time, millisecond rounding and final cut", () => {
  assert.equal(subtitles([], 100), "");
  assert.equal(
    subtitles(
      [
        { text: " One\ntwo ", from: 0, to: 9 },
        { text: "Three!", from: 10, to: 60 },
      ],
      30,
    ),
    "1\n00:00:00,000 --> 00:00:00,333\nOne two\n\n2\n00:00:00,333 --> 00:00:01,000\nThree!\n\n",
  );
  assert.equal(
    subtitles([{ text: "Here", from: 30, to: 59 }], 90, [
      [0, 0],
      [1, 2],
    ]),
    "1\n00:00:00,500 --> 00:00:01,000\nHere\n\n",
  );
  assert.equal(subtitles([{ text: "End", from: 1799, to: 1800 }], 2000), "1\n00:00:59,967 --> 00:01:00,033\nEnd\n\n");
});

test("a single trimmed effect keeps its leading silence and full-length stem", async () => {
  const { execFileSync } = await import("node:child_process");
  const { audioMix } = await import("../src/lib/sound/music");
  const { ffmpegPath } = await import("../src/lib/core/ffmpeg");
  const mix = audioMix(
    { sfx: [{ path: "aevalsrc=0.5:s=48000:d=0.8", off: 0.1, len: 0.4, gain: 1, t: 0.25 }] },
    1.2,
    true,
  );
  const pcm = execFileSync(ffmpegPath(), [
    "-v",
    "error",
    "-f",
    "lavfi",
    ...mix.inputs,
    "-filter_complex",
    mix.filter!,
    "-map",
    "[aout]",
    "-f",
    "null",
    "-",
    "-map",
    "[sfx]",
    "-f",
    "s16le",
    "-",
  ]);
  assert.equal(pcm.length, 1200 * 48 * 4);
  const sample = (ms: number) => pcm.readInt16LE(ms * 48 * 4);
  assert.equal(sample(150), 0);
  assert.ok(sample(300) > 0);
  assert.equal(sample(700), 0);
});
