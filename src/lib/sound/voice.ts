// The narrator -> audio/voice.wav + words.json / words.js (the only timing source of the scene): ElevenLabs with the
// user's own key, or no voice and an estimated timing (syntheticVoice) when there is no key.
// Voice: the narrator chosen in Settings (ElevenLabs). The reading is directed by the agent from the script (directReading): Eleven v3 / v4 get audio tags, other models livelier settings.
import { stopSignal } from "../core/stop";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { dir, getProject, getSettings, readJSON, saveProject, writeJSON } from "../core/server";
import { agentCall } from "../agents/agents";
import { CUT, remapVoice } from "./soundSync";
import { ffmpegPath } from "../core/ffmpeg";
import { sentencesOf } from "../script/sentences";

export const RATE = 24000; // pcm_24000 is open to every plan; raw PCM lets chunks join without ffmpeg
const GAP = 0.45; // seconds of silence between chunks (= between sentences)
export type Word = { word: string; start: number; end: number };

export function wordsFromAlignment(chars: string[], st: number[], en: number[], offset: number): Word[] {
  const out: Word[] = [];
  let cur: Word | null = null,
    tag = false;
  chars.forEach((c, i) => {
    if (c === "[") tag = true; // an audio tag ([curious], [whispers]) is performed, not spoken: no word for it
    if (tag) {
      if (c === "]") tag = false;
      return;
    }
    if (/\s/.test(c)) {
      if (cur) out.push(cur);
      cur = null;
      return;
    }
    if (!cur) cur = { word: "", start: +(st[i] + offset).toFixed(3), end: 0 };
    cur.word += c;
    cur.end = +(en[i] + offset).toFixed(3);
  });
  if (cur) out.push(cur);
  return out;
}

export function chunks(text: string, max = 2500) {
  const sents = sentencesOf(text);
  const out: string[] = [];
  for (const s of sents.map((x) => x.trim()).filter(Boolean)) {
    if (out.length && (out[out.length - 1] + " " + s).length <= max) out[out.length - 1] += " " + s;
    else out.push(s);
  }
  return out;
}

export function wav(pcm: Buffer) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** the narrator of every video (Settings) */
export function narrator() {
  const s = getSettings();
  return { id: s.voiceId || "cjVigY5qzO86Huf0OWal", name: s.voiceName || "Eric" };
}

// ---- the reading: the agent directs it from the script's beats (role, what is on screen) so the narrator reads with feeling.
// Models that perform audio tags (v3, v4) get tags in the text; the others cannot, so they get a livelier voice setting.
export const TAG_MODELS = /^eleven_v(3|4)/;
const DIRECT = {
  type: "object",
  properties: { lines: { type: "array", items: { type: "string" } } },
  required: ["lines"],
};
export async function directReading(id: string, sents: string[], log: (s: string) => void): Promise<string[]> {
  const d = dir(id),
    md = fs.existsSync(path.join(d, "SCRIPT.md"))
      ? fs.readFileSync(path.join(d, "SCRIPT.md"), "utf8").slice(0, 8000)
      : "";
  try {
    const r = await agentCall<{ lines: string[] }>("animation", {
      what: "helper:voice",
      cwd: d,
      tools: "",
      schema: DIRECT,
      prompt:
        `You direct the narrator of a short animated video. Below are the narration sentences and the script with its beat sheet (each beat's role and what is on screen at that moment).\n` +
        `Return "lines": the same ${sents.length} sentences in the same order, each with ElevenLabs audio tags added in square brackets where they help, e.g. [curious], [intrigued], [tense], [worried], [sad], [warm], [amazed], [excited], [playful], [serious], [matter-of-fact], [softly], [emphatic], [slowly], [sighs], [gasps], [chuckles], [short pause].\n` +
        `Follow the story and the picture: the hook pulls the viewer in, a problem or failure sounds tense, the reveal lands with a little wonder, the payoff is warm or satisfying. Vary the feeling from line to line as the picture changes; a natural, engaging documentary narrator, not theatrical, never whispering (a whisper is hard to hear on a phone). At most 2 tags per sentence, usually at its start.\n` +
        `Never change, add or remove a word or a punctuation mark: removing the tags must give back each sentence exactly.\n\nSentences:\n${sents.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\n${md}`,
    });
    const lines = r.data?.lines ?? [],
      plain = (x: string) =>
        x
          .replace(/\[[^\]]*\]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
    const out = sents.map((x, i) =>
      lines[i] && plain(lines[i]) === plain(x) ? lines[i].replace(/\s+/g, " ").trim() : x,
    );
    out.forEach((x, i) => log(`reading ${i + 1}: ${x === sents[i] ? "(as written) " : ""}${x}`));
    return out;
  } catch (e) {
    log(`reading direction skipped: ${(e as Error).message}`);
    return sents;
  }
}

export async function recordTake(
  text: string,
  n: ReturnType<typeof narrator>,
  log: (s: string) => void,
  id?: string,
  only: number[] | null = null,
  opts: NonNullable<Parameters<typeof makeVoice>[2]> = {},
) {
  const all = sentencesOf(text);
  const parts: Buffer[] = [],
    words: Word[] = [];
  let t = 0;
  const silence = Buffer.alloc(Math.round(GAP * RATE) * 2);
  const s = getSettings();
  if (opts.external && id) {
    // a take made elsewhere (ElevenLabs MCP / the website) in audio/external.*: decoded to the app's PCM, its words timed by ElevenLabs forced alignment
    if (only) throw new Error("A ready-made take replaces the whole voice.");
    const ad = path.join(dir(id), "audio"),
      f = fs.existsSync(ad) ? fs.readdirSync(ad).find((x) => /^external\.(mp3|wav|m4a)$/.test(x)) : undefined;
    if (!f) throw new Error("No audio/external.mp3 to use.");
    if (!s.elevenKey) throw new Error("No ElevenLabs key: word timing of a ready-made take needs it.");
    const dec = spawnSync(
      ffmpegPath(),
      ["-v", "error", "-i", path.join(ad, f), "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"],
      { maxBuffer: 1 << 28 },
    );
    if (dec.status) throw new Error("Could not read the take: " + String(dec.stderr).slice(0, 200));
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(wav(dec.stdout))], { type: "audio/wav" }), "voice.wav");
    form.append("text", text);
    const r = await fetch("https://api.elevenlabs.io/v1/forced-alignment", {
      method: "POST",
      signal: stopSignal(),
      headers: { "xi-api-key": s.elevenKey },
      body: form,
    });
    if (!r.ok) throw new Error(`ElevenLabs alignment ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const a: { characters: { text: string; start: number; end: number }[] } = await r.json();
    words.push(
      ...wordsFromAlignment(
        a.characters.map((c) => c.text),
        a.characters.map((c) => c.start),
        a.characters.map((c) => c.end),
        0,
      ),
    );
    parts.push(dec.stdout);
    t = dec.stdout.length / 2 / RATE;
    log(`ready-made take ${f}: ${t.toFixed(1)} s, timed by forced alignment`);
  } else {
    if (!s.elevenKey) throw new Error("No ElevenLabs key: add it in the Settings tab.");
    const model = opts.model || s.elevenModel || "eleven_multilingual_v2",
      tags = TAG_MODELS.test(model);
    // tags: each sentence with its direction; else the plain text and a livelier setting (lower stability, some style)
    const read =
      id && tags && !(only?.length && only.every((k) => opts.tones?.[k]))
        ? await directReading(id, all, log)
        : [...all]; // every chosen sentence has its own tone: no direction call
    // a tone the user typed for a sentence wins over the direction (tags models only; others read it plainly)
    for (const [k, t] of Object.entries(opts.tones ?? {}))
      if (all[+k] != null) read[+k] = tags ? `[${t}] ${all[+k]}` : all[+k];
    const settings = tags
      ? { stability: 0.5, similarity_boost: 0.75 }
      : { stability: 0.4, similarity_boost: 0.75, style: 0.35, speed: 1.08 };
    if (!tags)
      log(
        `${model} cannot take reading directions: expressive voice settings instead (Eleven v3 / v4 read with direction)`,
      );
    for (const [i, c] of (only ? only.map((k) => read[k]) : chunks(read.join(" "))).entries()) {
      // a chosen sentence is its own part: its timing is exact
      const voice = n.id;
      log(`voice part ${i + 1}: ${c.length} characters`);
      const r = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps?output_format=pcm_${RATE}`,
        {
          method: "POST",
          signal: stopSignal(),
          headers: { "xi-api-key": s.elevenKey, "content-type": "application/json" },
          body: JSON.stringify({ text: c, model_id: model, voice_settings: settings }),
        },
      );
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 300)}`);
      const j = await r.json();
      const pcm = Buffer.from(j.audio_base64, "base64");
      const a = j.alignment;
      if (i) {
        parts.push(silence);
        t += GAP;
      }
      words.push(
        ...wordsFromAlignment(a.characters, a.character_start_times_seconds, a.character_end_times_seconds, t),
      );
      parts.push(pcm);
      t += pcm.length / 2 / RATE;
    }
  }
  return { parts, words };
}

export async function makeVoice(
  id: string,
  log: (s: string) => void,
  opts: {
    fit?: boolean;
    tight?: boolean;
    model?: string;
    only?: number[];
    external?: boolean;
    tones?: Record<number, string>;
  } = {},
) {
  // model: this run only (else Settings)
  const s = getSettings();
  const text = fs.readFileSync(path.join(dir(id), "narration.txt"), "utf8").trim();
  if (!text) throw new Error("narration.txt is empty: write the script first.");
  // only: these sentences (0-based) are read again and put in their old places; the rest of the voice stays as it is
  const all = sentencesOf(text);
  let only = opts.only?.length ? [...new Set(opts.only)].sort((a, b) => a - b) : null;
  if (only?.some((i) => !Number.isInteger(i) || i < 0 || i >= all.length))
    throw new Error(`The script has ${all.length} sentences: choose among them.`);
  // no recorded voice yet (or every sentence chosen): nothing to keep, so the whole voice is made and fitted to the scene's timing
  if (only && (!fs.existsSync(path.join(dir(id), "audio", "voice.wav")) || only.length === all.length)) {
    log(
      only.length === all.length
        ? "every sentence chosen: making the whole voice at its natural pace"
        : "no recorded voice yet: making the whole voice at its natural pace",
    );
    only = null;
    opts = { ...opts, tight: fs.existsSync(path.join(dir(id), "words.json")) };
  }
  const n = narrator();
  const { parts, words } = await recordTake(text, n, log, id, only, opts);
  let t: number;
  const d = dir(id),
    tf = path.join(d, "edit", "timewarp.json");
  // a time warp in place: words.json is the voice's own timing, tw.base (= scene/words.js) the timing the scene was built on
  const tw = readJSON<Warp | null>(tf, null),
    before = readJSON<Word[]>(path.join(d, "words.json"), []);
  const wpm = getProject(id)?.wpm;
  let { pcm, words: out } = tightenPauses(Buffer.concat(parts), words, wpm ? NATURAL_PAUSE : PAUSE); // no dead air between lines
  if (wpm && !only && !opts.fit) ({ pcm, words: out } = setPace(pcm, out, wpm)); // redone sentences are fitted to their old places instead
  words.splice(0, words.length, ...out);
  t = pcm.length / 2 / RATE;
  if (only) {
    const old = readJSON<Word[]>(path.join(d, "words.json"), []),
      vf = path.join(d, "audio", "voice.wav");
    const r = spliceInto(fs.readFileSync(vf).subarray(44), old, pcm, words, only, all.length, log);
    pcm = r.pcm;
    out = r.words;
    t = pcm.length / 2 / RATE;
  } else if (opts.fit && !tw?.slots) {
    // keep the scene: every new sentence goes where the old one was
    const old = tw?.base ?? before;
    const r = fitToOld(pcm, words, old, log);
    pcm = r.pcm;
    out = r.words;
    t = pcm.length / 2 / RATE;
  }
  // tight: the voice keeps its natural pace and the scene's time is mapped onto it (kit/timewarp.js), no rebuild.
  // Single sentences redone under a warp keep it (re-measured); a fitted or plain voice ends it.
  // natural pace keeps the scene's old timing and warps it - only while the words are the same: new words need a new words.js,
  // or the captions (made from words.js) would keep saying the old text
  const same = (a: Word[], b: Word[]) => a.length === b.length && a.every((w, i) => w.word === b[i].word);
  const tightBase = opts.tight || tw?.slots ? (tw?.base ?? before) : null; // with changed sentences (slots) words.js counts other words than the voice: the scene always keeps its own clock
  const base = tightBase && same(out, before) ? tightBase : only && tw && same(out, before) ? tw.base : null;
  if (tightBase?.length && !base)
    log("the words changed: the scene gets the new timing (captions follow the new text)");
  const slots = base && tw?.slots,
    map = base?.length ? warpMap(out, base, slots || undefined) : null;
  fs.mkdirSync(path.join(d, "audio"), { recursive: true }); // (the map is checked before anything is written)
  fs.writeFileSync(path.join(d, "audio", "voice.wav"), wav(pcm));
  const take = {
    model: opts.external ? "ready-made take" : opts.model || s.elevenModel || "eleven_multilingual_v2",
    at: new Date().toISOString(),
  };
  writeJSON(
    path.join(d, "audio", "takes.json"),
    only
      ? withRedone(readJSON<Take[]>(path.join(d, "audio", "takes.json"), []), only, sentenceSpans(out).length, take)
      : [{ a: 0, b: sentenceSpans(out).length - 1, ...take }],
  );
  writeJSON(path.join(d, "words.json"), out);
  if (map) {
    fs.mkdirSync(path.dirname(tf), { recursive: true });
    writeJSON(tf, { base, map, ...(slots && { slots }) });
  } else {
    fs.rmSync(tf, { force: true });
    fs.mkdirSync(path.join(d, "scene"), { recursive: true });
    fs.writeFileSync(path.join(d, "scene", "words.js"), `export const WORDS = ${JSON.stringify(out)};\n`);
  }
  // the sound effects sit on the picture: they move with it to the new voice time
  const p = getProject(id);
  if (p?.sfx?.length && (tw || map)) {
    p.sfx = remapVoice(p.sfx, tw?.map ?? null, map);
    saveProject(p);
  }
  log(
    `voice: ${t.toFixed(1)} s, ${out.length} words, ${(out.length / t).toFixed(2)} words/s${map ? " · natural pace: the scene follows the voice" : ""}`,
  );
}

// ---- pauses: a narrator's breath between lines is kept short (a Short loses viewers on dead air). Every silent stretch
// longer than PAUSE is cut down to PAUSE (half kept on each side), the start of the take to LEAD; the words move with the audio.
export const PAUSE = 0.16,
  NATURAL_PAUSE = 0.7;
const END = 0.8; // seconds the picture stays after the last word when the scene's own ending was removed
const LEAD = 0.05,
  WIN = RATE / 100,
  QUIET = 330; // 10 ms windows; quiet = peak under about -40 dB
export function tightenPauses(pcm: Buffer, words: Word[], pause = PAUSE) {
  const n = Math.floor(pcm.length / 2 / WIN),
    quiet: boolean[] = [];
  for (let w = 0; w < n; w++) {
    let pk = 0;
    for (let i = w * WIN; i < (w + 1) * WIN; i++) pk = Math.max(pk, Math.abs(pcm.readInt16LE(i * 2)));
    quiet.push(pk < QUIET);
  }
  const cuts: [number, number][] = []; // [from, to) in seconds, removed
  for (let w = 0; w < n;) {
    if (!quiet[w]) {
      w++;
      continue;
    }
    let e = w;
    while (e < n && quiet[e]) e++;
    const a = w / 100,
      b = e / 100,
      keep = w === 0 ? LEAD : pause;
    if (b - a > keep + 0.02) cuts.push(w === 0 ? [a, b - keep] : [a + keep / 2, b - keep / 2]);
    w = e;
  }
  if (!cuts.length) return { pcm, words };
  const shift = (t: number) => {
    let s = 0;
    for (const [a, b] of cuts) {
      if (t >= b) s += b - a;
      else if (t > a) s += t - a;
    }
    return +(t - s).toFixed(3);
  };
  const keepParts: Buffer[] = [];
  let at = 0;
  for (const [a, b] of cuts) {
    keepParts.push(pcm.subarray(Math.round(at * RATE) * 2, Math.round(a * RATE) * 2));
    at = b;
  }
  keepParts.push(pcm.subarray(Math.round(at * RATE) * 2));
  return {
    pcm: Buffer.concat(keepParts),
    words: words.map((w) => ({ word: w.word, start: shift(w.start), end: Math.max(shift(w.start), shift(w.end)) })),
  };
}

/** the whole take brought to `wpm` words a minute (pitch kept, at most MAX_STRETCH), so every part of a long video has one pace */
export function setPace(pcm: Buffer, words: Word[], wpm: number) {
  return stretch(pcm, words, wpm / (words.length / (pcm.length / 2 / RATE / 60)));
}
/** read `ratio` times as fast (pitch kept, at most MAX_STRETCH) */
export function stretch(pcm: Buffer, words: Word[], ratio: number) {
  const tempo = Math.min(1 + MAX_STRETCH, Math.max(1 - MAX_STRETCH, ratio));
  const r = spawnSync(
    ffmpegPath(),
    [
      "-v",
      "error",
      "-f",
      "s16le",
      "-ar",
      String(RATE),
      "-ac",
      "1",
      "-i",
      "pipe:0",
      "-filter:a",
      `atempo=${tempo.toFixed(4)}`,
      "-f",
      "s16le",
      "pipe:1",
    ],
    { input: pcm, maxBuffer: 1 << 28 },
  );
  if (r.status !== 0 || !r.stdout.length)
    throw new Error("Could not set the reading speed: " + String(r.stderr).slice(0, 200));
  return {
    pcm: r.stdout,
    words: words.map((w) => ({ word: w.word, start: +(w.start / tempo).toFixed(3), end: +(w.end / tempo).toFixed(3) })),
  };
}

/** the editor's Voice lane: the takes (a voice from before takes were recorded counts as one) and a waveform, 25 peaks a second (0..1) */
export function voiceLane(d: string, words: Word[]) {
  const vf = path.join(d, "audio", "voice.wav");
  if (!fs.existsSync(vf) || !words.length) return null;
  const pcm = fs.readFileSync(vf).subarray(44),
    step = RATE / 25,
    peaks: number[] = [];
  for (let i = 0; i + 1 < pcm.length / 2; i += step) {
    let m = 0;
    for (let j = i; j < Math.min(i + step, pcm.length / 2); j += 4)
      m = Math.max(m, Math.abs(pcm.readInt16LE(Math.floor(j) * 2)));
    peaks.push(+(m / 32768).toFixed(2));
  }
  const takes = readJSON<Take[]>(path.join(d, "audio", "takes.json"), []);
  return {
    rate: 25,
    peaks,
    takes: takes.length ? takes : [{ a: 0, b: sentenceSpans(words).length - 1, model: "", at: "" }],
  };
}

// ---- takes: which sentences each ElevenLabs / system read covers (audio/takes.json), for the editor's Voice lane.
export type Take = { a: number; b: number; model: string; at: string };
/** the takes after the sentences in `redo` were read again (each its own take): the old ones are split around them */
export function withRedone(takes: Take[], redo: number[], count: number, take: Omit<Take, "a" | "b">): Take[] {
  const old = takes.length ? takes : [{ a: 0, b: count - 1, model: "earlier take", at: "" }],
    out: Take[] = [];
  for (const t of old) {
    let a = t.a;
    for (let k = t.a; k <= t.b + 1; k++)
      if (k > t.b || redo.includes(k)) {
        if (k > a) out.push({ ...t, a, b: k - 1 });
        a = k + 1;
      }
  }
  for (const k of redo) out.push({ a: k, b: k, ...take });
  return out.sort((x, y) => x.a - y.a);
}

// slots: how many spoken sentences each scene sentence has now (src/lib/projects/revise.ts); without it, one each
export type Warp = { base: Word[]; map: [number, number][]; slots?: number[] };
/** voice time -> scene time at every sentence's start and end; both columns strictly rising.
 *  A scene sentence without voice is skipped: the scene's clock jumps over it within CUT seconds. */
export function warpMap(words: Word[], base: Word[], slots?: number[]): [number, number][] {
  const ns = sentenceSpans(words),
    os = sentenceSpans(base);
  const counts = slots ?? os.map(() => 1),
    m: [number, number][] = [[0, 0]];
  if (counts.length !== os.length || counts.reduce((a, b) => a + b, 0) !== ns.length)
    throw new Error(
      `The script now has ${ns.length} sentences, the scene was built for ${os.length}. Use "Rebuild the scene" instead.`,
    );
  const push = (v: number, s: number) => {
    const l = m[m.length - 1];
    if (v > l[0] && s > l[1]) m.push([v, s]);
  };
  let i = 0,
    skipped = false;
  counts.forEach((n, k) => {
    if (!n) {
      skipped = true;
      return;
    }
    // next to a removed sentence the picture keeps clear of the dissolve to or from it (they lie within about 0.4 s of a sentence's start)
    const from = ns[i].from,
      to = ns[i + n - 1].to,
      v = m[m.length - 1][0],
      room = (os[k].to - os[k].from) / 4;
    let first = os[k].from + (skipped ? Math.min(0.4, room) : 0);
    const gone = counts[k + 1] === 0,
      last = gone ? Math.min(os[k].to, os[k + 1].from - Math.min(0.3, room)) : os[k].to;
    if (skipped && !i) {
      m[0][1] = first;
      first += from;
    } else if (skipped) push(v + CUT, first - (from - v) + CUT); // v = the cut
    push(from, first);
    i += n;
    skipped = false;
    if (!gone) return push(to, last);
    // the picture runs on, a little slower, until the cut (or to the film's end: nothing after it is shown)
    const next = ns[i]?.from,
      cut = next === undefined ? to + END : next - Math.min(0.02, (next - to) / 2),
      share = (to - from) / (cut - from);
    push(to, first + (last - first) * Math.max(share, 0.85));
    push(cut, last);
    if (next === undefined) push(cut + CUT, os[os.length - 1].to + 60);
  });
  return m;
}

// ---- "fit the voice to the scene": the scene was built on the old word timing, so each new sentence is placed at the old
// sentence's start and stretched (ffmpeg atempo, kept within MAX_STRETCH so the voice still sounds natural) to the old
// sentence's length. The scene then needs no rebuild. Needs the same number of sentences.
const MAX_STRETCH = 0.2;
export function sentenceSpans(w: Word[]) {
  const out: { a: number; b: number; from: number; to: number }[] = [];
  let first = 0;
  w.forEach((x, i) => {
    if (/[.!?]["')]*$/.test(x.word) || i === w.length - 1) {
      out.push({ a: first, b: i, from: w[first].start, to: x.end });
      first = i + 1;
    }
  });
  return out;
}
export function fitToOld(pcm: Buffer, words: Word[], old: Word[], log: (s: string) => void) {
  const ns = sentenceSpans(words),
    os = sentenceSpans(old);
  if (!old.length || ns.length !== os.length)
    throw new Error(
      `Cannot fit the voice to the scene: the script now has ${ns.length} sentences, the scene was built for ${os.length}. Use "Rebuild the scene" instead.`,
    );
  const total = Math.max(old.at(-1)!.end + 0.6, 0),
    outBuf = Buffer.alloc(Math.ceil(total * RATE) * 2);
  const outWords: Word[] = [];
  ns.forEach((n, i) => outWords.push(...place(pcm, words, n, os[i], outBuf, i, log)));
  log(`fitted ${ns.length} sentences to the scene's timing`);
  return { pcm: outBuf, words: outWords };
}
type Span = ReturnType<typeof sentenceSpans>[number];
// one new sentence (span n of pcm/words) stretched into the old sentence's slot o of outBuf; returns its words, re-timed
function place(pcm: Buffer, words: Word[], n: Span, o: Span, outBuf: Buffer, i: number, log: (s: string) => void) {
  const ff = ffmpegPath(),
    outWords: Word[] = [],
    seg = pcm.subarray(Math.floor(n.from * RATE) * 2, Math.ceil(n.to * RATE) * 2);
  const want = o.to - o.from,
    have = n.to - n.from;
  const tempo = Math.min(1 + MAX_STRETCH, Math.max(1 - MAX_STRETCH, have / Math.max(0.05, want))); // >1 = faster
  let fitted = seg;
  if (Math.abs(tempo - 1) > 0.01) {
    const r = spawnSync(
      ff,
      [
        "-v",
        "error",
        "-f",
        "s16le",
        "-ar",
        String(RATE),
        "-ac",
        "1",
        "-i",
        "pipe:0",
        "-filter:a",
        `atempo=${tempo.toFixed(4)}`,
        "-f",
        "s16le",
        "pipe:1",
      ],
      { input: seg, maxBuffer: 1 << 28 },
    );
    if (r.status === 0 && r.stdout.length) fitted = r.stdout;
  }
  const at = Math.floor(o.from * RATE) * 2;
  fitted.copy(outBuf, at, 0, Math.max(0, Math.min(fitted.length, outBuf.length - at)));
  for (let k = n.a; k <= n.b; k++) {
    const w = words[k];
    outWords.push({
      word: w.word,
      start: +(o.from + (w.start - n.from) / tempo).toFixed(3),
      end: +(o.from + (w.end - n.from) / tempo).toFixed(3),
    });
  }
  if (Math.abs(have / want - tempo) > 0.02)
    log(
      `sentence ${i + 1}: needed ${(have / want).toFixed(2)}x, used ${tempo.toFixed(2)}x (it ${have > want ? "runs a little past" : "ends a little early in"} its old slot)`,
    );
  return outWords;
}

/** the chosen sentences (idx, 0-based; pcm/words hold them in that order) replace the same sentences of the old voice:
 *  each old one is silenced up to the next sentence and the new one is fitted into its slot. Every other word keeps its timing. */
export function spliceInto(
  oldPcm: Buffer,
  old: Word[],
  pcm: Buffer,
  words: Word[],
  idx: number[],
  count: number,
  log: (s: string) => void,
) {
  const os = sentenceSpans(old),
    ns = sentenceSpans(words);
  if (os.length !== count)
    throw new Error(
      `Cannot redo single sentences: the script now has ${count} sentences, the voice has ${os.length}. Make the whole voice again.`,
    );
  if (ns.length !== idx.length)
    throw new Error("The new take did not split into the chosen sentences. Try again or make the whole voice.");
  const outBuf = Buffer.alloc(Math.max(oldPcm.length, Math.ceil((old.at(-1)!.end + 0.6) * RATE) * 2));
  oldPcm.copy(outBuf);
  const fresh = new Map<number, Word[]>();
  idx.forEach((k, j) => {
    const o = os[k],
      a = Math.max(0, Math.floor((o.from - 0.02) * RATE) * 2),
      b = os[k + 1] ? Math.floor((os[k + 1].from - 0.02) * RATE) * 2 : outBuf.length;
    outBuf.fill(0, a, Math.max(a, b));
    fresh.set(k, place(pcm, words, ns[j], o, outBuf, k, log));
  });
  log(`made again: sentence ${idx.map((k) => k + 1).join(", ")}; the rest of the voice is unchanged`);
  return { pcm: outBuf, words: os.flatMap((o, k) => fresh.get(k) ?? old.slice(o.a, o.b + 1)) };
}

// ---- no voice: word timing estimated from the text (2.9 words per second, a pause after each sentence), no audio file.
// For drafts and style calibration runs; the video renders silent.
export function syntheticVoice(id: string, log: (s: string) => void) {
  const d = dir(id),
    text = fs.readFileSync(path.join(d, "narration.txt"), "utf8").trim();
  if (!text) throw new Error("narration.txt is empty: write the script first.");
  const words: Word[] = [];
  let t = 0.1;
  for (const w of text.split(/\s+/)) {
    const len = 0.12 + w.length * 0.045;
    words.push({ word: w, start: +t.toFixed(3), end: +(t + len).toFixed(3) });
    t += len + (/[.!?]["')]*$/.test(w) ? 0.4 : /[,;:]$/.test(w) ? 0.15 : 0.06);
  }
  writeJSON(path.join(d, "words.json"), words);
  fs.mkdirSync(path.join(d, "scene"), { recursive: true });
  fs.writeFileSync(path.join(d, "scene", "words.js"), `export const WORDS = ${JSON.stringify(words)};\n`);
  fs.rmSync(path.join(d, "audio", "voice.wav"), { force: true });
  fs.rmSync(path.join(d, "edit", "timewarp.json"), { force: true });
  fs.rmSync(path.join(d, "audio", "takes.json"), { force: true });
  log(`no voice: estimated timing, ${words.length} words, ${t.toFixed(1)} s`);
}
