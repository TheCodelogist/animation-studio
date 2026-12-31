import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { extractLook } from "../src/lib/styles/lookExtract";
import { categoryKeys, defaultCaptions, effectivePalette, validProfile } from "../src/lib/styles/lookProfile";
import { lookBrief } from "../src/lib/styles/lookBrief";
import { inheritance, submittedLook } from "../src/lib/styles/look";
import { LookProfilePanel } from "../src/components/styles/LookProfilePanel";

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "look-profile-")));
after(() => fs.rmSync(root, { recursive: true, force: true }));
function write(file: string, source: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, source);
}
function fixture(code: string, files: Record<string, string> = {}) {
  const project = fs.mkdtempSync(path.join(root, "video-")),
    scene = path.join(project, "scene");
  write(path.join(scene, "shotplan.js"), code);
  for (const [name, text] of Object.entries(files)) write(path.join(scene, name), text);
  return { scene, project, root, sourceVersion: 2, styles: ["ink"] };
}

test("A technical line drawing remix carries its drawing technique only when layout is selected", () => {
  const code = `
    const edges = new THREE.EdgesGeometry(box);
    const solid = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#dfe9ff' }));
    const hidden = new THREE.LineSegments(edges, new LineMaterial({ color: '#dfe9ff', dashed: true, depthFunc: THREE.GreaterDepth }));
    scene.add(solid, hidden);
  `;
  const profile = extractLook(fixture(code));
  assert.match(profile.layout, /solid visible outlines and dashed hidden edges/);
  assert.doesNotMatch(profile.layout, /createRadialGradient|addColorStop/);
  const look = { source: "remix", baseVideo: "gate", sourceVersion: 2, profile } as const;
  assert.match(lookBrief(look).short, /Technical line drawing/);
  assert.match(lookBrief(look).detailed, /Technical line drawing/);
  assert.doesNotMatch(
    lookBrief({ ...look, inherit: { ...inheritance(look, profile), layout: false } }).detailed,
    /Technical line drawing/,
  );
  assert.doesNotMatch(extractLook(fixture("new THREE.EdgesGeometry(box)")).layout, /Technical line drawing/);
});

test("ranks named colours by use, deduplicates CSS and Three.js values and resolves imported constants", () => {
  write(path.join(root, "styles/ink/palette.js"), "export const PAL = {paper:'#abcdef', unused:'#eeeeee'};");
  const options = fixture(
    `
    import { C as paints } from './env.js';
    import { PAL } from 'styles/ink/palette.js';
    ctx.fillStyle = paints.ink; ctx.strokeStyle = paints.ink;
    new THREE.Color(0x112233); new THREE.MeshBasicMaterial({ color: 0x00ff11 });
    ctx.fillStyle = PAL.paper;
  `,
    { "env.js": "const bg = '#FA0'; export const C = Object.freeze({ background: bg, ink: '#123' });" },
  );
  const p = extractLook(options);
  assert.equal(p.confidence.colours, "Detected");
  assert.equal(p.colours[0].hex, "#112233");
  assert.equal(p.colours[0].role, "ink");
  assert.deepEqual(p.colours.map((c) => c.hex).sort(), ["#00ff11", "#112233", "#abcdef", "#ffaa00"]);
  assert.ok(validProfile(p));
  p.colours.length = 0;
  assert.equal(extractLook(options).colours.length, 4);
  write(path.join(options.scene, "env.js"), "export const C = { ink:'#555' };");
  assert.equal(extractLook(options).colours[0].hex, "#555555");
  assert.equal(extractLook({ ...options, sourceVersion: 9 }).sourceVersion, 9);
});

test("font declarations, template strings, nested local helpers and cycles", () => {
  const p = extractLook(
    fixture(
      `
    import { buildOffice } from './sets/office.mjs';
    const family = "Work Sans"; const size = 32;
    ctx.font = \`700 \${size}px "\${family}", sans-serif\`;
    label("Name", {fontFamily:'Georgia', fontWeight:500});
    ctx.set("studio", buildOffice());
  `,
      {
        "sets/office.mjs": "import { makeDesk } from '../props.js'; export function buildOffice() { makeDesk(); }",
        "props.js": "import './sets/office.mjs'; export function makeDesk() { g.font = 'bold 18px Arial'; }",
      },
    ),
  );
  assert.deepEqual(p.fonts, [
    { family: "Arial", weight: "bold" },
    { family: "Work Sans", weight: "700" },
    { family: "Georgia", weight: "500" },
  ]);
  for (const helper of ["studio", "makeDesk", "buildOffice"]) assert.ok(p.layout.includes(helper));
  assert.equal(p.partial, false);
});

test("only the used kit character preset contributes features, including outfit overrides", () => {
  write(
    path.join(root, "kit/character.js"),
    `
    const FAMILIES = { blue: { top: '#345678', bottom: '#000' } };
    export const PRESETS = {
      pilot: fam('blue', {scarf:'gold'}, {hat:'cap', eyes:'glasses'}),
      unused: { name: 'Stranger', hair: '#aaccbb' }
    };
    throw new Error("Never run");
  `,
  );
  const p = extractLook(
    fixture(`
    import { PRESETS as people, createCharacter as build } from 'kit/character.js';
    const pilot = build({...people.pilot, name:'Sam', hair:{style:'curly', color:'brown'}});
    drawCharacter(g, {name:'Alex', outfit:{shirt:'red'}});
    makeRobot({name:'Dot', appearance:'round'});
  `),
  );
  assert.deepEqual(
    p.characters.map((c) => c.name),
    ["Sam", "Alex", "Dot"],
  );
  assert.equal(p.characters[0].helper, "PRESETS.pilot");
  assert.match(p.characters[0].description, /scarf gold/);
  assert.match(p.characters[0].description, /hair style curly/);
  assert.match(p.characters[1].description, /shirt red/);
  assert.doesNotMatch(JSON.stringify(p), /Stranger|aaccbb/);
});

test("camera methods, framing, transitions and saved holds invalidate the cache", () => {
  const options = fixture(`
    const cam = cameraPath({ set:'hangar', fov:35, pos:[0,0,10] }).pushIn(8).key(20,{pos:[0,0,5]});
    cam.dissolve(12, { set:'cabin' }).orbit(30);
    other.push(1);
  `);
  const p = extractLook(options);
  for (const move of ["Push-in", "35°", "Keyframed", "Cross-dissolve", "Orbit"]) assert.ok(p.camera.includes(move));
  assert.match(p.layout, /hangar.*cabin/);
  assert.doesNotMatch(p.camera, /Drift/);
  write(path.join(options.project, "edit/camera.json"), '{"shots":[{"drift":40,"fov":22}]}');
  assert.match(extractLook(options).camera, /holds.*Drift.*22°/);
});

test("caption defaults, grouping, project overrides and kit typography", () => {
  write(path.join(root, "kit/captions.js"), `export const CAPTION = {font:'75px "Arial Black", Arial', fill:'#abc'};`);
  const options = fixture(
    "import { captionsFromWords } from 'kit/captions.js'; const caps = captionsFromWords(WORDS);",
  );
  const p = extractLook(options);
  assert.deepEqual(p.captions, { ...defaultCaptions, grouping: "Up to 2 words, 9 characters, minimum 3 frames" });
  assert.equal(p.confidence.captions, "Detected");
  assert.deepEqual(p.fonts, [{ family: "Arial Black", weight: "" }]);
  assert.deepEqual(p.colours, []);
  write(
    path.join(options.scene, "shotplan.js"),
    "const opts={ maxWords:3, maxChars:16, minFrames:4 }; captionsFromWords(WORDS,opts);",
  );
  const captions = { on: false, pos: "top", color: "#ffcc00" } as const;
  assert.deepEqual(extractLook({ ...options, captions }).captions, {
    ...captions,
    grouping: "Up to 3 words, 16 characters, minimum 4 frames",
  });
});

test("malformed modules and dynamic expressions leave safe partial results without executing anything", () => {
  const options = fixture(
    `
    import './bad.js'; import('./runtime.js');
    globalThis.executed = true; throw Error("forbidden");
    const C = { bg: '#123123', skin: chooseColour() };
    ctx.font = getFont(); createCharacter(getPerson());
  `,
    { "bad.js": "export const = ?", "runtime.js": "const secret='#ff0000'" },
  );
  const p = extractLook(options);
  assert.ok(p.partial);
  assert.equal(p.confidence.characters, "Needs description");
  assert.equal(p.confidence.fonts, "Needs description");
  assert.equal(p.confidence.colours, "Estimated");
  assert.deepEqual(p.colours, [{ hex: "#123123", role: "bg" }]);
  assert.equal(Object.hasOwn(globalThis, "executed"), false);
  assert.ok(extractLook(fixture("function (")).partial);
});

test("rejects escaping, linked, hidden, oversized and non-JavaScript inputs, including unapproved styles", () => {
  const blocked = "const stolen = '#ff3300'";
  const options = fixture(
    `
    import '../outside.js'; import './link.js'; import './hard.js'; import './nested/leak.js';
    import './.hidden.js'; import './words.js'; import './info.txt'; import './huge.js';
    import { C } from 'styles/co99/example/env.js'; import { X } from 'styles/ink/../../private.js';
    import './good.js'; ctx.fillStyle = C.ink; ctx.fillStyle = X.ink;
  `,
    {
      "../outside.js": blocked,
      "../other/leak.js": blocked,
      ".hidden.js": blocked,
      "words.js": blocked,
      "info.txt": blocked,
      "huge.js": blocked + " ".repeat(520000),
      "good.js": "const safe = '#fedcba'",
    },
  );
  write(path.join(root, "styles/co99/example/env.js"), "export const C={ink:'#ff3300'};");
  write(path.join(root, "private.js"), "export const X={ink:'#ff3300'};");
  const f = (name: string) => path.join(options.scene, name);
  fs.symlinkSync("../outside.js", f("link.js"));
  fs.symlinkSync("../other", f("nested"));
  fs.linkSync(f("../outside.js"), f("hard.js"));
  const p = extractLook(options);
  assert.ok(p.partial);
  assert.deepEqual(p.colours, [{ hex: "#fedcba", role: "safe" }]);
  fs.symlinkSync("scene", path.join(options.project, "linked"));
  assert.equal(extractLook({ ...options, scene: path.join(options.project, "linked") }).colours.length, 0);
});

test("depth and file limits bound static import graphs", () => {
  const files: Record<string, string> = {};
  for (let i = 0; i < 40; i++) files[i + ".js"] = i === 39 ? "const bad = '#123'" : `import './${i + 1}.js'`;
  const options = fixture("import './0.js'", files);
  assert.ok(extractLook(options).partial);
  write(
    path.join(options.scene, "shotplan.js"),
    Object.keys(files)
      .map((f) => `import './${f}'`)
      .join(";"),
  );
  assert.equal(extractLook(options).colours.length, 0);
});

test("review exposes every editor, enforces brand priority and validates submitted profiles", () => {
  const profile = extractLook(fixture("const C = { sky:'#336699' };"));
  const brand = [{ role: "Main", hex: "#abcdef" }];
  assert.deepEqual(effectivePalette(profile, brand), brand);
  assert.deepEqual(effectivePalette(profile, []), profile.colours);
  const html = renderToStaticMarkup(createElement(LookProfilePanel, { profile, brand, onChange() {} }));
  assert.equal(html.match(/aria-label="Edit /g)?.length, categoryKeys.length);
  assert.match(html, /Effective palette.*Brand colours take priority.*#abcdef/);
  const look = { source: "remix", baseVideo: "one", sourceVersion: 2, profile };
  assert.deepEqual(submittedLook({ look }), look);
  assert.throws(() => submittedLook({ look: { ...look, sourceVersion: 3 } }));
  assert.throws(() => submittedLook({ look: { source: "builtin", style: "ink", profile } }));
  assert.throws(() =>
    submittedLook({ look: { ...look, profile: { ...profile, colours: [{ hex: "red", role: "" }] } } }),
  );
});

test("incomplete syntax and computed settings keep the known portions of the look", () => {
  const broken = extractLook(fixture("const primary = '#f51';\nexport const plan = ("));
  assert.ok(broken.partial);
  assert.equal(broken.colours[0].hex, "#ff5511");
  const p = extractLook(
    fixture(`
    const palette = { base: '#fea', accent: randomColour() };
    g.font = 'bold 24px Inter'; g.font = getFont();
    captionsFromWords(words, { maxWords: runtimeSize() });
    const props = createProps(lit); props.crate(); props.table();
  `),
  );
  assert.ok(p.partial);
  assert.equal(p.confidence.colours, "Estimated");
  assert.equal(p.confidence.fonts, "Estimated");
  assert.equal(p.confidence.captions, "Estimated");
  assert.match(p.layout, /props.crate.*props.table/);
});
