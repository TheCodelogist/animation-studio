import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assistantLabel, chatDefaults, chatRun, isAgent, recentChat } from "../src/lib/agents/chat";
import { warp, unwarp } from "../kit/timewarp.js";
import { sentences, stack } from "../src/components/editor/timelineLayout";
import { weight, applyShots, drifted } from "../kit/edit.js";
import { sentencesOf } from "../src/lib/script/sentences";

// The server captures its project directory at import time. Keep test writes
// and cleanup away from the running studio, including when a test fails.
const original = process.cwd(),
  tmp = realpathSync(mkdtempSync(join(tmpdir(), "studio-core-")));
for (const name of ["story", "styles", "node_modules"]) symlinkSync(join(original, name), join(tmp, name), "junction");
process.chdir(tmp);
Object.assign(process.env, {
  APP_DB: join(tmp, "test.db"),
  APP_SETTINGS: join(tmp, "test-settings.json"),
});
after(() => {
  process.chdir(original);
  rmSync(tmp, { recursive: true, force: true });
});
const { codexEffortFor, PROJECTS } = await import("../src/lib/core/server");
const { claudeArgs, codexArgs, codexEvent, rule } = await import("../src/lib/agents/agents");
assert.equal(PROJECTS, join(tmp, "projects"));
const { gate, pairs, METHODS, METHOD_DESCRIPTIONS } = await import("../src/lib/script/story");
const { wordsFromAlignment, chunks, fitToOld, spliceInto, warpMap, tightenPauses, setPace, withRedone } =
  await import("../src/lib/sound/voice");

test("the real script gate returns a verdict using the bundled English word list", async () => {
  const cwd = mkdtempSync(join(tmp, "gate-"));
  mkdirSync(join(cwd, "story_panel"));
  const script = { format: "short", beats: [{ role: "hook", text: "Why is the sky blue?" }] };
  writeFileSync(join(cwd, "story_panel", "script.json"), JSON.stringify(script));
  writeFileSync(join(cwd, "FACTS.md"), "");
  assert.match((await gate(cwd, 30)).out, /^GATE (OPEN|CLOSED)\b/m);
});

test("each story method has a plain-English description in the picker", () => {
  assert.deepEqual(Object.keys(METHOD_DESCRIPTIONS).sort(), METHODS.map((m) => m.id).sort());
  for (const { id, question, fits } of METHODS) {
    const description = METHOD_DESCRIPTIONS[id];
    assert.ok(description.trim() && description !== question && description !== fits, id);
  }
});

test("pairs: every ordered pair once, split over judges", () => {
  const b = pairs(["a", "b", "c", "d"], 3);
  const all = b.batches.flat();
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map((q) => `${q.a}-${q.b}`)).size, 12);
  assert.deepEqual(
    all.map((q) => q.pair).sort((x, y) => x - y),
    [...Array(12).keys()],
  );
});

test("voice: character alignment -> words with offset", () => {
  const w = wordsFromAlignment(
    [..."Hi you."],
    [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6],
    [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
    10,
  );
  assert.deepEqual(w, [
    { word: "Hi", start: 10, end: 10.2 },
    { word: "you.", start: 10.3, end: 10.7 },
  ]);
  assert.deepEqual(chunks("One. Two! Three?", 9), ["One. Two!", "Three?"]);
});

test("timeline: words -> sentences", () => {
  const s = sentences([
    { word: "A", start: 0, end: 1 },
    { word: "b.", start: 1, end: 2 },
    { word: "C", start: 3, end: 4 },
  ]);
  assert.deepEqual(
    s.map((x) => [x.text, x.start, x.end]),
    [
      ["A b.", 0, 2],
      ["C", 3, 4],
    ],
  );
});

test("camera hold: blends in and out, full in the middle", () => {
  const s = { from: 100, to: 200, pos: [1, 2, 3], yaw: 0.5, pitch: 0.1, fov: 30 };
  assert.equal(weight(s, 99), 0);
  assert.equal(weight(s, 150), 1);
  assert.ok(weight(s, 105) > 0 && weight(s, 105) < 1);
  const c = applyShots({ pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 50 }, [s], 150);
  assert.deepEqual(c.pos, [1, 2, 3]);
  assert.equal(c.fov, 30);
});

test("slug: Turkish letters become plain ASCII ids", async () => {
  const { slug } = await import("../src/lib/core/server");
  assert.equal(slug("Kırmızı Şemsiye Çiçek").replace(/-\d+$/, ""), "kirmizi-semsiye-cicek");
});

test("gentle drift: sways sideways around what it looks at and breathes (zoom in and out); 0 = frozen", () => {
  const s = { from: 0, to: 300, pos: [0, 0, 10], yaw: 0, pitch: 0, fov: 40, drift: 50 };
  const a = drifted(s, 90),
    b = drifted(s, 240);
  assert.ok(Math.abs(a.pos[0] - b.pos[0]) > 0.05); // it moves sideways
  assert.ok(Math.abs(a.pos[2] - 10) < 0.01 && Math.abs(b.pos[2] - 10) < 0.01); // not toward the subject
  const look = (c: typeof s) => [
    c.pos[0] - Math.sin(c.yaw) * Math.cos(c.pitch) * 4,
    c.pos[2] - Math.cos(c.yaw) * Math.cos(c.pitch) * 4,
  ];
  assert.ok(Math.hypot(look(a)[0] - 0, look(a)[1] - 6) < 0.05); // still aimed at the same point
  const fovs = [...Array(300).keys()].map((f) => drifted(s, f).fov);
  assert.ok(Math.min(...fovs) < 40 && Math.max(...fovs) > 40 && Math.max(...fovs) < 41.5); // slight zoom both ways, never a one-way push
  assert.deepEqual(drifted({ ...s, drift: 0 }, 240), { ...s, drift: 0 });
  assert.ok(Math.abs(drifted({ ...s, drift: 100 }, 90).pos[0]) > Math.abs(a.pos[0])); // stronger at 100 %
  const t = drifted({ ...s, drift: true }, 60),
    u = drifted(s, 60);
  assert.deepEqual([t.yaw, t.pos], [u.yaw, u.pos]); // older saves: true = 50 %
});

test("fit voice to scene: each new sentence starts where the old one did", () => {
  const RATE = 24000,
    w = (word: string, start: number, end: number) => ({ word, start, end });
  const neu = [w("New", 0.1, 0.4), w("one.", 0.4, 0.9), w("Second", 1.2, 1.6), w("line.", 1.6, 2.1)];
  const old = [w("Old", 0.5, 0.8), w("one.", 0.8, 1.4), w("Other", 3.0, 3.4), w("line.", 3.4, 3.9)];
  const pcm = Buffer.alloc(Math.ceil(2.3 * RATE) * 2, 1);
  const r = fitToOld(pcm, neu, old, () => {});
  assert.equal(r.words[0].start, 0.5);
  assert.equal(r.words[2].start, 3);
  assert.ok(r.pcm.length >= Math.floor(3.9 * RATE) * 2);
  assert.throws(() => fitToOld(pcm, neu, old.slice(0, 2), () => {}), /2 sentences|sentences/);
});

test("audioMix: gains, per-sentence level, music ducking, sound effects at their times, full length", async () => {
  const { audioMix } = await import("../src/lib/sound/music");
  const { gainOf, STANDARD } = await import("../src/lib/sound/mix");
  assert.equal(audioMix({}, 10).map, null);
  const r = audioMix(
    {
      voice: {
        path: "v.wav",
        gain: 1,
        spans: [
          { start: 2, end: 4, gain: 0.5 },
          { start: 4, end: 6, gain: 1 },
        ],
      },
      music: { path: "m.mp3", gain: 0.2, duck: true },
      sfx: [{ path: "a.wav", t: 1.5, gain: 0.7 }],
    },
    10,
  );
  assert.deepEqual(r.inputs, ["-i", "v.wav", "-stream_loop", "-1", "-i", "m.mp3", "-i", "a.wav"]);
  assert.match(
    r.filter!,
    /\[1:a\]aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo,volume=1\.0000,volume=volume=0\.5000:enable='between\(t,2\.00,4\.00\)'\[vo\]/,
  ); // only the changed sentence
  assert.match(r.filter!, /volume=0\.7000,adelay=delays=1500:all=1\[fx0\]/);
  assert.match(
    r.filter!,
    /\[v2\]\[duck\]\[fx0\]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur=10\.00,atrim=0:10\.00,alimiter=limit=0\.89:attack=5:release=50:level=false\[aout\]$/,
  );
  // 100 % = standard: a file 6 dB louder than the effects standard plays at half amplitude; 200 % doubles it
  assert.ok(Math.abs(gainOf(STANDARD.effects + 6, "effects", 100) - 10 ** (-6 / 20)) < 1e-9);
  assert.ok(Math.abs(gainOf(STANDARD.effects, "effects", 200) - 2) < 1e-9);
  assert.equal(gainOf(undefined, "music", 50), 0.5);
});

test("saved styles build on a general style", async () => {
  const d = await import("../src/lib/core/db");
  const { findStyle, styles } = await import("../src/lib/styles/styles");
  const base = styles()[0];
  assert.throws(() => d.saveStyle({ name: "", base: "", prompt: "x" }));
  const id = d.saveStyle({ name: "Brand", base: base.id, prompt: "navy #14213D, orange accents" });
  const s = findStyle(`my${id}`)!;
  assert.equal(s.base, base.id);
  assert.ok(s.prompt.startsWith(base.prompt) && s.prompt.includes("navy #14213D"));
  assert.equal(findStyle(base.id)?.id, base.id);
  assert.equal(findStyle("my999999"), undefined);
  assert.throws(() => d.saveStyle({ id: 999999, name: "Gone", base: "", prompt: "x" }), /No such style/);
});

test("brand kit: colours by role reach the scene brief; none = no brand line; the logo is copied in only when asked", async () => {
  const d = await import("../src/lib/core/brand"),
    fsm = await import("node:fs"),
    pathm = await import("node:path");
  const { brandBrief } = await import("../src/lib/scene/sceneBrief");
  const proj = { id: "brand-test" } as never;
  assert.equal(brandBrief(proj), "");
  assert.throws(() => d.setBrandKit({ colors: [{ hex: "blue", role: "Primary" }] }));
  assert.throws(() => d.setBrandKit({ colors: [{ hex: "#112233", role: "Everything" }] }));
  d.setBrandKit({
    colors: [
      { hex: "#14213d", role: "Primary" },
      { hex: "#FCA311", role: "Accent" },
    ],
    logoInVideo: true,
  });
  assert.match(brandBrief(proj), /Primary #14213D, Accent #FCA311/);
  assert.doesNotMatch(brandBrief(proj), /LOGO/, "no logo file yet");
  assert.equal(d.brandContext(), "", "no description yet");
  d.setBrandKit({ colors: d.brandKit().colors, logoInVideo: true, about: "  We sell tractors to farmers.  " });
  assert.match(brandBrief(proj), /BRAND CONTEXT .*We sell tractors to farmers\./);
  d.setBrandKit({ colors: d.brandKit().colors, logoInVideo: true });
  assert.equal(d.brandKit().about, "We sell tractors to farmers.", "saving colours alone keeps the description");
  d.setLogo("data:image/png;base64," + Buffer.from("png").toString("base64"));
  assert.throws(() => d.setLogo("data:image/svg+xml;base64,PHN2Zz4="), /PNG, JPG or WebP/);
  assert.ok(d.logoFile()?.endsWith("logo.png"));
  const { dir } = await import("../src/lib/core/server");
  try {
    // brandBrief copies the logo into the project folder: a throwaway one, removed even when an assert fails
    assert.match(brandBrief(proj), /BRAND LOGO: import \{ LOGO \} from '\.\.\/brand\/logo\.js'/);
    assert.ok(fsm.existsSync(pathm.join(dir("brand-test"), "brand", "logo.png")));
    assert.match(
      fsm.readFileSync(pathm.join(dir("brand-test"), "brand", "logo.js"), "utf8"),
      /export const LOGO = "data:image\/png;base64,/,
    );
  } finally {
    fsm.rmSync(dir("brand-test"), { recursive: true, force: true });
  }
  d.setLogo(null);
  assert.equal(d.logoFile(), null);
  d.setBrandName("  Tractor Co ");
  assert.match(brandBrief(proj), /BRAND COLOURS of Tractor Co \(/);
});

test("an agent's folder tells which video it works on", async () => {
  const { PROJECTS } = await import("../src/lib/core/server"),
    { projectOfDir } = await import("../src/lib/agents/agents"),
    { join } = await import("node:path");
  assert.equal(projectOfDir(join(PROJECTS, "abc", "scene")), "abc");
  assert.equal(projectOfDir("/tmp"), null);
});

test("saved styles: from a video (frozen scene copy leads the examples), base video in the brief", async () => {
  const d = await import("../src/lib/core/db"),
    fsm = await import("node:fs"),
    pathm = await import("node:path");
  const { findStyle, exampleDirs } = await import("../src/lib/styles/styles");
  const fromVideo = d.saveStyle({ name: "From video", base: "", prompt: "", video: "some-video" });
  const copy = d.styleCopyDir(fromVideo);
  try {
    fsm.mkdirSync(copy, { recursive: true });
    fsm.writeFileSync(pathm.join(copy, "shotplan.js"), "export const plan = {};");
    const s = findStyle(`my${fromVideo}`)!;
    assert.equal(exampleDirs(s)[0], copy);
    assert.match(s.prompt, /match the saved example/);
  } finally {
    fsm.rmSync(pathm.dirname(copy), { recursive: true, force: true });
  }
});

test("sound effects: the file's length is read from the WAV, only the trimmed part is mixed", async () => {
  const fs = await import("node:fs"),
    os = await import("node:os"),
    path = await import("node:path");
  const { wavSeconds } = await import("../src/lib/sound/sfx");
  const { audioMix } = await import("../src/lib/sound/music");
  const { fxSpan } = await import("../src/components/editor/timelineLayout");
  // 1.5 s of 44.1 kHz stereo 16-bit silence
  const data = Buffer.alloc(44100 * 4 * 1.5),
    h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24);
  h.writeUInt32LE(44100 * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fx-")), "a.wav");
  fs.writeFileSync(f, Buffer.concat([h, data]));
  assert.equal(wavSeconds(f), 1.5);
  assert.equal(wavSeconds(f + ".missing"), null);
  const m = audioMix({ sfx: [{ path: f, t: 2, gain: 1, off: 0.4, len: 0.6 }] }, 10);
  assert.match(m.filter!, /atrim=start=0\.400:end=1\.000,asetpts=PTS-STARTPTS,afade=t=in/);
  assert.match(m.filter!, /adelay=delays=2000/);
  assert.match(m.filter!, /\[1:a\]aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo,atrim/); // every input to 48 kHz stereo
  assert.doesNotMatch(audioMix({ sfx: [{ path: f, t: 0, gain: 1, len: 1 }] }, 5).filter!, /afade=t=in/); // uncut start: no fade in
  assert.deepEqual(fxSpan({ len: 5, full: 1.5 }), { off: 0, full: 1.5, len: 1.5 }); // never plays past the file
  assert.deepEqual(fxSpan({}), { off: 0, full: 4, len: 4 }); // old effects: 4 s, as the render always did
});

test("spliceInto: one sentence is redone in its slot, the others keep audio and timing", () => {
  const R = 24000,
    w = (word: string, start: number, end: number) => ({ word, start, end });
  const old = [w("One", 0.1, 0.5), w("two.", 0.5, 1), w("Three", 1.5, 2), w("four.", 2, 2.5), w("Five.", 3, 3.5)];
  const oldPcm = Buffer.alloc(4 * R * 2, 1); // non-zero everywhere
  const nw = [w("Tres", 0.0, 0.4), w("quatro.", 0.4, 1.0)],
    npcm = Buffer.alloc(1 * R * 2, 2);
  const r = spliceInto(oldPcm, old, npcm, nw, [1], 3, () => {});
  assert.deepEqual(
    r.words.map((x) => x.word),
    ["One", "two.", "Tres", "quatro.", "Five."],
  );
  assert.deepEqual(r.words.slice(0, 2), old.slice(0, 2));
  assert.deepEqual(r.words[4], old[4]);
  assert.equal(r.words[2].start, 1.5); // placed at the old sentence's start
  assert.equal(r.pcm.readInt16LE(Math.floor(0.3 * R) * 2), oldPcm.readInt16LE(0)); // sentence 1 untouched
  assert.equal(r.pcm.readInt16LE(Math.floor(3.2 * R) * 2), oldPcm.readInt16LE(0)); // sentence 3 untouched
  assert.throws(() => spliceInto(oldPcm, old, npcm, nw, [1], 4, () => {})); // sentence count changed
});

test("stack: overlapping clips go one under another, the rest stay on row 0", () => {
  const r = stack([
    { a: 0, b: 10 },
    { a: 5, b: 15 },
    { a: 12, b: 20 },
    { a: 6, b: 8 },
    { a: 30, b: 40 },
  ]);
  assert.deepEqual(r.row, [0, 1, 0, 2, 0]);
  assert.equal(r.rows, 3);
  assert.equal(stack([]).rows, 1);
});

test("wordsFromAlignment: audio tags are performed, not words", () => {
  const text = "[curious] Hi there. [sighs] Bye.",
    ch = [...text],
    st = ch.map((_, i) => i / 10),
    en = ch.map((_, i) => i / 10 + 0.05);
  assert.deepEqual(
    wordsFromAlignment(ch, st, en, 0).map((w) => w.word),
    ["Hi", "there.", "Bye."],
  );
});

test("time warp: natural voice time maps onto the scene's sentence slots and back", () => {
  const w = (word: string, start: number, end: number) => ({ word, start, end });
  const base = [w("One.", 0.5, 2), w("Two.", 3, 5)],
    voice = [w("One.", 0.2, 1.2), w("Two.", 1.5, 3)];
  const m = warpMap(voice, base);
  assert.equal(warp(m, 1.5), 3); // sentence 2 starts where the scene has it
  assert.equal(warp(m, 3), 5);
  assert.equal(warp(m, 4), 6); // past the end: slope 1
  for (const t of [0, 0.7, 1.35, 2.2, 3.5]) assert.ok(Math.abs(unwarp(m, warp(m, t)) - t) < 1e-9);
  assert.equal(warp(null, 2), 2);
  assert.throws(() => warpMap(voice.slice(0, 1), base));
});

test("tightenPauses: long silences shrink to a short breath, words move with the audio", () => {
  const R = 24000,
    tone = (s: number) => {
      const b = Buffer.alloc(Math.round(s * R) * 2);
      for (let i = 0; i < b.length / 2; i++) b.writeInt16LE(i % 2 ? 8000 : -8000, i * 2);
      return b;
    };
  const pcm = Buffer.concat([Buffer.alloc(0.3 * R * 2), tone(1), Buffer.alloc(0.6 * R * 2), tone(1)]); // 0.3 lead, word, 0.6 gap, word
  const w = [
    { word: "One.", start: 0.3, end: 1.3 },
    { word: "Two.", start: 1.9, end: 2.9 },
  ];
  const r = tightenPauses(pcm, w);
  assert.ok(Math.abs(r.words[0].start - 0.05) < 0.02);
  assert.ok(Math.abs(r.words[1].start - r.words[0].end - 0.16) < 0.02);
  assert.ok(Math.abs(r.pcm.length / 2 / R - (0.05 + 1 + 0.16 + 1)) < 0.03);
  const n = tightenPauses(pcm, w, 0.7); // a long video keeps its natural pauses
  assert.ok(Math.abs(n.words[1].start - n.words[0].end - 0.6) < 0.02);
});

test("setPace: a fast take is slowed to the asked words a minute, words move with the audio", () => {
  const R = 24000,
    pcm = Buffer.alloc(R * 2 * 10),
    w = Array.from({ length: 30 }, (_, i) => ({ word: "a", start: i / 3, end: i / 3 + 0.3 })); // 180 wpm
  const r = setPace(pcm, w, 160);
  assert.ok(Math.abs(r.pcm.length / 2 / R - 11.25) < 0.1);
  assert.ok(Math.abs(r.words[15].start - 5.625) < 0.01);
  assert.ok(Math.abs(setPace(pcm, w, 100).pcm.length / 2 / R - 12.5) < 0.1); // never stretched past the limit
});

test("withRedone: a redone sentence becomes its own take, the old take is split around it", () => {
  const t = { model: "v4", at: "x" };
  assert.deepEqual(
    withRedone([{ a: 0, b: 8, model: "v2", at: "" }], [3], 9, t).map((k) => [k.a, k.b, k.model]),
    [
      [0, 2, "v2"],
      [3, 3, "v4"],
      [4, 8, "v2"],
    ],
  );
  assert.deepEqual(
    withRedone([], [0, 8], 9, t).map((k) => [k.a, k.b]),
    [
      [0, 0],
      [1, 7],
      [8, 8],
    ],
  );
});

test("sentencesOf: a decimal point does not end a sentence", () => {
  assert.deepEqual(sentencesOf("About 0.5 grams, and 3.25 for cobalt. Less oxygen! Done"), [
    "About 0.5 grams, and 3.25 for cobalt.",
    "Less oxygen!",
    "Done",
  ]);
});

test("editor chat shows Antigravity for the saved gemini agent", () => {
  const defaults = chatDefaults({ defaultAgent: "gemini" });
  assert.equal(defaults.defaultAgent, "gemini");
  assert.equal(
    assistantLabel({ role: "assistant", agent: defaults.defaultAgent, model: "gemini-4-neon", text: "" }),
    "Antigravity · Gemini 4 Neon",
  );
});

test("editor chat validates agents, model IDs and efforts, even for inactive agents", () => {
  assert.deepEqual(["claude", "codex", "both", "Claude", "constructor", null, undefined, []].map(isAgent), [
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const run = (options: object) => chatRun({ agent: "claude", text: "Make it blue", ...options }, chatDefaults({}), 0);
  for (const agent of ["both", "Claude", "constructor", null, undefined, []])
    assert.throws(() => run({ agent }), /Choose Claude/);
  assert.throws(() => run({ models: { both: "any" } }), /Unknown agent/);
  assert.throws(() => run({ models: ["a"] }), /models by agent/);
  assert.throws(() => run({ efforts: null }), /efforts by agent/);
  assert.throws(() => run({ models: { claude: "Opus 5.6" } }), /Claude model/);
  assert.throws(() => run({ models: { codex: "claude-opus-5-6" } }), /Codex model/);
  assert.throws(() => run({ efforts: { claude: "default" } }), /Claude effort/);
  assert.throws(() => run({ efforts: { codex: "max" } }), /Codex effort/);
  assert.throws(() => run({ efforts: { codex: null } }), /Codex effort/);
});

test("editor chat uses the saved default agent and falls back to Claude", () => {
  assert.equal(chatDefaults({}).defaultAgent, "claude");
  assert.equal(chatDefaults({ defaultAgent: "claude" }).defaultAgent, "claude");
  assert.equal(chatDefaults({ defaultAgent: "codex" }).defaultAgent, "codex");
  assert.equal(chatDefaults({ defaultAgent: "unknown" }).defaultAgent, "claude");
});

test("settings reject invalid default agents", async () => {
  const { PUT } = await import("../src/app/api/settings/route");
  for (const defaultAgent of ["Claude", "both", "", null, 1, ["codex"], {}]) {
    const response = await PUT(
      new Request("http://localhost/api/settings", {
        method: "PUT",
        body: JSON.stringify({ defaultAgent }),
      }),
    );
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Invalid default agent." });
  }
});

test("Chat merges defaults and resolves auto per message", () => {
  const defaults = chatDefaults({
    claudeModel: "claude-sonnet-5-6",
    claudeEffort: "max",
    codexModel: "gpt-6.2-sol",
    codexEffort: "medium",
  });
  const msg = {
    agent: "codex",
    text: "Make it blue",
    models: { codex: "gpt-6.2-astra" },
    efforts: { claude: "auto", codex: "auto" },
  };
  assert.deepEqual(chatRun(msg, defaults, 0), { agent: "codex", model: "gpt-6.2-astra", effort: "low" });
  for (const agent of ["claude", "codex"]) {
    assert.equal(chatRun({ ...msg, agent }, defaults, 0).effort, "low");
    assert.equal(chatRun({ ...msg, agent }, defaults, 1).effort, "medium");
    assert.equal(chatRun({ ...msg, agent, markCount: 3 }, defaults, 0).effort, "high");
  }
  assert.equal(chatRun({ ...msg, markCount: 3 }, defaults, 0).effort, "high");
  assert.deepEqual(chatRun({ agent: "codex", text: "Redo the scene" }, defaults, 0), {
    agent: "codex",
    model: "gpt-6.2-sol",
    effort: "medium",
  });
  assert.equal(chatRun({ agent: "claude", text: "Fix it" }, defaults, 0).effort, "max");
});

test("shared history labels old and new messages and excludes the current request", () => {
  const lines = Array.from({ length: 12 }, (_, i) => ({
    role: i % 2 ? "claude" : "codex",
    text: String(i).repeat(650),
  }));
  const history = recentChat(lines).split("\n");
  assert.equal(history.length, 10);
  assert.equal(history[0], "Claude: " + "1".repeat(600));
  assert.equal(history[9], "Codex: " + "10".repeat(300));
  const entry = {
    role: "assistant",
    agent: "claude",
    model: "claude-opus-5-6",
    effort: "default",
    text: "Made it blue",
  } as const;
  assert.equal(assistantLabel(entry), "Claude · Opus 5.6 · Auto");
  assert.equal(assistantLabel({ role: "codex", text: "OK" }), "Codex");
  assert.equal(
    recentChat([
      { role: "user", text: "Hi" },
      { role: "user", agent: "claude", text: "Make it\nblue" },
      entry,
      { role: "codex", model: "gpt-6.3-astra", text: "Checked" },
      { role: "user", text: "Current" },
    ]),
    "User: Hi\nUser → Claude: Make it blue\nClaude · claude-opus-5-6: Made it blue\nCodex · gpt-6.3-astra: Checked",
  );
});

test("CLI overrides take precedence, log effective choices and always set Claude effort", () => {
  const logs: string[] = [],
    log = (line: string) => logs.push(line);
  const settings = {
    claudeEffort: "max",
    claudeModel: "claude-opus-5-6",
    codexModel: "gpt-6.2-sol",
    codexEffort: "low",
  };
  const opts = { cwd: ".", prompt: "Hello" };
  const args = claudeArgs(settings, { ...opts, log, model: "claude-sonnet-5-6", effort: "xhigh" });
  assert.equal(args[args.indexOf("--model") + 1], "claude-sonnet-5-6");
  assert.equal(args[args.indexOf("--effort") + 1], "xhigh");
  assert.ok(claudeArgs(settings, opts).includes("max"));
  for (const effort of ["default", "", "auto", undefined]) {
    const auto = claudeArgs({}, { ...opts, effort });
    assert.equal(auto[auto.indexOf("--effort") + 1], "high");
  }
  const codex = codexArgs(settings, [], { log, model: "gpt-6.3-astra", effort: "high" });
  assert.equal(codex[codex.indexOf("-m") + 1], "gpt-6.3-astra");
  assert.ok(codex.includes("model_reasoning_effort=high"));
  assert.ok(
    codexArgs(settings, [], { text: "Redo the scene", effort: "auto" }).includes("model_reasoning_effort=high"),
  );
  assert.deepEqual(logs, ["Claude claude-sonnet-5-6 · effort xhigh", "Codex gpt-6.3-astra · effort high"]);
});

test("automatic Codex effort reserves low for one short local edit", () => {
  for (const text of [
    "Make the sky more orange",
    "Shrink the logo",
    "Slow the crane down",
    "Change the label to Stop",
    "Nudge the camera left",
  ]) {
    assert.equal(codexEffortFor(text, 0, 1), "low", text);
  }
  assert.equal(codexEffortFor("Make it blue and smaller", 0, 0), "medium");
  assert.equal(codexEffortFor("Make the transition smoother", 0, 0), "medium");
  assert.equal(codexEffortFor("Make it blue", 1, 0), "medium");
  assert.equal(codexEffortFor("Make it blue", 0, 2), "medium");
});

test("structural requests, long messages and many inputs take high effort", () => {
  for (const text of [
    "Rebuild the intro",
    "Redo the blue car",
    "Add a new shot",
    "Create a scene",
    "Slow down several shots",
    "details ".repeat(60),
  ]) {
    assert.equal(codexEffortFor(text, 0, 0), "high", text);
  }
  assert.equal(codexEffortFor("Make it blue", 3, 0), "high");
  assert.equal(codexEffortFor("Make it blue", 1, 3), "high");
});

test("Codex logs the resolved defaults and respects manual settings", () => {
  const lines: string[] = [];
  const request = { text: "Make it blue", log: (line: string) => lines.push(line) };
  assert.ok(codexArgs({}, [], request).includes("model_reasoning_effort=low"));
  for (const codexEffort of ["low", "medium", "high"]) {
    const args = codexArgs({ codexModel: "gpt-6.2-sol", codexEffort }, [], { ...request, text: "Redo the scene" });
    assert.ok(args.includes("gpt-6.2-sol"));
    assert.ok(args.includes(`model_reasoning_effort=${codexEffort}`));
  }
  assert.equal(lines[0], "Codex gpt-6.3-astra · effort low");
  assert.equal(lines[2], "Codex gpt-6.2-sol · effort medium");
});

test("Codex edits use a bounded workspace, fresh configuration and ordered images", () => {
  const args = codexArgs({}, ["one.png", "two.jpg"], { text: "Make it blue" });
  for (const flag of [
    "--ephemeral",
    "--ignore-user-config",
    "workspace-write",
    "sandbox_workspace_write.network_access=false",
    "sandbox_workspace_write.exclude_slash_tmp=true",
    "sandbox_workspace_write.exclude_tmpdir_env_var=true",
    "plugins={}",
    "mcp_servers={}",
    "model_reasoning_effort=medium",
    "gpt-6.3-astra",
  ])
    assert.ok(args.includes(flag), flag);
  assert.deepEqual(args.slice(-5), ["-i", "one.png", "-i", "two.jpg", "-"]);
  assert.ok(codexArgs({ codexEffort: "low" }, []).includes("model_reasoning_effort=low"));
});

test("Codex JSON events separate progress, reply and usage without double counting cached input", () => {
  assert.deepEqual(codexEvent("invalid"), {});
  assert.ok(codexEvent('{"type":"item.started","item":{"type":"file_change"}}').progress);
  assert.deepEqual(
    codexEvent('{"type":"item.completed","item":{"type":"command_execution","aggregated_output":"private"}}'),
    {},
  );
  assert.equal(codexEvent('{"type":"item.completed","item":{"type":"agent_message","text":"Done"}}').text, "Done");
  assert.equal(
    codexEvent('{"type":"turn.completed","usage":{"input_tokens":20,"cached_input_tokens":5,"output_tokens":4}}')
      .tokens,
    24,
  );
  assert.ok(codexEvent('{"type":"turn.failed"}').failed);
});

test("themed presets resolve without base animations and have attributed picker stills", async () => {
  const { styles, findStyle } = await import("../src/lib/styles/styles"),
    fs = await import("node:fs");
  const looks = styles().filter((s) => s.id.startsWith("newgen-"));
  assert.equal(looks.length, 14);
  assert.equal(new Set(looks.map((s) => s.id)).size, looks.length);
  for (const s of looks) {
    const ref = `styles/${s.id}/reference`;
    assert.equal(findStyle(s.id)?.name, s.name);
    assert.match(fs.readFileSync(`${ref}/SOURCE.md`, "utf8"), /github.com\/doorlessai\/explainer-video/);
    assert.ok(fs.statSync(`${ref}/preview.webp`).size > 0);
    assert.ok(fs.statSync(`${ref}/example.html`).size <= 2_000_000);
  }
});

test("rebuilding drops disabled and replaced logos while Undo keeps each scene playable", async () => {
  const d = await import("../src/lib/core/brand"),
    fs = await import("node:fs");
  const { brandBrief } = await import("../src/lib/scene/sceneBrief"),
    { restoreVersion } = await import("../src/lib/scene/sceneVersions"),
    { writeStarter } = await import("../src/lib/scene/scene");
  const p = { id: "logo-rebuild", title: "Logo", topic: "Logo", style: "", seconds: 20, created: "" };
  const logo = (ext: string) => join(PROJECTS, p.id, "brand", "logo." + ext);
  d.setLogo("data:image/png;base64,YQ==");
  d.setBrandKit({ colors: [], logoInVideo: true });
  brandBrief(p);
  writeStarter(p);
  d.setBrandKit({ colors: [], logoInVideo: false });
  assert.doesNotMatch(brandBrief(p), /BRAND LOGO:/);
  assert.ok(!fs.existsSync(logo("js")) && !fs.existsSync(logo("png")));
  writeStarter(p);
  restoreVersion(p.id, 1);
  assert.match(fs.readFileSync(logo("js"), "utf8"), /image\/png;base64,YQ==/);
  d.setLogo("data:image/webp;base64,Yg==");
  d.setBrandKit({ colors: [], logoInVideo: true });
  brandBrief(p);
  assert.ok(!fs.existsSync(logo("png")) && fs.existsSync(logo("webp")));
  writeStarter(p);
  d.setLogo(null);
  brandBrief(p);
  assert.ok(!fs.existsSync(logo("js")) && !fs.existsSync(logo("webp")));
  restoreVersion(p.id, 3);
  assert.match(fs.readFileSync(logo("js"), "utf8"), /image\/webp;base64,Yg==/);
  restoreVersion(p.id, 2);
  assert.ok(!fs.existsSync(logo("js")));
});

test("file rules for the agent use the path form Claude Code matches, on Windows too", () => {
  assert.equal(rule("/Users/me/app"), "//Users/me/app");
  assert.equal(rule("C:\\Users\\me\\app"), "//c/Users/me/app");
});
