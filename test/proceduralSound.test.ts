import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { dir, getProject, saveProject, type Project } from "../src/lib/core/server";
import { describedEffect, effectFor, synthBed, synthEffect } from "../src/lib/sound/proceduralSound";
import { beds, soundDefaults } from "../src/lib/sound/soundSources";
import { makeSfx, setSfx, sfxOf } from "../src/lib/sound/sfx";
import { generateBed } from "../src/lib/sound/music";

process.env.APP_DB = ":memory:"; // read when the database is first used

function measure(b: Buffer, seconds: number) {
  assert.equal(b.toString("ascii", 0, 4), "RIFF");
  assert.equal(b.readUInt32LE(4), b.length - 8);
  assert.equal(b.toString("ascii", 8, 16), "WAVEfmt ");
  assert.equal(b.readUInt16LE(20), 1);
  assert.equal(b.readUInt16LE(22), 2);
  assert.equal(b.readUInt32LE(24), 44100);
  assert.equal(b.readUInt32LE(28), 176400);
  assert.equal(b.readUInt16LE(32), 4);
  assert.equal(b.readUInt16LE(34), 16);
  assert.equal(b.toString("ascii", 36, 40), "data");
  assert.equal(b.readUInt32LE(40), b.length - 44);
  assert.equal(b.length, 44 + Math.round(seconds * 44100) * 4);
  let left = 0,
    right = 0,
    peak = 0,
    at = 0;
  for (let i = 44; i < b.length; i += 4) {
    const l = b.readInt16LE(i) / 32768,
      r = b.readInt16LE(i + 2) / 32768;
    left += l * l;
    right += r * r;
    const x = Math.max(Math.abs(l), Math.abs(r));
    if (x > peak) {
      peak = x;
      at = (i - 44) / 176400;
    }
  }
  assert.ok(peak > 0.03 && peak < 0.79);
  const rms = Math.sqrt((left + right) / (2 * seconds * 44100));
  assert.ok(rms > 0.004 && rms < 0.08);
  return { at, left, right, rms };
}

test("each effect produces repeatable stereo PCM with headroom and a timed accent", () => {
  const effects = [
    "click",
    "tick",
    "tap",
    "thud",
    "whoosh",
    "scrape",
    "snap",
    "pop",
    "drop",
    "splash",
    "ping",
    "engage",
    "accent",
  ] as const;
  const distinct = new Set<string>();
  for (const kind of effects) {
    assert.equal(effectFor(kind), kind);
    const sound = synthEffect(kind, { syncOffset: 0.2 });
    assert.equal(sound.syncOffset, 0.2);
    assert.ok(sound.wav.equals(synthEffect(kind, { syncOffset: 0.2 }).wav));
    const { at } = measure(sound.wav, 1);
    assert.ok(Math.abs(at - sound.syncOffset) < 1 / 30, kind);
    assert.equal(sound.wav.readInt32LE(44), 0);
    assert.equal(sound.wav.readInt32LE(sound.wav.length - 4), 0);
    distinct.add(sound.wav.toString("hex", 35380, 35480));
  }
  assert.equal(distinct.size, effects.length);
  assert.equal(effectFor("metallic ping"), "ping");
  assert.equal(effectFor("water drop"), "drop");
  assert.equal(effectFor("water splash"), "splash");
  assert.equal(effectFor("mechanical engage"), "engage");
  assert.equal(effectFor("tonal accent"), "accent");
  assert.equal(effectFor("heavy impact"), "thud");
  assert.equal(effectFor("air"), "whoosh");
  assert.equal(effectFor("friction"), "scrape");
  assert.equal(effectFor("birdsong"), undefined);
});

test("material, pitch, pan and event identity vary the sound independently", () => {
  const original = synthEffect("tap").wav;
  assert.ok(!synthEffect("tap", { material: "metal" }).wav.equals(original));
  assert.ok(!synthEffect("tap", { pitch: -7 }).wav.equals(original));
  const l = measure(synthEffect("tap", { pan: -1, seconds: 0.5 }).wav, 0.5);
  const r = measure(synthEffect("tap", { pan: 1, seconds: 4 }).wav, 4);
  assert.ok(l.left > 10 * l.right && r.right > 10 * r.left);
  const a = describedEffect("metal click", "door");
  assert.equal(a.material, "metal");
  assert.deepEqual(a, describedEffect("metal click", "door"));
  assert.ok(!synthEffect("click", a).wav.equals(synthEffect("click", describedEffect("metal click", "gate")).wav));
  const late = synthEffect("tick", { seconds: 0.5, syncOffset: 0.49999 });
  assert.ok(Math.abs(measure(late.wav, 0.5).at - late.syncOffset) < 0.005);
});

test("all six music beds are deterministic short loops with consistent levels", () => {
  const distinct = new Set<string>();
  for (const bed of beds) {
    const { wav, seconds } = synthBed(bed);
    assert.ok(seconds >= 8 && seconds <= 16);
    assert.ok(wav.equals(synthBed(bed).wav));
    assert.ok(Math.abs(measure(wav, seconds).rms - 0.023) < 0.001);
    for (const channel of [0, 2])
      assert.ok(Math.abs(wav.readInt16LE(44 + channel) - wav.readInt16LE(wav.length - 4 + channel)) < 500);
    distinct.add(wav.toString("hex", 44, 144));
  }
  assert.equal(distinct.size, 6);
});

test("reject invalid parameters before allocating a waveform", () => {
  for (const options of [
    { seconds: Infinity },
    { seconds: 0.49 },
    { seconds: 4.1 },
    { syncOffset: -0.1 },
    { syncOffset: 1 },
    { seed: NaN },
    { pitch: 13 },
    { pan: -1.01 },
    { pan: "0" },
    { material: "constructor" },
  ])
    assert.throws(() => synthEffect("tap", options as never));
  assert.throws(() => synthEffect("__proto__" as never));
  assert.throws(() => synthBed("constructor" as never));
});

test("sound defaults stay offline unless a supported source is selected", () => {
  const offline = { effects: "procedural", music: "procedural" };
  assert.deepEqual(soundDefaults({}), offline);
  for (const soundSource of [undefined, "auto", "unknown", "procedural"])
    assert.deepEqual(soundDefaults({ soundSource, elevenKey: "fake" }), offline);
  for (const elevenKey of [undefined, "fake"])
    assert.deepEqual(soundDefaults({ soundSource: "free", elevenKey }), { effects: "free", music: "free" });
  assert.deepEqual(soundDefaults({ soundSource: "elevenlabs" }), offline);
  assert.deepEqual(soundDefaults({ soundSource: "elevenlabs", elevenKey: "fake" }), {
    effects: "elevenlabs",
    music: "elevenlabs",
  });
});

test("directed effects, offline music and undo use only app-owned audio in memory", async (t) => {
  const cue = { eventId: "catch", frame: 3, name: "metal click", seconds: 0.8, syncOffset: 0.2 };
  const audio = { frames: 60, cues: [cue], silences: [] };
  const files = new Map<string, Buffer>();
  let paid = false;
  const noop = () => {};
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Offline");
  });
  t.mock.method(fs, "readFileSync", (file: string) => {
    if (file.endsWith("versions.json")) return JSON.stringify({ current: 1, list: [{ n: 1, audio }] });
    if (files.has(file)) return files.get(file);
    return JSON.stringify(paid ? { elevenKey: "fake" } : {});
  });
  t.mock.method(fs, "writeFileSync", (file: string, content: string | Buffer) => {
    if (typeof content !== "string") files.set(file, content);
  });
  t.mock.method(fs, "renameSync", (from: string, to: string) => {
    files.set(to, files.get(from)!);
    files.delete(from);
  });
  t.mock.method(fs, "rmSync", (file: string) => {
    files.delete(file);
  });
  t.mock.method(fs, "mkdirSync", noop);
  t.mock.method(fs, "realpathSync", (file: string) => file);
  t.mock.method(fs, "mkdtempSync", () => "backup");
  t.mock.method(fs, "lstatSync", () => undefined);
  t.mock.method(fs, "existsSync", (file: string) => files.has(file) || file === dir("unit"));
  t.mock.method(fs, "readdirSync", () => []);
  saveProject({ id: "unit" } as Project);
  await makeSfx("unit", "free", noop, noop);
  const [clip] = sfxOf("unit");
  assert.equal(clip.source, "procedural");
  assert.equal(clip.eventId, cue.eventId);
  assert.equal(clip.syncOffset, 0.2);
  assert.equal(clip.off, 0.1);
  assert.equal(clip.t, 0);
  assert.equal(clip.full, 0.8);
  // a copy of the repo has no sound files: a missing code-made effect comes back unchanged
  const [file, bytes] = [...files].find(([name]) => name.endsWith(clip.file))!;
  files.delete(file);
  assert.equal(sfxOf("unit")[0].full, 0.8);
  assert.ok(files.get(file)!.equals(bytes));
  setSfx("unit", { id: clip.id, remove: true });
  assert.equal(setSfx("unit", { restore: [clip] })[0].source, "procedural");
  paid = true;
  await makeSfx("unit", "procedural", noop, noop);
  generateBed("unit", "warm", noop);
  assert.equal(getProject("unit")?.music?.file, "music.wav");
  assert.equal(network.mock.callCount(), 0);
  await makeSfx("unit", "free", noop, noop);
  assert.equal(network.mock.callCount(), 1);
  assert.equal(getProject("unit")?.sfx?.length, 1);
  assert.equal(getProject("unit")?.sfx?.[0].source, "procedural");
  audio.cues.push(cue);
  await assert.rejects(makeSfx("unit", "procedural", noop, noop), /Invalid scene/);
  audio.cues = Array(17).fill(cue);
  await assert.rejects(makeSfx("unit", "procedural", noop, noop), /Invalid scene/);
});
