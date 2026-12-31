import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { ffmpegPath } from "../src/lib/core/ffmpeg";
import { fitScore, searchGrid, validateFit, type ArcSection, type FitSpec } from "../src/lib/sound/scorefit";
import {
  ANALYSIS_RATE,
  densityCheck,
  estimateTempo,
  onsetEnvelope,
  onsetsPerSecond,
} from "../src/lib/sound/musicAnalysis";

function clicks(seconds: number, hz: number, phase = 0.1, song = false) {
  const x = new Float32Array(seconds * ANALYSIS_RATE);
  let seed = 1;
  if (song)
    for (let i = 0; i < x.length; i++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      x[i] = 0.005 * (seed / 2 ** 31 - 1);
    }
  for (let b = 0; b < seconds * hz; b++) {
    const at = Math.round((phase + b / hz) * ANALYSIS_RATE);
    const amp = song ? 0.1 * (b / hz > 30 ? 2 : 1) * ([24, 56, 88].includes(b) ? 6 : 1) : 0.5;
    for (let i = 0; i < 1000 && at + i < x.length; i++) {
      const t = i / ANALYSIS_RATE;
      x[at + i] += amp * Math.sin(2 * Math.PI * 880 * t) * Math.exp(-t * 60);
    }
  }
  return x;
}

function encode(file: string, pcm: Float32Array) {
  execFileSync(
    ffmpegPath(),
    [
      "-v",
      "error",
      "-ar",
      String(ANALYSIS_RATE),
      "-ac",
      "1",
      "-f",
      "f32le",
      "-i",
      "pipe:0",
      "-ar",
      "44100",
      "-ac",
      "2",
      file,
    ],
    { input: Buffer.from(pcm.buffer) },
  );
}

test("grid minimizes stretch, handles a phase wrap and refuses an impossible fit", () => {
  const g = searchGrid([0.49, 2.01, 4.5], 120);
  assert.equal(g.bpm, 120);
  assert.ok(g.worst <= 0.011);
  assert.throws(() => searchGrid([1, 1.25], 120), /No grid/);
  const long = searchGrid(
    [0, 11, 103, 470].map((b) => (b * 60) / 121),
    120,
  );
  assert.ok(long.worst <= 1 / 30 + 1e-8);
  assert.ok(Math.abs(long.bpm - 121) < 0.05);
});

test("measure onsets, tempo between sample lags, and owner warning bands", () => {
  assert.ok(Math.abs(onsetsPerSecond(clicks(10, 5)) - 5) < 0.25);
  for (const bpm of [97, 117.5, 120, 123.4, 141]) {
    const estimated = estimateTempo(onsetEnvelope(clicks(25, bpm / 60)));
    assert.ok(Math.abs(estimated - bpm) < 0.2, `${estimated} for ${bpm}`);
  }
  assert.throws(() => estimateTempo(new Float64Array(200)), /pulse/);
  for (const [voice, music] of [
    [5.46, 4.42],
    [4.56, 2.8],
    [5.09, 4.17],
  ])
    assert.deepEqual(densityCheck(voice, music, 120).warnings, []);
  for (const [voice, music, bpm] of [
    [6.29, 4.42, 120],
    [5, 2, 120],
    [5, 4.6, 120],
    [5, 4, 125],
    [5, 0, 120],
  ])
    assert.ok(densityCheck(voice, music, bpm).warnings.length);
});

test("density uses inclusive ratio limits before rounding, independently of voice pace", () => {
  for (const ratio of [1.2, 1.65]) assert.equal(densityCheck(ratio * 2, 2, 120).onTarget, true);
  for (const ratio of [1.1999, 1.6501]) assert.equal(densityCheck(ratio * 2, 2, 120).onTarget, false);
  for (const voice of [0, null]) assert.equal(densityCheck(voice, 2, 120).onTarget, null);
});

test("fit a 120 BPM take to three turning words at 121 BPM, keeping every join on the pulse", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scorefit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const take = path.join(dir, "take.wav"),
    out = path.join(dir, "music.wav"),
    voice = path.join(dir, "voice.wav");
  encode(take, clicks(60, 2, 0, true));
  encode(voice, clicks(44, 5));
  const words = Array.from({ length: 110 }, (_, i) => ({ word: `w${i}`, start: 0.05 + 0.4 * i, end: 0.35 + 0.4 * i }));
  const accents = [10, 30, 70].map((b, k) => {
    const start = 0.1 + (b * 60) / 121,
      i = Math.round(start / 0.4);
    words[i] = { word: "hit!", start, end: start + 0.25 };
    return { i, word: "hit", w: k === 2 ? 1.5 : 1 };
  });
  const spec: FitSpec = { accents, hush: [16, 28], chorus: [60, 100] };
  assert.throws(() => validateFit(words, { ...spec, accents: [{ i: 21, word: "hit" }] }), /mismatch/);
  assert.throws(() => validateFit(words, { ...spec, hush: [2, 111] }), /hush/);
  const report = await fitScore({ take, out, words, spec, voice });
  assert.ok(Math.abs(report.take_bpm - 120) < 0.1);
  assert.ok(Math.abs(report.grid_bpm - 121) < 0.5);
  assert.ok(report.accents_ok && report.atempo > 1);
  assert.ok(report.accents.every((a) => a.take_accent > 1.5 * report.accent_median));
  assert.ok(report.continuity.across_joins_ms.length > 0 && report.continuity.max_abs_join_ms <= 30);
  assert.ok(report.segments.length <= 4, "avoid cutting back and forth for isolated hits");
  for (const [k, s] of report.segments.entries()) {
    if (!k) continue;
    const prev = report.segments[k - 1];
    assert.equal(prev.beats % 4, 0);
    assert.equal(Math.abs(s.take_beat - prev.take_beat) % 4, 0);
  }
  assert.ok(Math.abs(report.density.voice! - 5) < 0.25);
  assert.ok(Math.abs(report.density.music - 2) < 0.25);
  assert.ok(report.density.warnings.length);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "music.fit.json"), "utf8")), report);
  const wav = fs.readFileSync(out);
  // Check the actual post-atempo waveform, independently of the reported grid.
  for (const { i } of accents) {
    const center = Math.round(words[i].start * 44100);
    let peak = 0,
      at = 0;
    for (let j = center - 4410; j < center + 4410; j++) {
      const value = Math.abs(wav.readInt16LE(44 + 4 * j));
      if (value > peak) {
        peak = value;
        at = j;
      }
    }
    assert.ok(peak > 9000 && Math.abs(at - center) <= 44100 / 30, `Missed the strong click on word ${i}`);
  }
  const power = (a: number, b: number) => {
    const from = Math.round(words[a].start * 44100),
      to = Math.round(words[b].start * 44100);
    let sum = 0;
    for (let j = from; j < to; j++) sum += wav.readInt16LE(44 + 4 * j) ** 2;
    return sum / (to - from);
  };
  assert.ok(power(60, 100) > 2 * power(16, 28), "the chorus should be clearly louder than the hush");
  assert.equal(wav.readUInt32LE(24), 44100);
  assert.equal(wav.readUInt16LE(22), 2);
  assert.equal(wav.length, 44 + Math.ceil((words.at(-1)!.end + 1) * 44100) * 4);
});

function arcFixture(t: TestContext, pcm: Float32Array, sections: [string, number, number][], seconds: number) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arc-fit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const take = path.join(dir, "take.wav"),
    out = path.join(dir, "music.wav");
  encode(take, pcm);
  const words = sections.map(([word, start], i) => ({ word, start, end: (sections[i + 1]?.[1] ?? seconds) - 0.05 }));
  const arc: ArcSection[] = sections.map(([emotion, , energy], i) => ({
    from_word: i,
    to_word: i,
    situation: emotion,
    emotion,
    music: "Play the pulse.",
    energy,
    change: i === 0 ? "hit" : energy > sections[i - 1][2] ? "rise" : "fall",
  }));
  return { take, out, words, arc, seconds };
}

test("the arc alone steers bar jumps into loud passages for the two lifts", async (t) => {
  const loud = (s: number) => (s >= 6 && s < 10) || (s >= 18 && s < 22);
  const pcm = clicks(26, 2);
  for (let i = 0; i < pcm.length; i++) if (!loud(i / ANALYSIS_RATE)) pcm[i] *= 0.4;
  const fixture = arcFixture(
    t,
    pcm,
    [
      ["defeat", 0.1, 1],
      ["resolve", 4.1, 10],
      ["doubt", 8.1, 1],
      ["triumph", 12.1, 10],
    ],
    16,
  );
  // The loud passages are twelve seconds apart, the lifts only eight. An
  // accent can land on the first lift without a jump. Only the arc asks
  // for the second. Test the source edits independently of gain automation.
  const spec = { accents: [{ i: 1, word: "resolve" }] };
  const report = await fitScore({ ...fixture, spec });
  assert.ok(report.segments.length > 1);
  for (const [i, section] of report.arc.entries()) {
    const center = i * 4 + 2;
    const segment = report.segments.find((s) => s.film_s[0] <= center && center < s.film_s[1])!;
    assert.equal(loud(segment.take_s + center - segment.film_s[0]), section.energy === 10);
    assert.equal(section.gain_db, i % 2 ? 3 : -3);
    assert.ok(section.direction_ok);
    assert.ok(section.lufs! - report.normalization_lufs! <= 3.001);
  }
  assert.ok(report.arc[3].relative_db - report.arc[2].relative_db > 9);
});

test("report warns if the performance still moves against an energy change", async (t) => {
  const pcm = clicks(12, 2);
  // A single weak beat between strong ones, inside a bar. The gain ramp
  // can't compensate for this much difference within the same bar.
  for (let i = 0; i < pcm.length; i++) if (Math.floor((i / ANALYSIS_RATE) * 2) % 2) pcm[i] *= 0.3;
  const fixture = arcFixture(
    t,
    pcm,
    [
      ["fall", 0, 5],
      ["rise", 0.5, 6],
      ["wait", 1, 3],
      ["go", 4, 9],
    ],
    8,
  );
  const report = await fitScore({ ...fixture, spec: { accents: [{ i: 0, word: "fall" }] } });
  assert.equal(report.arc[1].direction_ok, false);
  assert.match(report.warnings.join("\n"), /Arc fall -> rise .*energy 5 -> 6, loudness/);
});

test("automation ramps gently across the word boundary and caps the mix of a short climax", async (t) => {
  const pcm = clicks(14, 2, 0.25);
  // A steady tone under the beat lets us sample the ramp between clicks.
  for (let i = 0; i < pcm.length; i++) pcm[i] += 0.1 * Math.sin((2 * Math.PI * 200 * i) / ANALYSIS_RATE);
  const fixture = arcFixture(
    t,
    pcm,
    [
      ["fear", 0, 3],
      ["doubt", 2.25, 2],
      ["stillness", 4, 1],
      ["resolve", 10, 10],
    ],
    12,
  );
  const report = await fitScore({ ...fixture, spec: { accents: [{ i: 1, word: "doubt" }] } });
  const wav = fs.readFileSync(fixture.out);
  const rms = (at: number) => {
    let power = 0;
    const frame = Math.round(at * 44100);
    for (let i = frame - 441; i < frame + 441; i++) power += wav.readInt16LE(44 + 4 * i) ** 2;
    return Math.sqrt(power / 882);
  };
  const quiet = rms(9.6),
    loud = rms(10.4);
  assert.ok(Math.abs(20 * Math.log10(loud / quiet) - 6) < 0.1);
  for (const at of [9.9, 10, 10.1]) {
    const fraction = (rms(at) - quiet) / (loud - quiet);
    assert.ok(Math.abs(fraction - (at - 9.75) / 0.5) < 0.04, `ramp at ${at} was ${fraction}`);
  }
  assert.ok(report.normalization_lufs! > report.lufs!);
  assert.ok(Math.abs(report.arc[3].lufs! - report.normalization_lufs! - 3) < 0.01);
});
