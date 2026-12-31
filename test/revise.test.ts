import assert from "node:assert/strict";
import { after, test } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = process.cwd(),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "revise-test-"));
process.chdir(tmp);
fs.mkdirSync("story", { recursive: true });
fs.copyFileSync(path.join(root, "story/methods.json"), "story/methods.json");
process.env.APP_DB = path.join(tmp, "test.db");
process.env.APP_SETTINGS = path.join(tmp, "settings.json");
const { db } = await import("../src/lib/core/db");
const { dir, getProject, readJSON, saveProject, writeJSON } = await import("../src/lib/core/server");
const { assemble, match, captionEdits, linesOf, owners, reviseVoice, reviseLines, rewrite, tidy, recoverLines } =
  await import("../src/lib/projects/revise");
const { sentenceSpans, wav, warpMap, RATE } = await import("../src/lib/sound/voice");
const { stepState } = await import("../src/lib/projects/steps");
const { createProject } = await import("../src/lib/projects/createProject");
const { syncEffects, unseen } = await import("../src/lib/sound/soundSync");
const { unwarp, warp } = await import("../kit/timewarp.js");
const { editCaptions } = await import("../kit/captions.js");
after(() => {
  db().close();
  process.chdir(root);
  fs.rmSync(tmp, { recursive: true, force: true });
});

const TEXT = "One is here. Two is here.\n\nThree is here. Four is here.";
// each sentence: 1 s of its own loudness, 0.4 s of silence after it
function voice(names: string[]) {
  const words = names.flatMap((n, i) =>
    [n, "is", "here."].map((word, k) => ({
      word,
      start: +(0.1 + i * 1.4 + k * 0.33).toFixed(3),
      end: +(0.1 + i * 1.4 + k * 0.33 + 0.3).toFixed(3),
    })),
  );
  const pcm = Buffer.alloc(Math.round(names.length * 1.4 * RATE) * 2);
  for (const [i, s] of sentenceSpans(words).entries())
    for (let x = Math.round(s.from * RATE); x < s.to * RATE; x++) pcm.writeInt16LE(1000 * (i + 1), x * 2);
  return { pcm, words, spans: sentenceSpans(words) };
}
function project() {
  const p = createProject({ title: "Lines", script: TEXT, seconds: 30 }),
    v = voice(["One", "Two", "Three", "Four"]),
    d = dir(p.id);
  for (const f of ["audio", "scene", "edit"]) fs.mkdirSync(path.join(d, f), { recursive: true });
  writeJSON(path.join(d, "words.json"), v.words);
  fs.writeFileSync(path.join(d, "scene/words.js"), "export const WORDS = [];");
  fs.writeFileSync(path.join(d, "scene/shotplan.js"), "");
  fs.writeFileSync(path.join(d, "audio/voice.wav"), wav(v.pcm));
  return p.id;
}

test("sentences find their old line, text is made readable and paragraphs stay", () => {
  assert.deepEqual(owners(["a", "b", "c"], ["a", "x", "y", "c", "d"]), [0, 1, 1, 2, 2]);
  assert.deepEqual(owners(["a", "b", "c"], ["c"]), [2]);
  assert.deepEqual(owners(["a", "b"], ["x", "a", "b"]), [0, 0, 1]);
  assert.deepEqual(
    [tidy("  New [loud] text, "), tidy("“Go.”"), tidy("Ok?"), tidy(" ")],
    ["New loud text.", '"Go."', "Ok?", ""],
  );
  assert.equal(
    rewrite(TEXT, [1, 1, 1, 1], ["One is here.", "", "New. More.", "Four is here."]),
    "One is here.\n\nNew. More. Four is here.",
  );
});

test("a new sentence is cut in, the rest of the voice is copied sample by sample", () => {
  const old = voice(["One", "Two", "Three", "Four"]),
    fresh = voice(["New"]);
  const same = assemble(old, null, [0, 1, 2, 3]);
  assert.ok(same.pcm.equals(old.pcm));
  assert.deepEqual(same.words, old.words);
  const r = assemble(old, fresh, [0, null, 2, 3]),
    s = sentenceSpans(r.words),
    at = (t: number) => r.pcm.readInt16LE(Math.round(t * RATE) * 2);
  assert.deepEqual(
    r.words.map((w) => w.word).filter((w) => w[0] === w[0].toUpperCase()),
    ["One", "New", "Three", "Four"],
  );
  assert.deepEqual(
    s.map((x) => at((x.from + x.to) / 2)),
    [1000, 1000, 3000, 4000],
  );
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(s[i].from - s[i - 1].to - 0.44) < 0.01, "the pauses stay");
  assert.equal(at((s[0].to + s[1].from) / 2), 0);
  const loud = voice(["A", "B"]),
    mid = (k: number) => loud.pcm.readInt16LE(Math.round(((loud.spans[k].from + loud.spans[k].to) / 2) * RATE) * 2);
  for (let i = 0; i < loud.pcm.length; i += 2)
    loud.pcm.writeInt16LE(loud.pcm.readInt16LE(i) * (i < 1.4 * RATE * 2 ? 1 : 8), i);
  match(old, loud); // 1000 and 16000 against 1000 to 4000
  assert.ok(mid(0) >= 990 && mid(1) <= 8000 && mid(1) >= 3900, `${mid(0)} ${mid(1)}`);
});

test("the scene's clock follows longer, removed and first or last sentences", () => {
  const base = voice(["One", "Two", "Three", "Four"]).words,
    spans = sentenceSpans(base);
  const more = voice(["One", "Two", "Extra", "Three", "Four"]).words,
    m = warpMap(more, base, [1, 2, 1, 1]),
    s = sentenceSpans(more);
  assert.ok(
    Math.abs(warp(m, s[1].from) - spans[1].from) < 1e-6 &&
      Math.abs(warp(m, s[2].to) - spans[1].to) < 1e-6 &&
      Math.abs(warp(m, s[3].from) - spans[2].from) < 1e-6,
  );
  for (const slots of [
    [1, 0, 1, 1],
    [0, 1, 1, 1],
    [1, 1, 1, 0],
  ]) {
    const map = warpMap(voice(["A", "B", "C"]).words, base, slots),
      gone = spans[slots.indexOf(0)];
    assert.ok(map.every(([v, t], i) => !i || (v > map[i - 1][0] && t > map[i - 1][1])));
    assert.ok(unseen(map, (gone.from + gone.to) / 2), "its movements make no sound");
    for (const [k, x] of spans.entries()) if (slots[k]) assert.ok(!unseen(map, (x.from + x.to) / 2));
    // the scene is 1 s longer than its last word; a dissolve lies up to 8 frames on both sides of a sentence's start
    const next = spans[slots.indexOf(0) + 1],
      end = Math.ceil(unwarp(map, spans[3].to + 1) * 30);
    for (let f = 0; f < end; f++) {
      const t = warp(map, f / 30);
      assert.ok(
        t < gone.from - 0.2 || (next && t > next.from + 0.2),
        `frame ${f} of ${end} shows the removed sentence: ${t}`,
      );
    }
  }
  const map = warpMap(voice(["A", "B", "C"]).words, base, [1, 0, 1, 1]);
  const cue = (frame: number) => ({ eventId: "e" + frame, frame, name: "x", seconds: 1, syncOffset: 0 }),
    clip = (id: string) => ({ eventId: id, id, t: 0, name: "x", file: "x.wav", source: "procedural" as const });
  assert.deepEqual(
    syncEffects([clip("e60"), clip("e100")], { frames: 170, cues: [cue(60), cue(100)], silences: [] }, map).map(
      (e) => e.id,
    ),
    ["e100"],
  );
  assert.throws(() => warpMap(voice(["A"]).words, base, [1, 0, 1, 0]));
});

test("removing and restoring a sentence keeps the scene and moves holds", async () => {
  const id = project(),
    d = dir(id),
    log = () => {};
  const p = getProject(id)!;
  p.levels = { sentences: { 2: 50 } } as typeof p.levels;
  saveProject(p);
  const hold = { from: Math.round(3.3 * 30), to: Math.round(3.8 * 30), pos: [0, 0, 0] };
  writeJSON(path.join(d, "edit/camera.json"), { version: 1, shots: [hold] });
  const words = fs.readFileSync(path.join(d, "scene/words.js"), "utf8");
  assert.equal(
    await reviseVoice(
      id,
      linesOf(id)!.map((l) => l.text),
      log,
    ),
    false,
  );
  await reviseLines(id, "", [{ line: 1, text: "" }], log, log);
  assert.deepEqual(
    linesOf(id)!.map((l) => l.text),
    ["One is here.", "", "Three is here.", "Four is here."],
  );
  assert.equal(linesOf(id)![1].was, "Two is here.");
  assert.equal(fs.readFileSync(path.join(d, "narration.txt"), "utf8"), "One is here.\n\nThree is here. Four is here.");
  assert.equal(fs.readFileSync(path.join(d, "scene/words.js"), "utf8"), words);
  assert.equal(stepState(getProject(id)!).voiceStale, false);
  assert.deepEqual(getProject(id)!.levels!.sentences, { 1: 50 });
  const moved = readJSON<{ shots: { from: number }[] }>(path.join(d, "edit/camera.json"), { shots: [] }).shots[0];
  const { map } = readJSON<{ map: [number, number][] }>(path.join(d, "edit/timewarp.json"), { map: [] });
  assert.ok(
    moved.from < hold.from - 30 && Math.abs(warp(map, moved.from / 30) * 30 - hold.from) <= 1,
    "the hold stays on its picture",
  );
  assert.deepEqual(captionEdits(id), [{ from: 45, to: 87, chunks: [] }]);
  await assert.rejects(
    reviseLines(
      id,
      "",
      [0, 2, 3].map((line) => ({ line, text: "" })),
      log,
      log,
    ),
    /at least one/,
  );
  await assert.rejects(reviseLines(id, "", [{ line: 9 }], log, log), /Invalid/);
  assert.ok(!fs.existsSync(path.join(d, "edit-undo")), "the copy is kept only while the change runs");
});

test("an app closed in the middle of a change puts everything back", async () => {
  const id = project(),
    d = dir(id),
    frozen = d + "-closed",
    files = ["narration.txt", "words.json", "audio/voice.wav", "scene/words.js"];
  const read = () => files.map((f) => fs.readFileSync(path.join(d, f), "base64")),
    before = read();
  await reviseLines(
    id,
    "",
    [{ line: 1, text: "" }],
    () => {
      fs.writeFileSync(path.join(d, "scene/words.js"), "half");
      fs.cpSync(d, frozen, { recursive: true });
    },
    () => {},
  );
  fs.rmSync(d, { recursive: true });
  fs.renameSync(frozen, d); // the disk as it was at that moment
  assert.notDeepEqual(read(), before);
  recoverLines(id);
  assert.deepEqual(read(), before);
  assert.ok(!fs.existsSync(path.join(d, "edit/timewarp.json")) && !fs.existsSync(path.join(d, "edit-undo")));
  recoverLines(id); // nothing left to do
  assert.deepEqual(read(), before);
});

test("changed captions replace only their own sentence", () => {
  const list = [
    { text: "One is", from: 0, to: 20 },
    { text: "here.", from: 21, to: 44 },
    { text: "Two", from: 45, to: 86 },
    { text: "Three", from: 87, to: 120 },
  ];
  assert.deepEqual(
    editCaptions(
      list,
      [
        {
          from: 45,
          to: 87,
          chunks: [
            { text: "New", from: 45, to: 60 },
            { text: "words.", from: 61, to: 90 },
          ],
        },
      ],
      121,
    ).map((c) => [c.text, c.from, c.to]),
    [
      ["One is", 0, 20],
      ["here.", 21, 44],
      ["New", 45, 60],
      ["words.", 61, 86],
      ["Three", 87, 120],
    ],
  );
  assert.deepEqual(
    editCaptions(list, [{ from: 87, to: null, chunks: [{ text: "End.", from: 87, to: 500 }] }], 121).at(-1),
    { text: "End.", from: 87, to: 120 },
  );
});
