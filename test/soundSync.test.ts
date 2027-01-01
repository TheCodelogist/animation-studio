import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getProject, saveProject, type Project } from "../src/lib/core/server";
import { execFileSync } from "node:child_process";
import { peakSpeed } from "../kit/direction.js";
import { validateReview } from "../src/lib/scene/directionChecks";
import { audioMix, silenceFilter } from "../src/lib/sound/music";
import { runMix } from "../src/lib/scene/render";
import { ffmpegPath } from "../src/lib/core/ffmpeg";
import { needsEffects, setSfx, sfxOf, type Sfx } from "../src/lib/sound/sfx";
import {
  mergeEffects,
  musicEnvelope,
  musicGaps,
  pendingCues,
  placement,
  remapVoice,
  restoreSync,
  syncEffects,
  type TimeMap,
} from "../src/lib/sound/soundSync";

process.env.APP_DB = ":memory:"; // read when the database is first used

const keys = [
  { frame: 0, value: [0, 0] },
  { frame: 15, value: [0, 1] },
  { frame: 30, value: [0, 10], ease: "fall" },
];
const info = {
  frames: 91,
  targets: [],
  effects: [],
  text: [],
  direction: {
    tracks: [{ id: "path", keys }],
    events: [
      { id: "go", subject: "ball", from: 0, to: 30, sound: { at: "start", name: "tap", syncOffset: 0.1 } },
      { id: "fly", subject: "ball", from: 0, to: 30, track: "path", sound: { at: "peak", name: "whoosh" } },
      {
        id: "land",
        subject: "ball",
        from: 30,
        to: 90,
        contact: 90,
        sound: { at: "contact", name: "thud", syncOffset: 0.25 },
      },
    ],
    silences: [{ from: 60, to: 90, recovery: 15 }],
  },
};
const audio = validateReview(info, 91).audio!;
const clip: Sfx = {
  id: "fx1",
  file: "01.wav",
  source: "free",
  name: "thud",
  eventId: "land",
  syncOffset: 0.25,
  t: 2.75,
  len: 1,
};
const stretch: TimeMap = [
  [0, 0],
  [8, 4],
];

test("peak speed measures actual eased motion, including vector and held tracks", () => {
  assert.equal(peakSpeed(keys, 0, 30), 30);
  assert.equal(
    peakSpeed(
      [
        { frame: 1, value: 0 },
        { frame: 31, value: -1, ease: "launch" },
      ],
      1,
      31,
    ),
    2,
  );
  assert.equal(
    peakSpeed(
      [
        { frame: 0, value: 0 },
        { frame: 5, value: 1, ease: "hold" },
      ],
      0,
      12,
    ),
    5,
  );
  assert.equal(peakSpeed(keys, 20, 20), 20);
  assert.throws(() => peakSpeed(keys, 0, 18001));
  assert.throws(() => peakSpeed([{ frame: 1, value: "#ffaa00" }], 0, 10));
});

test("start, peak and final-frame contact come from scene frames, with real-time file offsets", () => {
  assert.deepEqual(
    audio.cues.map((x) => x.frame),
    [0, 30, 90],
  );
  assert.deepEqual(placement(audio.cues[0], null), { t: 0, off: 0.1 });
  assert.equal(placement(audio.cues[1], null).t, 1);
  const end = placement(audio.cues[2], null);
  assert.equal(end.t + 0.25, (info.frames - 1) / 30);
  assert.equal(syncEffects([{ ...clip, eventId: "go", syncOffset: 0.1, full: 1 }], audio, null)[0].len, 0.9);
});

test("a warped review preserves scene frames and voice changes never stretch the sync offset twice", () => {
  const reviewed = validateReview({ ...info, map: stretch }, 182);
  assert.equal(reviewed.events[2].contact, 180);
  assert.deepEqual(reviewed.audio, audio);
  const next = syncEffects(remapVoice([clip], null, stretch), audio, stretch);
  assert.equal(next[0].t, 5.75);
  assert.deepEqual(syncEffects(next, audio, stretch), next);
  assert.equal(syncEffects(remapVoice(next, stretch, null), audio, null)[0].t, 2.75);
  const legacy = { ...clip, eventId: undefined, syncOffset: undefined };
  assert.equal(remapVoice([legacy], null, stretch)[0].t, 5.5);
  assert.deepEqual(syncEffects([legacy], undefined, stretch), [legacy]);
});

test("music mutes up to the payoff then recovers in preview and the music filter alone", () => {
  const gaps = musicGaps(audio, stretch);
  assert.deepEqual(gaps, [{ start: 4, end: 6, recovery: 1 }]);
  assert.deepEqual(
    [3, 4, 5, 6, 6.5, 7, 8].map((t) => musicEnvelope(gaps, t)),
    [1, 0, 0, 0, 0.5, 1, 1],
  );
  const music = { path: "music", gain: 1, duck: false };
  assert.doesNotMatch(audioMix({ music }, 9).filter!, /eval=frame/);
  const mix = audioMix({ music: { ...music, silences: gaps }, voice: { path: "voice", gain: 1 } }, 9);
  assert.match(mix.filter!, /if\(lt\(t,4\),1,clip\(\(t-6\)\/1,0,1\)\)':eval=frame\[mus\]/);
});

test("a one-frame music pause inside a large decoder block reaches the exported samples", () => {
  const pause = silenceFilter([{ start: 1 / 30, end: 2 / 30, recovery: 1 / 30 }]);
  const audio = execFileSync(ffmpegPath(), [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "aevalsrc=0.5:s=48000:n=4096:d=0.2",
    "-af",
    "anull" + pause,
    "-f",
    "s16le",
    "-",
  ]);
  const sample = (ms: number) => audio.readInt16LE(ms * 48 * 2);
  assert.ok(sample(25) > 0);
  assert.equal(sample(50), 0);
  assert.ok(sample(85) > 0 && sample(85) < sample(25));
  assert.equal(sample(110), sample(25));
});

test("render and source mixes can exceed the Windows command line", async () => {
  const spans = Array.from({ length: 700 }, (_, i) => ({ start: i * 4, end: i * 4 + 3, gain: 0.5 }));
  for (const stems of [false, true]) {
    const { filter } = audioMix({ voice: { path: "voice.wav", gain: 1, spans } }, 2800, stems);
    assert.ok(filter && filter.length > 32767);
    const inputs = ["-f", "lavfi", "-i", "anullsrc=d=0.01"];
    if (!stems) inputs.push(...inputs);
    const outputs = ["-map", "[aout]", ...(stems ? ["-map", "[voice]"] : []), "-t", "0.01", "-f", "null", "-"];
    const r = await runMix(ffmpegPath(), process.cwd(), inputs, filter, outputs);
    assert.equal(r.code, 0, r.out);
  }
});

test("a sound in a cut sentence does not trigger another recording", (t) => {
  const timing = { ...audio, cues: [audio.cues[1]] };
  t.mock.method(fs, "readFileSync", (path: string) => {
    if (path.endsWith("versions.json")) return JSON.stringify({ current: 1, list: [{ n: 1, audio: timing }] });
    if (path.endsWith("timewarp.json"))
      return JSON.stringify({
        map: [
          [0, 0],
          [0.5, 0.5],
          [0.501, 2],
        ],
      });
    throw Error("No other files");
  });
  assert.equal(needsEffects("cut"), false);
});

test("regeneration respects moved clips, deletions and existing ids in add mode", () => {
  const moved = { ...clip, manual: true, t: 1.1, off: 0.2, len: 0.4 };
  const list = remapVoice([moved], null, stretch);
  assert.deepEqual(syncEffects(list, audio, stretch), [moved]);
  assert.deepEqual(
    pendingCues(audio, list, ["go"]).map((x) => x.eventId),
    ["fly"],
  );
  assert.deepEqual(pendingCues(audio, [clip], ["go", "fly"], true), []);
  assert.deepEqual(syncEffects([clip], { ...audio, cues: [] }, null), []);
  const used = new Set<string>();
  assert.deepEqual(restoreSync(moved, used), { eventId: "land", syncOffset: 0.25, manual: true });
  assert.throws(() => restoreSync(moved, used), /duplicate/);
  assert.throws(() => restoreSync({ eventId: "bad/id" }, used));
  assert.throws(() => restoreSync({ syncOffset: Infinity }, used));
});

test("adding twice and replacing files cannot duplicate a cue or undo edits made during generation", () => {
  const fresh = { ...clip, file: "02.wav", id: "fx2" };
  const added = mergeEffects(audio, [], [], true, [fresh, fresh]);
  assert.deepEqual(added, [fresh]);
  assert.deepEqual(mergeEffects(audio, added, [], true, [clip]), added);
  assert.deepEqual(mergeEffects(audio, added, [], false, [clip]), [clip]);
  const moved = { ...clip, manual: true, t: 0 };
  assert.deepEqual(mergeEffects(audio, [moved], [], false, [fresh]), [moved]);
  assert.deepEqual(mergeEffects(audio, [], ["land"], false, [fresh]), []);
});

test("editor moves, trims, copies, delete, undo and redo survive scene retiming without touching disk", (t) => {
  const timing = { ...audio, cues: [{ ...audio.cues[2] }] };
  t.mock.method(fs, "readFileSync", (path: string) => {
    if (path.endsWith("versions.json")) return JSON.stringify({ current: 1, list: [{ n: 1, audio: timing }] });
    throw Error("No other files");
  });
  t.mock.method(fs, "mkdirSync", () => {});
  t.mock.method(fs, "existsSync", () => true);
  t.mock.method(fs, "readdirSync", () => ["01.wav"]);
  t.mock.method(fs, "copyFileSync", () => {});
  saveProject({ id: "unit", sfx: [clip], sfxDeleted: [] as string[] } as unknown as Project);
  const id = "unit",
    before = sfxOf(id);
  setSfx(id, { id: "fx1", t: 1.5 });
  const edited = setSfx(id, { id: "fx1", off: 0.1, len: 0.4 });
  timing.cues[0].frame = 60;
  assert.equal(sfxOf(id)[0].t, 1.5);
  assert.equal(sfxOf(id)[0].len, 0.4);
  const copy = setSfx(id, { id: "fx1", copy: true }).find((s) => s.id !== "fx1")!;
  assert.ok(copy.manual && !copy.eventId);
  setSfx(id, { id: copy.id, remove: true });
  setSfx(id, { id: "fx1", remove: true });
  assert.deepEqual(getProject(id)!.sfxDeleted, ["land"]);
  assert.equal(needsEffects(id), false);
  assert.deepEqual(setSfx(id, { restore: edited }), edited);
  assert.ok(!getProject(id)!.sfxDeleted);
  assert.equal(setSfx(id, { restore: before })[0].t, 1.75);
  setSfx(id, { restore: [] });
  assert.deepEqual(getProject(id)!.sfxDeleted, ["land"]);
});
