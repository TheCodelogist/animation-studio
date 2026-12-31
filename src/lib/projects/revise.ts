// Change sentences of a finished video without a rebuild. A "line" is one sentence the scene was built for: its picture stays
// tied to it while its text may change, grow into more sentences or go away. Only new sentences are recorded; the scene's
// clock (edit/timewarp.json) stretches each picture over its new voice, and scene/words.js never changes.
import fs from "node:fs";
import path from "node:path";
import { dir, getProject, getSettings, readJSON, saveProject, writeJSON, type Project } from "../core/server";
import { sentencesOf } from "../script/sentences";
import {
  narrator as currentNarrator,
  PAUSE,
  NATURAL_PAUSE,
  RATE,
  recordTake,
  sentenceSpans,
  stretch,
  tightenPauses,
  warpMap,
  wav,
  type Take,
  type Warp,
  type Word,
} from "../sound/voice";
import { remapVoice } from "../sound/soundSync";
import { editScene } from "../scene/scene";
import { markChanged, withRollback, RECORD } from "./steps";
import { chatDefaults, chatRun } from "../agents/chat";
import { captionsFromWords } from "../../../kit/captions.js";
import { unwarp, warp } from "../../../kit/timewarp.js";

export type Change = { line: number; text?: string; visual?: boolean; picture?: string };
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const narrationFile = (id: string) => path.join(dir(id), "narration.txt");
const warpFile = (id: string) => path.join(dir(id), "edit", "timewarp.json");

/** for each new sentence, the old one it belongs to: the same text, else its neighbour's place */
export function owners(old: string[], next: string[]) {
  const same = Array.from({ length: old.length + 1 }, () => new Array<number>(next.length + 1).fill(0));
  for (let i = old.length - 1; i >= 0; i--)
    for (let j = next.length - 1; j >= 0; j--)
      same[i][j] = old[i] === next[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
  const out: number[] = [];
  let a = 0,
    i = 0,
    j = 0;
  const fill = (to: number, end: number) => {
    for (let k = 0; out.length < end; k++) out.push(to > a ? Math.min(a + k, to - 1) : Math.max(0, a - 1));
  };
  while (i < old.length && j < next.length) {
    if (old[i] === next[j]) {
      fill(i, j);
      out.push(i);
      a = ++i;
      j++;
    } else if (same[i + 1][j] >= same[i][j + 1]) i++;
    else j++;
  }
  fill(old.length, next.length);
  return out;
}

/** text the voice can read as whole sentences ([tags] would be performed, curly quotes hide a sentence's end) */
export function tidy(text: string) {
  const t = text.replace(/[[\]]/g, "").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  return !t || /[.!?]["')]*$/.test(t) ? t : t.replace(/[,;:\s]+$/, "") + ".";
}

/** the narration with these lines; `counts` = sentences each line has in the old text, so paragraph breaks stay */
export function rewrite(narration: string, counts: number[], texts: string[]) {
  const text = narration.trim(),
    sentences = sentencesOf(text);
  let i = 0;
  const breaks = sentences.map((s) => {
    for (let left = s.replace(/\s+/g, "").length; left && i < text.length; i++) if (/\S/.test(text[i])) left--;
    const a = i;
    while (i < text.length && /\s/.test(text[i])) i++;
    return text.slice(a, i) || " ";
  });
  let out = "",
    gap = "",
    at = 0;
  for (const [k, line] of texts.entries()) {
    at += counts[k];
    const after = counts[k] ? (breaks[at - 1] ?? " ") : " ";
    if (line) {
      out += (out ? gap || " " : "") + line;
      gap = after;
    } else if (after.length > gap.length) gap = after;
  }
  return out;
}

// the voice and the scene, sentence by sentence; null when they do not belong together
function timing(id: string) {
  const voice = readJSON<Word[]>(path.join(dir(id), "words.json"), []),
    tw = readJSON<Warp | null>(warpFile(id), null);
  if (!voice.length || !fs.existsSync(path.join(dir(id), "audio", "voice.wav"))) return null;
  const base = tw?.base ?? voice,
    spans = sentenceSpans(voice),
    scene = sentenceSpans(base),
    slots = tw?.slots ?? scene.map(() => 1);
  if (slots.length !== scene.length || sum(slots) !== spans.length) return null;
  const say = (w: Word[]) => (s: { a: number; b: number }) =>
    w
      .slice(s.a, s.b + 1)
      .map((x) => x.word)
      .join(" ");
  return { voice, tw, base, spans, scene, slots, said: spans.map(say(voice)), shown: scene.map(say(base)) };
}

/** the lines of a finished video. `was` is the sentence its picture was made for. */
export function linesOf(id: string) {
  const s = timing(id);
  if (!s || !fs.existsSync(narrationFile(id))) return null;
  const line = s.slots.flatMap((n, k) => new Array<number>(n).fill(k)),
    texts = s.scene.map(() => [] as string[]);
  const now = sentencesOf(fs.readFileSync(narrationFile(id), "utf8").trim());
  owners(s.said, now).forEach((i, j) => texts[line[i]].push(now[j]));
  return texts.map((t, k) => ({ text: t.join(" "), count: t.length, was: s.shown[k] }));
}

const at = (t: number) => Math.round(t * RATE) * 2;
const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
function level(pcm: Buffer, spans: { from: number; to: number }[]) {
  let power = 0,
    n = 0;
  for (const s of spans)
    for (let i = at(s.from); i + 1 < Math.min(at(s.to), pcm.length); i += 8) {
      power += pcm.readInt16LE(i) ** 2;
      n++;
    }
  return Math.sqrt(power / Math.max(1, n));
}
/** a 5 ms ramp at the outer edge, so a cut never clicks */
function ramp(pcm: Buffer, out: boolean) {
  const b = Buffer.from(pcm),
    n = Math.min(b.length / 2, RATE * 0.005);
  for (let i = 0; i < n; i++) {
    const k = (out ? b.length / 2 - 1 - i : i) * 2;
    b.writeInt16LE(Math.round((b.readInt16LE(k) * i) / n), k);
  }
  return b;
}

/** every new sentence as loud as the voice around it: within the range its sentences already have */
export function match(old: Source, fresh: Source) {
  const usual = old.spans.map((s) => level(old.pcm, [s])),
    low = Math.min(...usual),
    high = Math.max(...usual),
    all = level(old.pcm, old.spans) / level(fresh.pcm, fresh.spans);
  let i = 0;
  fresh.spans.forEach((s, k) => {
    const own = level(fresh.pcm, [s]),
      gain = Math.max(0.5, Math.min(3, Math.max(low, Math.min(high, own * all)) / own)),
      next = fresh.spans[k + 1];
    for (const end = next ? at((s.to + next.from) / 2) : fresh.pcm.length; i + 1 < end; i += 2)
      fresh.pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(fresh.pcm.readInt16LE(i) * gain))), i);
  });
}

type Source = { pcm: Buffer; words: Word[]; spans: ReturnType<typeof sentenceSpans> };
/** the new voice: kept sentences come from `old` (index), new ones from `fresh` in order; untouched stretches are copied as they are */
export function assemble(old: Source, fresh: Source | null, plan: (number | null)[]) {
  const parts: Buffer[] = [],
    words: Word[] = [];
  let size = 0,
    made = 0;
  const add = (b: Buffer) => {
    parts.push(b);
    size += b.length;
  };
  const still = (t: number) => add(Buffer.alloc(Math.max(0, at(t))));
  const cut = (s: Source, a: number, b: number) =>
    s.pcm.subarray(at(Math.max(0, a)), Math.max(at(Math.max(0, a)), at(b)));
  const list = plan.map((i) => (i === null ? { src: fresh!, i: made++, kept: false } : { src: old, i, kept: true }));
  const before = (p: (typeof list)[number]) => p.src.spans[p.i].from - (p.src.spans[p.i - 1]?.to ?? 0);
  const after = (p: (typeof list)[number]) =>
    (p.src.spans[p.i + 1]?.from ?? p.src.pcm.length / 2 / RATE) - p.src.spans[p.i].to;
  const usual = old.spans.length > 1 ? median(old.spans.slice(1).map((s, i) => s.from - old.spans[i].to)) : 0.3;
  for (const [j, p] of list.entries()) {
    const s = p.src.spans[p.i],
      prev = list[j - 1];
    if (!prev) {
      if (p.kept && !p.i) add(cut(old, 0, s.from));
      else {
        const lead = Math.min(0.03, before(p));
        still(0.05 - lead);
        add(ramp(cut(p.src, s.from - lead, s.from), false));
      }
    } else if (prev.kept && p.kept && p.i === prev.i + 1) add(cut(old, old.spans[prev.i].to, s.from));
    else {
      const gap = Math.max(0.06, prev.kept && old.spans[prev.i + 1] ? after(prev) : p.kept && p.i ? before(p) : usual);
      const tail = Math.min(0.12, after(prev) / 2, gap / 2),
        lead = Math.min(0.03, before(p) / 2, gap / 2),
        end = prev.src.spans[prev.i].to;
      add(ramp(cut(prev.src, end, end + tail), true));
      still(gap - tail - lead);
      add(ramp(cut(p.src, s.from - lead, s.from), false));
    }
    const t = size / 2 / RATE;
    for (const w of p.src.words.slice(s.a, s.b + 1))
      words.push({ word: w.word, start: +(t + w.start - s.from).toFixed(3), end: +(t + w.end - s.from).toFixed(3) });
    add(cut(p.src, s.from, s.to));
  }
  const last = list.at(-1)!,
    end = last.src.spans[last.i].to;
  if (last.kept && last.i === old.spans.length - 1) add(old.pcm.subarray(at(end)));
  else {
    const tail = Math.min(0.12, after(last));
    add(ramp(cut(last.src, end, end + tail), true));
    still(0.2);
  }
  return { pcm: Buffer.concat(parts), words };
}

/** records only the sentences that are new and maps the scene onto the changed voice; false = the voice already says this */
export async function reviseVoice(id: string, texts: string[], log: (s: string) => void) {
  const s = timing(id),
    d = dir(id),
    lines = linesOf(id);
  if (!s || !lines || lines.length !== texts.length)
    throw new Error("The voice does not match the scene. Make the whole voice again.");
  const want = texts.map((t) => (t ? sentencesOf(t) : [])),
    all = want.flat(),
    slots = want.map((x) => x.length);
  if (!all.length) throw new Error("Keep at least one sentence.");
  const text = rewrite(
    fs.readFileSync(narrationFile(id), "utf8"),
    lines.map((l) => l.count),
    texts,
  );
  if (sentencesOf(text).join("\n") !== all.join("\n")) throw new Error("End every sentence with . ! or ?");
  let first = 0;
  const plan = want.flatMap((list, k) => {
    let i = first;
    const end = (first += s.slots[k]);
    return list.map((t) => {
      for (let x = i; x < end; x++)
        if (s.said[x] === t) {
          i = x + 1;
          return x;
        }
      return null;
    });
  });
  if (plan.length === s.said.length && plan.every((i, j) => i === j)) {
    if (text !== fs.readFileSync(narrationFile(id), "utf8").trim()) fs.writeFileSync(narrationFile(id), text);
    fs.utimesSync(path.join(d, "audio", "voice.wav"), new Date(), new Date()); // the voice is current for this text
    return false;
  }
  const project = getProject(id)!,
    narrator = currentNarrator(),
    redo = plan.flatMap((i, j) => (i === null ? [j] : []));
  const old: Source = {
    pcm: fs.readFileSync(path.join(d, "audio", "voice.wav")).subarray(44),
    words: s.voice,
    spans: s.spans,
  };
  let fresh: Source | null = null;
  if (redo.length) {
    const take = await recordTake(text, narrator, log, id, redo);
    let { pcm, words } = tightenPauses(Buffer.concat(take.parts), take.words, project.wpm ? NATURAL_PAUSE : PAUSE);
    const letters = (list: string[], w: Word[]) =>
      list.join("").length / sum(sentenceSpans(w).map((x) => x.to - x.from));
    ({ pcm, words } = stretch(
      pcm,
      words,
      letters(s.said, s.voice) /
        letters(
          redo.map((j) => all[j]),
          words,
        ),
    )); // the pace of the rest
    fresh = { pcm: Buffer.from(pcm), words, spans: sentenceSpans(words) };
    if (fresh.spans.length !== redo.length)
      throw new Error("The new recording did not split into its sentences. Try again.");
    match(old, fresh);
  }
  const { pcm, words } = assemble(old, fresh, plan),
    map = warpMap(words, s.base, slots),
    was = s.tw?.map ?? null;
  const move = (t: number) => Math.max(0, unwarp(map, warp(was, t)));

  const tf = path.join(d, "audio", "takes.json"),
    takes = readJSON<Take[]>(tf, []),
    next: Take[] = [];
  const now = {
    model: getSettings().elevenModel || "eleven_multilingual_v2",
    at: new Date().toISOString(),
  };
  plan.forEach((i, j) => {
    const { model, at } =
        i === null ? now : (takes.find((t) => t.a <= i && t.b >= i) ?? { model: "earlier take", at: "" }),
      l = next.at(-1);
    if (l && l.model === model && l.at === at) l.b = j;
    else next.push({ a: j, b: j, model, at });
  });
  const camera = readJSON<{ shots?: { from: number; to: number }[] }>(path.join(d, "edit", "camera.json"), {});
  if (camera.shots?.length)
    writeJSON(path.join(d, "edit", "camera.json"), {
      ...camera,
      shots: camera.shots
        .map((x) => ({ ...x, from: Math.round(move(x.from / 30) * 30), to: Math.round(move(x.to / 30) * 30) }))
        .filter((x) => x.to > x.from),
    });
  if (project.sfx?.length) project.sfx = remapVoice(project.sfx, was, map);
  if (project.levels?.sentences)
    project.levels.sentences = Object.fromEntries(
      plan.flatMap((i, j) =>
        i !== null && project.levels!.sentences![i] != null ? [[j, project.levels!.sentences![i]]] : [],
      ),
    );
  saveProject(project);
  writeJSON(tf, next);
  writeJSON(path.join(d, "words.json"), words);
  fs.mkdirSync(path.join(d, "edit"), { recursive: true });
  writeJSON(warpFile(id), { base: s.base, map, slots });
  fs.writeFileSync(narrationFile(id), text);
  fs.writeFileSync(path.join(d, "audio", "voice.wav"), wav(pcm)); // last: a voice older than its text counts as out of date
  log(`voice: ${redo.length} of ${all.length} sentences recorded, ${(pcm.length / 2 / RATE).toFixed(1)} s`);
  return true;
}

/** captions of the changed lines, in scene frames: scene/words.js still has the words the pictures were built on */
export function captionEdits(id: string) {
  const s = timing(id);
  if (!s?.tw?.slots) return undefined;
  const { map } = s.tw,
    frame = (f: number) => Math.round(warp(map, f / 30) * 30),
    out: { from: number; to: number | null; chunks: { text: string; from: number; to: number }[] }[] = [];
  let first = 0;
  s.slots.forEach((n, k) => {
    const mine = s.spans.slice(first, (first += n));
    if (mine.length && s.said.slice(first - n, first).join(" ") === s.shown[k]) return;
    const from = k ? Math.round(s.scene[k].from * 30) : 0,
      to = s.scene[k + 1] ? Math.round(s.scene[k + 1].from * 30) : null;
    const words = mine.length ? s.voice.slice(mine[0].a, mine.at(-1)!.b + 1) : [];
    const make = (minFrames: number) =>
      captionsFromWords(words, {
        minFrames,
        chunks: undefined,
        frames: Math.round((s.spans[first]?.from ?? words.at(-1)!.end + 0.3) * 30),
      });
    let list: { text: string; from: number; to: number }[] = [];
    if (words.length)
      try {
        list = make(3);
      } catch {
        list = make(1);
      }
    out.push({
      from,
      to,
      chunks: list.map((c, i) => ({
        text: c.text,
        from: i ? frame(c.from) : from,
        to: list[i + 1] ? frame(list[i + 1].from) - 1 : to === null ? frame(c.to) : to - 1,
      })),
    });
  });
  return out.length ? out : undefined;
}

// ---- the files and settings as they were before a change, kept while it runs: an app closed in the middle puts them back.
const FILES = [
  "narration.txt",
  "words.json",
  "audio/voice.wav",
  "audio/takes.json",
  "edit/timewarp.json",
  "edit/camera.json",
];
const SETTINGS = ["sfx", "levels", "editNotes"] as const;
type Before = { settings: Partial<Project>; stale?: Project["stale"] };
const backupDir = (id: string) => path.join(dir(id), "edit-undo");
const copy = (from: string, to: string) => {
  fs.rmSync(to, { force: true });
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { preserveTimestamps: true });
};
function keepBefore(id: string) {
  const folder = backupDir(id),
    p = getProject(id)!;
  for (const f of FILES) copy(path.join(dir(id), f), path.join(folder, f));
  fs.cpSync(path.join(dir(id), "scene"), path.join(folder, "scene"), {
    recursive: true,
    preserveTimestamps: true,
    mode: fs.constants.COPYFILE_FICLONE,
  });
  const before: Before = { settings: Object.fromEntries(SETTINGS.map((k) => [k, p[k]])), stale: p.stale };
  writeJSON(path.join(folder, "before.json"), before); // last: without it the work had not begun
}
function dropBefore(id: string) {
  fs.rmSync(path.join(backupDir(id), "before.json"), { force: true }); // first: a half-deleted copy must not be put back
  fs.rmSync(backupDir(id), { recursive: true, force: true });
}
/** the app was closed in the middle of a change: everything as it was before it. Only call while no job runs. */
export function recoverLines(id: string) {
  const folder = backupDir(id),
    before = readJSON<Before | null>(path.join(folder, "before.json"), null);
  if (before) {
    const scene = path.join(dir(id), "scene");
    fs.rmSync(scene, { recursive: true, force: true });
    fs.cpSync(path.join(folder, "scene"), scene, { recursive: true, preserveTimestamps: true });
    for (const f of FILES) copy(path.join(folder, f), path.join(dir(id), f));
    const p = getProject(id)!;
    for (const k of SETTINGS)
      if (before.settings[k] === undefined) delete p[k];
      else Object.assign(p, { [k]: before.settings[k] });
    p.stale = before.stale;
    saveProject(p);
  }
  dropBefore(id);
}

/** the job: the new sentences' voice first (kept even if a picture fails), then the asked pictures in one agent turn */
export async function reviseLines(
  id: string,
  base: string,
  input: unknown,
  log: (s: string) => void,
  step: (s: string) => void,
) {
  recoverLines(id);
  const lines = linesOf(id);
  if (!lines) throw new Error("The voice does not match the scene. Make the whole voice again.");
  const changes = checkChanges(input, lines.length),
    texts = lines.map((l) => l.text);
  for (const c of changes) if (c.text !== undefined) texts[c.line] = tidy(c.text);
  const visual = changes.filter((c) => c.visual && texts[c.line]);
  keepBefore(id);
  try {
    step("Recording the changed sentences");
    await withRollback(id, [RECORD, "narration.txt", "words.json", "audio", "edit"], () => reviseVoice(id, texts, log));
    markChanged(id, "lines");
    if (!visual.length) return;
    const s = timing(id)!,
      text = fs.readFileSync(narrationFile(id), "utf8"),
      times = fs.statSync(narrationFile(id));
    const start = Math.max(0, unwarp(s.tw?.map ?? null, s.scene[visual[0].line].from));
    const request =
      "Change what is on screen during these sentences, and nothing else.\n" +
      visual
        .map((c) => {
          const o = s.scene[c.line],
            end = s.scene[c.line + 1]?.from ?? o.to;
          return `- Scene frames ${Math.round(o.from * 30)} to ${Math.round(end * 30) - 1} (WORDS[${o.a}] to WORDS[${o.b}], built for "${s.shown[c.line]}"). The narrator now says: "${texts[c.line]}". Show: ${c.picture?.replace(/\[music:[^\]]*\]/gi, "").trim() || "a picture that fits these words, in the same place and style"}`;
        })
        .join("\n") +
      "\nThe picture before the first frame and after the last frame of each range must stay exactly as it is, and the movement must join without a jump. " +
      "The narration is final and already recorded: do not edit narration.txt or edit/request.json, and keep the total length. The app draws the captions.";
    await withRollback(
      id,
      [RECORD, "scene", "versions.json", "versions", "brand", "edit", "narration.txt"],
      async () => {
        const defaults = chatDefaults(getSettings());
        await editScene(
          id,
          base,
          {
            text: request,
            images: [],
            t: start,
            label: "Picture of sentence " + visual.map((c) => c.line + 1).join(", "),
          },
          chatRun({ agent: defaults.defaultAgent, text: request }, defaults, 0),
          log,
          step,
          (_, said) => log(said),
        );
        fs.rmSync(path.join(dir(id), "edit", "request.json"), { force: true });
        if (fs.readFileSync(narrationFile(id), "utf8") !== text) {
          fs.writeFileSync(narrationFile(id), text);
          fs.utimesSync(narrationFile(id), times.atime, times.mtime);
        }
      },
    );
  } finally {
    dropBefore(id);
  }
}

export function checkChanges(input: unknown, count: number): Change[] {
  if (!Array.isArray(input) || input.length > count) throw new Error("Invalid changes.");
  const seen = new Set<number>();
  return input.map((c: Change) => {
    if (
      !c ||
      !Number.isInteger(c.line) ||
      c.line < 0 ||
      c.line >= count ||
      seen.has(c.line) ||
      (c.text !== undefined && (typeof c.text !== "string" || c.text.length > 5000)) ||
      (c.visual !== undefined && typeof c.visual !== "boolean") ||
      (c.picture !== undefined && (typeof c.picture !== "string" || c.picture.length > 1500))
    )
      throw new Error("Invalid changes.");
    seen.add(c.line);
    return { line: c.line, text: c.text, visual: c.visual, picture: c.picture };
  });
}
