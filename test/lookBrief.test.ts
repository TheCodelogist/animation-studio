import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RemixPanel } from "../src/components/styles/RemixPanel";
import { inheritance, refreshRemix, submittedLook, type Inheritance, type Remix } from "../src/lib/styles/look";
import { lookBrief } from "../src/lib/styles/lookBrief";
import { categoryKeys, type LookProfile } from "../src/lib/styles/lookProfile";
import { remixExamples } from "../src/lib/styles/remixExamples";

const profile: LookProfile = {
  version: 1,
  sourceVersion: 3,
  partial: false,
  confidence: {
    characters: "Detected",
    fonts: "Estimated",
    colours: "Detected",
    captions: "Detected",
    camera: "Estimated",
    layout: "Estimated",
  },
  characters: [{ name: "Skyler", description: "Wool coat", helper: "makePilot" }],
  fonts: [{ family: "CloudFace", weight: "700" }],
  colours: [{ role: "sky", hex: "#123abc" }],
  captions: { on: false, pos: "middle", color: "#765432", grouping: "OneWord" },
  camera: "SpiralPan",
  layout: "BrassCabin",
};
const markers = ["Skyler", "CloudFace", "#123abc", "OneWord", "SpiralPan", "BrassCabin"];
const remix: Remix = { source: "remix", baseVideo: "original", sourceVersion: 3, profile };
const brand = [{ role: "Primary", hex: "#77aa88" }];

test("all 64 selections have identical boundaries in short and detailed prompts and isolated helpers", (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "look-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (let bits = 0; bits < 64; bits++) {
    const inherit = Object.fromEntries(categoryKeys.map((key, i) => [key, !!(bits & (1 << i))])) as Inheritance;
    const look = submittedLook({ look: { ...remix, inherit } });
    const { short, detailed, values } = lookBrief(look);
    const examples = fs.mkdtempSync(path.join(root, "examples-"));
    const paths = remixExamples(root, examples, values);
    const files = fs.readdirSync(examples);
    assert.deepEqual(
      files.sort(),
      categoryKeys
        .filter((key) => inherit[key])
        .map((key) => key + ".js")
        .sort(),
    );
    const helpers = files
      .map((file) => {
        assert.ok(paths.includes(path.basename(examples) + "/" + file));
        return fs.readFileSync(path.join(examples, file), "utf8");
      })
      .join("\n");
    for (const [i, key] of categoryKeys.entries()) {
      for (const output of [short, detailed, helpers])
        assert.equal(output.includes(markers[i]), inherit[key], "mask " + bits + " for " + key);
    }
    const branded = lookBrief(look, brand);
    for (const output of [branded.short, branded.detailed]) {
      assert.ok(output.includes(brand[0].hex));
      assert.ok(!output.includes(profile.colours[0].hex));
    }
    assert.equal(branded.values.colours, undefined);
  }
});

test("edits replace inherited values, disabled edits stay private and brand swatches win", () => {
  const look: Remix = {
    ...remix,
    instructions: "Keep it simple",
    inherit: { ...inheritance(remix, profile), layout: false },
    overrides: {
      layout: "Hidden override",
      camera: "Slow zoom",
      fonts: [],
      colours: [{ hex: "#de1234", role: "sun" }],
    },
  };
  const before = structuredClone(look);
  const { short, detailed } = lookBrief(submittedLook({ look }));
  for (const output of [short, detailed]) {
    assert.match(output, /Slow zoom/);
    assert.match(output, /Keep it simple/);
    assert.match(output, /#de1234/);
    assert.doesNotMatch(output, /SpiralPan|CloudFace|#123abc|BrassCabin|Hidden override|original/);
  }
  assert.doesNotMatch(JSON.stringify(lookBrief(look, brand)), /#de1234|#123abc/);
  assert.deepEqual(look, before);
});

test("invalid flags, override shapes, values and mixed sources are rejected", () => {
  const flags = inheritance(remix, profile);
  for (const patch of [
    { inherit: { ...flags, captions: 1 } },
    { inherit: { ...flags, foo: false } },
    { inherit: {} },
    { inherit: null },
    { overrides: { fonts: ["bad"] } },
    { overrides: { style: "ink" } },
    { overrides: { colours: [{ hex: "#xyz", role: "Accent" }] } },
    { overrides: { layout: "x".repeat(1501) } },
    { instructions: 1 },
    { instructions: "x".repeat(1501) },
    { source: "saved", style: "my2", inherit: flags },
  ])
    assert.throws(() => submittedLook({ look: { ...remix, ...patch } }), /one valid/);
});

test("helper staging rejects linked directories and existing destinations", (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "look-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const examples = fs.mkdtempSync(path.join(root, "examples-"));
  const link = path.join(root, "examples-link");
  fs.symlinkSync(examples, link);
  assert.throws(() => remixExamples(root, link, { camera: "spin" }));
  const outside = path.join(root, "outside");
  fs.writeFileSync(outside, "untouched");
  fs.symlinkSync(outside, path.join(examples, "camera.js"));
  assert.throws(() => remixExamples(root, examples, { camera: "spin" }));
  assert.equal(fs.readFileSync(outside, "utf8"), "untouched");
});

test("the playable panel selects detected and estimated details, exposes all six editors and previews the effective palette", () => {
  const partial: LookProfile = {
    ...profile,
    layout: "",
    confidence: { ...profile.confidence, layout: "Needs description" },
  };
  const html = (look: Remix, colours = brand) =>
    renderToStaticMarkup(
      createElement(RemixPanel, {
        look,
        profile: partial,
        brand: colours,
        onChange() {},
        onChangeVideo() {},
        onRefresh() {},
        video: {
          id: "original",
          title: "Flight",
          styleName: "Paper",
          sourceVersion: 4,
          seconds: 20,
          scene: true,
          video: true,
          video4k: false,
          format: "shorts",
        },
      }),
    );
  const initial = html({ ...remix, profile: partial });
  for (const label of [
    "Play Flight",
    "Change video",
    "Source changed",
    "What should carry over?",
    "All",
    "Clear",
    "Additional instructions",
    "Your new script determines the story and timing",
    "Needs description",
    "Effective palette",
    brand[0].hex,
  ])
    assert.ok(initial.includes(label), label);
  assert.equal(initial.match(/type="checkbox"/g)?.length, 6);
  assert.equal(initial.match(/aria-label="Edit /g)?.length, 6);
  assert.equal(initial.match(/checked=""/g)?.length, 5);
  const overrides = { fonts: [{ family: "Georgia", weight: "bold" }] };
  assert.match(html({ ...remix, overrides }), /Off · Georgia · middle/);
  assert.match(
    html({ ...remix, overrides, inherit: { ...inheritance(remix, profile), fonts: false } }),
    /Off · Arial Black · middle/,
  );
  const clear = html({ ...remix, inherit: inheritance(remix, profile, false) }, []);
  assert.doesNotMatch(clear, /checked=""|Effective palette.*#123abc/);
});

test("a character description cannot bring a disabled or replaced swatch back", () => {
  const look: Remix = {
    ...remix,
    profile: { ...profile, characters: [{ name: "Ada", description: "coat #123abc, glasses", helper: "makePilot" }] },
  };
  assert.match(lookBrief(look).detailed, /coat #123abc/);
  for (const brief of [
    lookBrief(look, brand),
    lookBrief({ ...look, inherit: { ...inheritance(look, profile), colours: false } }),
    lookBrief({ ...look, overrides: { colours: brand } }),
  ]) {
    assert.doesNotMatch(JSON.stringify(brief), /123abc/);
    assert.match(brief.short, /glasses/);
  }
});

test("explicit refresh replaces only the frozen source and retains selections and edits", () => {
  const old = {
    ...remix,
    overrides: { camera: "Orbit" },
    instructions: "Slow down",
    inherit: inheritance(remix, profile),
  };
  const next = refreshRemix(old, 4);
  assert.deepEqual(next, { ...old, profile: undefined, sourceVersion: 4 });
  assert.equal(old.profile?.sourceVersion, 3);
  const refreshed = submittedLook({ look: { ...next, profile: { ...profile, sourceVersion: 4, layout: "Tower" } } });
  assert.match(lookBrief(refreshed).detailed, /Orbit.*\n.*Tower/);
});

test("caption inheritance follows enabled fonts unless the caption editor chose a family", () => {
  const fonts = [
    { family: "Unknown", weight: "" },
    { family: "Verdana", weight: "bold" },
  ];
  const look: Remix = { ...remix, overrides: { fonts } };
  const inherit = inheritance(look, profile);
  const brief = lookBrief(look);
  assert.equal(brief.values.captions?.font, "Verdana");
  assert.match(brief.short, /Captions: off, Verdana/);
  assert.equal(lookBrief({ ...look, inherit: { ...inherit, fonts: false } }).values.captions?.font, undefined);
  assert.equal(lookBrief({ ...look, inherit: { ...inherit, captions: false } }).values.captions, undefined);
  const edited = lookBrief({ ...look, overrides: { fonts, captions: { font: "Arial Black" } } });
  assert.equal(edited.values.captions?.font, "Arial Black");
  assert.equal(profile.captions.font, undefined);
});
