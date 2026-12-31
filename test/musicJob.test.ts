import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { after, test } from "node:test";
import { ffmpegPath } from "../src/lib/core/ffmpeg";
import type { MusicPlan } from "../src/lib/sound/musicBrief";

// Run the real music action in a throwaway studio. No CLI accounts, project
// files or network services are needed.
const original = process.cwd(),
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio-score-")));
const bin = path.join(tmp, ".local", "bin");
fs.mkdirSync(bin, { recursive: true });
fs.symlinkSync(path.join(original, "node_modules"), path.join(tmp, "node_modules"), "junction");
process.chdir(tmp);
Object.assign(process.env, {
  HOME: tmp,
  USERPROFILE: tmp,
  PATH: bin,
  APP_DB: path.join(tmp, "test.db"),
  APP_SETTINGS: path.join(tmp, "test-config.json"),
});
after(() => {
  process.chdir(original);
  fs.rmSync(tmp, { recursive: true, force: true });
});
const { buildMusicPrompt, planMusic, validatePlan } = await import("../src/lib/sound/musicBrief");
const { voiceOnsets } = await import("../src/lib/sound/scorefit");
const { densitySummary } = await import("../src/lib/sound/musicDensity");
const { dir, saveProject, writeJSON, getProject, getJob } = await import("../src/lib/core/server");
writeJSON(path.join(tmp, "story/methods.json"), { methods: [] });
const { audioMix, generateMusic, uploadMusic } = await import("../src/lib/sound/music");
const { renderAudio } = await import("../src/lib/scene/render");
const { measure } = await import("../src/lib/sound/mix");

const words = "The bell sounded twice. The ship came through thick fog. It finally docked safely."
  .split(" ")
  .map((word, i) => ({ word, start: 0.135 + i * 0.5, end: 0.48 + i * 0.5 }));
const plan: MusicPlan = {
  brief: {
    subject: "a harbour bell",
    mood: "mysterious then triumphant",
    motif: "one bell strike per beat",
    bpm: 120,
    palette: ["ship bell", "pizzicato bass", "muted trumpet"],
  },
  fit: {
    accents: [
      { i: 2, word: "sounded" },
      { i: 12, word: "docked", w: 1.5 },
    ],
    hush: [4, 8],
    chorus: [10, 14],
  },
  arc: [
    {
      from_word: 0,
      to_word: 3,
      situation: "A bell rings twice",
      emotion: "alarm",
      energy: 6,
      change: "hit",
      music: "Double the bell with low bass.",
    },
    {
      from_word: 4,
      to_word: 7,
      situation: "The ship inches forward",
      emotion: "stillness",
      energy: 2,
      change: "drop",
      music: "Damp the bell to a quiet tick.",
    },
    {
      from_word: 8,
      to_word: 9,
      situation: "Fog hides the harbour",
      emotion: "dread",
      energy: 5,
      change: "rise",
      music: "Resume the bass in eighth notes.",
    },
    {
      from_word: 10,
      to_word: 13,
      situation: "The ship reaches safety",
      emotion: "relief",
      energy: 9,
      change: "rise",
      music: "Trumpet takes the bell figure up an octave.",
    },
  ],
};

test("one song follows the word clock and rejects slipped indices and invalid briefs", () => {
  const prompt = buildMusicPrompt(plan, words, 8);
  for (const phrase of [
    "One coherent",
    "one bell strike per beat",
    "120 BPM",
    "No intro, no fade-in",
    "Exclude all other instruments",
    "re-orchestrated",
    "[0:01.135] Accent",
    "[0:06.135] Strong accent",
    "18 seconds",
    "silence",
    "vocals",
  ])
    assert.ok(prompt.includes(phrase), phrase);
  assert.doesNotMatch(prompt, /docked|sounded|Full ensemble|Bare motif/);
  const times = ["0:00", "0:02.135", "0:04.135", "0:05.135", "0:08"];
  const lines = prompt.split("\n").filter((l) => l.startsWith("["));
  assert.equal(lines.length, plan.arc.length);
  for (const [i, s] of plan.arc.entries()) {
    assert.ok(lines[i].startsWith(`[${times[i]} - ${times[i + 1]}] ${s.emotion}, energy ${s.energy}/10, ${s.change}`));
    assert.ok(lines[i].includes(s.music));
  }
  for (const palette of [["bell"], ["a", "b", "c", "d", "e"], ["bell", "Bell"], ["marimba", "pads"]])
    assert.throws(() => buildMusicPrompt({ ...plan, brief: { ...plan.brief, palette } }, words, 8), /instruments/);
  assert.throws(() => buildMusicPrompt({ ...plan, brief: { ...plan.brief, bpm: 90 } }, words, 8), /tempo/);
  assert.throws(() => buildMusicPrompt({ ...plan, fit: { accents: [{ i: 9, word: "ship" }] } }, words, 8), /mismatch/);
  assert.throws(() => buildMusicPrompt({ ...plan, fit: { ...plan.fit, chorus: [6, 11] } }, words, 8), /overlap/);
  assert.throws(() => buildMusicPrompt({ ...plan, fit: { ...plan.fit, hush: [8, 3] } }, words, 8), /hush/);
});

test("arc spans cover every word once, with fitting accents, energy and extrema", () => {
  assert.deepEqual(validatePlan(plan, words), plan);
  assert.deepEqual(validatePlan({ ...plan, fit: { accents: plan.fit.accents } }, words).fit, plan.fit);
  const edit = (i: number, change: Partial<MusicPlan["arc"][number]>) =>
    validatePlan({ ...plan, arc: plan.arc.map((s, k) => (k === i ? { ...s, ...change } : s)) }, words);
  for (const to_word of [-1, 14, 3.5]) assert.throws(() => edit(0, { to_word }), /contiguous/);
  for (const from_word of [3, 5]) assert.throws(() => edit(1, { from_word }), /contiguous/);
  assert.throws(() => edit(3, { to_word: 12 }), /End the arc/);
  assert.throws(() => validatePlan({ ...plan, arc: plan.arc.slice(1) }, words), /4–9/);
  for (const energy of [0, 11, 1.5]) assert.throws(() => edit(1, { energy }), /energy/);
  assert.throws(() => edit(2, { change: "fall" }), /change/);
  assert.throws(() => edit(3, { energy: 5, change: "hold" }), /final line/);
  assert.throws(() => edit(0, { energy: 10 }), /chorus/);
  assert.throws(() => validatePlan({ ...plan, fit: { ...plan.fit, hush: [5, 7] } }, words), /hush/);
  assert.throws(() => validatePlan({ ...plan, fit: { accents: [{ i: 5, word: "ship" }] } }, words), /hush/);
});

test("long helper text stays single-line and every section survives prompt shortening", () => {
  const long = "orchestration\n".repeat(50);
  const arc: MusicPlan["arc"] = Array.from({ length: 9 }, (_, i) => ({
    from_word: i === 8 ? 10 : i,
    to_word: i === 8 ? words.length - 1 : i === 7 ? 9 : i,
    situation: long,
    emotion: "turn" + i,
    energy: i + 1,
    change: "rise",
    music: "Play " + long,
  }));
  const p = validatePlan(
    { brief: { ...plan.brief, subject: long, mood: long, motif: long }, arc, fit: { accents: plan.fit.accents } },
    words,
  );
  assert.equal(p.arc[0].situation.split(" ").length, 12);
  assert.equal(p.arc[0].music.split(" ").length, 25);
  assert.doesNotMatch(p.brief.mood + p.arc[0].music + p.arc[0].situation, /[\r\n]/);
  const prompt = buildMusicPrompt(p, words, 8);
  assert.ok(prompt.length < 4100);
  assert.ok(!prompt.includes(p.arc[0].music));
  for (const s of arc) assert.ok(prompt.includes(`${s.emotion}, energy ${s.energy}/10`));
  assert.match(prompt, /Play (orchestration ?)+ \[0:06.135\] Strong accent/);
  const retry = buildMusicPrompt(p, words, 8, 5, "sparser");
  assert.ok(retry.length < 4100);
  assert.equal(retry.split("\n").filter((l) => l.startsWith("[") && l.includes("notes per bar")).length, 9);
  assert.match(retry, /\[0:06.135\] Strong accent/);
});

test("the climb and final line get distinct lifts, with one repair if the helper merges them", async () => {
  const id = "climb",
    d = dir(id);
  const narration =
    "He slips. He hits the ground. The room goes quiet. And he climbs again. This time he doesn't look down.";
  const timed = narration.split(" ").map((word, i) => ({ word, start: i * 0.5, end: i * 0.5 + 0.4 }));
  saveProject({ id, title: "Climb", created: "now", style: "custom", topic: "Climbing", seconds: 10 });
  writeJSON(path.join(d, "words.json"), timed);
  const climb: MusicPlan = {
    brief: {
      subject: "a climber",
      mood: "dark then determined",
      motif: "a two-note step",
      palette: ["cello", "piano"],
      bpm: 120,
    },
    fit: {
      accents: [
        { i: 5, word: "ground." },
        { i: 12, word: "climbs" },
      ],
    },
    arc: [
      {
        from_word: 0,
        to_word: 1,
        situation: "He slips",
        emotion: "fear",
        energy: 7,
        change: "hit",
        music: "Strike the low piano keys.",
      },
      {
        from_word: 2,
        to_word: 5,
        situation: "He falls",
        emotion: "defeat",
        energy: 4,
        change: "drop",
        music: "Cello steps down an octave.",
      },
      {
        from_word: 6,
        to_word: 9,
        situation: "The room falls quiet",
        emotion: "stillness",
        energy: 1,
        change: "fall",
        music: "Barely pluck the cello.",
      },
      {
        from_word: 10,
        to_word: 13,
        situation: "He tries again",
        emotion: "resolve",
        energy: 8,
        change: "rise",
        music: "Add climbing piano eighths.",
      },
      {
        from_word: 14,
        to_word: 19,
        situation: "He looks ahead",
        emotion: "triumph",
        energy: 10,
        change: "rise",
        music: "Double the piano on bowed cello.",
      },
    ],
  };
  fs.writeFileSync(
    path.join(bin, "claude"),
    `#!${process.execPath}
const prompt = require("node:fs").readFileSync(0, "utf8");
if (!prompt.includes(${JSON.stringify(narration)}) || !prompt.includes("[5.000–6.900 s, words 10–13] And he climbs again.")) process.exit(1);
const plan = ${JSON.stringify(climb)};
if (!prompt.includes("final sentence its own energy change starting at word 14") || prompt.includes("always merge")) {
  plan.arc.pop();
  plan.arc.at(-1).to_word = 19;
}
console.log(JSON.stringify({type:"result", result:"ok", structured_output:plan}));
`,
    { mode: 0o700 },
  );
  const logs: string[] = [];
  const score = await planMusic(id, "", (l) => logs.push(l));
  assert.equal(logs.length, 1);
  assert.match(score.prompt, /\[0:05 - 0:07\] resolve, energy 8\/10, rise, Add climbing piano eighths/);
  assert.match(score.prompt, /\[0:07 - .*\] triumph, energy 10\/10, rise \(chorus\), Double the piano/);
  assert.deepEqual(score.fit.hush, [6, 10]);
  assert.deepEqual(score.fit.chorus, [14, 20]);
  await assert.rejects(
    planMusic(id, "always merge", (l) => logs.push(l)),
    /final sentence/,
  );
  assert.equal(logs.length, 2);
});

const makeClicks = (rate: number, seconds: number, file: string) =>
  execFileSync(ffmpegPath(), [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    `aevalsrc=0.6*sin(2*PI*880*t)*exp(-60*mod(t\\,${1 / rate})):s=44100:d=${seconds}`,
    "-ac",
    "2",
    file,
  ]);

test("music job keeps an on-target take despite a voice pace WARN, mixes 12 dB under voice and restores on failure", async (t) => {
  const { POST, GET } = await import("../src/app/api/projects/[id]/[action]/route");
  const id = "bell",
    d = dir(id),
    audio = path.join(d, "audio");
  const ctx = (action: string) => ({ params: Promise.resolve({ id, action }) });
  const request = (body?: object) =>
    new Request("http://localhost/", {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
    });
  const start = async (source = "elevenlabs") => {
    const result = await POST(request({ source, confirmed: true, prompt: "warm brass" }), ctx("music"));
    assert.equal(result.status, 200);
    for (let i = 0; i < 500 && getJob(id)?.status === "running"; i++) await delay(20);
    return getJob(id)!;
  };
  writeJSON(process.env.APP_SETTINGS!, { elevenKey: "stub" });
  saveProject({
    id,
    title: "Bell",
    created: "now",
    style: "custom",
    styleNotes: "Paper shadows",
    topic: "Fog",
    seconds: 30,
  });
  fs.mkdirSync(audio);
  fs.writeFileSync(path.join(d, "narration.txt"), words.map((w) => w.word).join(" "));
  writeJSON(path.join(d, "words.json"), words);
  writeJSON(path.join(d, "versions.json"), {
    current: 1,
    list: [{ n: 1, audio: { frames: 240, cues: [], silences: [{ from: 30, to: 45, recovery: 10 }] } }],
  });
  fs.writeFileSync(
    path.join(bin, "claude"),
    `#!${process.execPath}
const fs = require("node:fs");
const prompt = fs.readFileSync(0, "utf8");
if (!prompt.includes("Paper shadows") || !prompt.includes("warm brass") || !prompt.includes("12 6.135 docked")) process.exit(1);
if (!prompt.includes("Target music") || !prompt.includes("notes per bar") || !prompt.includes("voice/music ratio 1.4")) process.exit(1);
if (!prompt.includes("[0.135–1.980 s, words 0–3] The bell sounded twice.") || !prompt.includes("[5.135–6.980 s, words 10–13] It finally docked safely.")) process.exit(1);
const plan = ${JSON.stringify(plan)};
if (!prompt.includes("Revise your previous plan")) plan.fit.accents[0].i++;
console.log(JSON.stringify({type:"result", result:"ok", structured_output:plan}));
`,
    { mode: 0o700 },
  );
  makeClicks(2.9, 7, path.join(audio, "voice.wav"));
  const pace = await voiceOnsets(path.join(audio, "voice.wav"));
  makeClicks(2, 18, "take.mp3");
  const take = fs.readFileSync("take.mp3");
  let fail = false;
  const network = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.match(url, /\/v1\/music\?/);
    const body = JSON.parse(String(init.body));
    assert.equal(body.music_length_ms, 18000);
    assert.equal(body.prompt, buildMusicPrompt(plan, words, 8, pace));
    assert.equal(body.force_instrumental, true);
    return new Response(fail ? "broken" : new Uint8Array(take));
  });
  const job = await start();
  assert.equal(job.status, "done", job.error);
  assert.ok(job.log.some((s) => s.includes("Accent word mismatch")));
  assert.equal(network.mock.callCount(), 1);
  assert.equal(job.log.filter((s) => s.startsWith("ok accent")).length, 2);
  assert.match(job.log.join("\n"), /Density .*voice .*onsets\/s .*music .*onsets\/s .*ratio .*BPM\nWARN/);
  const file = (name: string) => fs.readFileSync(path.join(audio, name));
  const report = JSON.parse(file("music.fit.json").toString());
  assert.deepEqual(file(report.take), take);
  assert.equal(report.density.voice, pace);
  assert.equal(report.density.target.music, pace / 1.4);
  assert.equal(report.density.target.minMusic, pace / 1.65);
  assert.equal(report.density.target.maxMusic, pace / 1.2);
  assert.equal(report.density.onTarget, true);
  assert.ok(job.log.some((s) => s.startsWith("WARN Voice outside")));
  assert.ok(job.log.some((s) => s.includes(densitySummary(report.density.ratio))));
  assert.equal(densitySummary(1.41), "ratio 1.41 · target 1.2-1.65 ✓");
  assert.deepEqual(JSON.parse(file("scorefit.json").toString()), plan.fit);
  assert.deepEqual(JSON.parse(file("music.brief.json").toString()).arc, plan.arc);
  assert.equal(report.arc.length, 4);
  for (const [i, s] of plan.arc.entries()) {
    const section = report.arc[i];
    assert.deepEqual({ ...section, ...s }, section);
    assert.ok(Number.isFinite(section.lufs) && section.lufs - report.normalization_lufs <= 3.001);
    assert.ok(section.direction_ok);
  }
  assert.match(job.log.join("\n"), /0:02-0:04 alarm -> stillness, energy 2, drop/);
  assert.ok(report.accents_ok);
  const state = await (await GET(request(), ctx("state"))).json();
  assert.equal(state.music.fit.ok, 2);
  assert.equal(state.music.fit.ratio, report.density.ratio);
  assert.equal(state.music.file, "music.wav");
  assert.equal(state.music.duck, false);
  assert.equal(state.music.silences, undefined);
  const inputs = await renderAudio(id, ffmpegPath());
  const mix = audioMix(inputs, 8);
  assert.doesNotMatch(mix.filter!, /afade|sidechaincompress|eval=frame/);
  assert.ok(!mix.inputs.includes("-stream_loop"));
  const stems = audioMix(inputs, 8, true);
  execFileSync(ffmpegPath(), [
    "-v",
    "error",
    ...stems.inputs,
    "-filter_complex",
    stems.filter!,
    "-map",
    "[aout]",
    "mix.wav",
    "-map",
    "[voice]",
    "narration.wav",
    "-map",
    "[music]",
    "score.wav",
  ]);
  const voice = await measure(ffmpegPath(), path.join(tmp, "narration.wav"));
  const music = await measure(ffmpegPath(), path.join(tmp, "score.wav"));
  assert.ok(Math.abs(voice - music - 12) < 0.5, `Measured ${voice} LUFS voice and ${music} LUFS score`);

  const previous = file("music.wav");
  fail = true;
  assert.equal((await start()).status, "error");
  assert.deepEqual(file("music.wav"), previous);
  assert.deepEqual(JSON.parse(file("music.fit.json").toString()), report);
  assert.equal(fs.readdirSync(audio).filter((f) => f.startsWith("music.take-")).length, 2);
  const calls = network.mock.callCount();
  uploadMusic(id, "data:audio/mpeg;base64," + take.toString("base64"), "Upload");
  assert.equal(getProject(id)!.music?.fit, undefined);
  assert.equal(getProject(id)!.music?.duck, true);
  assert.equal((await start("procedural")).status, "done");
  const bed = audioMix(await renderAudio(id, ffmpegPath()), 8);
  assert.match(bed.filter!, /afade=t=in/);
  assert.match(bed.filter!, /sidechaincompress/);
  assert.ok(bed.inputs.includes("-stream_loop"));
  assert.equal(network.mock.callCount(), calls);
});

test("density retries once and publishes the closer WAV, report and prompt together", async (t) => {
  writeJSON(process.env.APP_SETTINGS!, { elevenKey: "stub" });
  const takes = new Map<number, Buffer>();
  for (const rate of [2, 4, 6]) {
    const file = `clicks-${rate}.mp3`;
    makeClicks(rate, 18, file);
    takes.set(rate, fs.readFileSync(file));
  }
  for (const [id, pace, first, retry, winner, direction] of [
    ["dense", 2.9, 4, 2, 2, "sparser"],
    ["closer-but-outside", 2.9, 6, 4, 2, "sparser"],
    ["worse", 2.9, 4, 6, 1, "sparser"],
    ["sparse", 5.2, 2, 4, 2, "busier"],
    ["failed", 2.9, 4, 0, 1, "sparser"],
  ] as const)
    await t.test(id, async (sub) => {
      saveProject({ id, title: id, created: "now", style: "custom", topic: "Fog", seconds: 8 });
      const audio = path.join(dir(id), "audio");
      fs.mkdirSync(audio);
      makeClicks(pace, 7, path.join(audio, "voice.wav"));
      const voice = await voiceOnsets(path.join(audio, "voice.wav"));
      const prompts: string[] = [],
        logs: string[] = [];
      sub.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
        assert.match(url, /\/v1\/music\?/);
        prompts.push(JSON.parse(String(init.body)).prompt);
        const rate = prompts.length === 1 ? first : retry;
        return rate ? new Response(new Uint8Array(takes.get(rate)!)) : new Response("Unavailable", { status: 503 });
      });
      await generateMusic(
        id,
        { ...plan, words, seconds: 8, voice, prompt: buildMusicPrompt(plan, words, 8, voice) },
        "",
        (line) => logs.push(line),
        () => {},
      );
      assert.equal(prompts.length, 2);
      assert.match(
        logs.join("\n"),
        new RegExp(`Density off target .*regenerating ${direction} - one extra music generation`),
      );
      assert.ok(prompts[1].toLowerCase().includes(direction));
      const counts = prompts.map((prompt) =>
        Array.from(prompt.matchAll(/\[.*?\].*?about ([\d.]+) notes per bar/g), (m) => Number(m[1])),
      );
      for (const values of counts) {
        assert.equal(values.length, plan.arc.length);
        assert.ok(values[1] < values[2] && values[2] < values[0] && values[0] < values[3], values.join(", "));
        assert.ok(values[3] <= ((voice / 1.2) * 240) / plan.brief.bpm);
      }
      // A cue already at the band edge can stay there after rounding.
      const shifts = counts[1].map((v, i) => (v - counts[0][i]) * (direction === "sparser" ? -1 : 1));
      assert.ok(shifts.every((v) => v >= 0) && shifts.some((v) => v > 0), JSON.stringify(counts));
      const read = (name: string) => JSON.parse(fs.readFileSync(path.join(audio, name), "utf8"));
      const report = read("music.fit.json");
      assert.equal(read("music.brief.json").prompt, prompts[winner - 1]);
      const selected = winner === 1 ? first : retry;
      assert.deepEqual(fs.readFileSync(path.join(audio, report.take)), takes.get(selected));
      assert.ok(Math.abs((await voiceOnsets(path.join(audio, "music.wav"))) - selected) < 0.25);
      assert.equal(getProject(id)!.music!.fit!.ratio, report.density.ratio);
      assert.equal(report.density.onTarget, id === "dense" || id === "sparse");
      assert.ok(
        logs.some((line) => line.includes(`keeping take ${winner}`)),
        logs.join("\n"),
      );
      assert.equal(fs.readdirSync(audio).filter((name) => name.startsWith("music.take-")).length, retry ? 2 : 1);
      assert.ok(!fs.readdirSync(audio).some((name) => name.startsWith(".score-")));
    });
});
