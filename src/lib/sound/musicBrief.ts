import fs from "node:fs";
import path from "node:path";
import { unwarp } from "../../../kit/timewarp.js";
import { dir, getProject, readJSON } from "../core/server";
import { agentCall } from "../agents/agents";
import { findStyle } from "../styles/styles";
import { sceneTiming } from "../scene/sceneVersions";
import {
  ARC_CHANGES,
  searchGrid,
  timedArc,
  validateFit,
  validateWords,
  voiceOnsets,
  type ArcSection,
  type FitSpec,
} from "./scorefit";
import { musicTarget } from "./musicDensity";
import { sentenceSpans, type Word } from "./voice";

export type MusicBrief = {
  subject: string;
  mood: string;
  motif: string;
  bpm: number;
  palette: string[];
};
export type MusicPlan = { brief: MusicBrief; fit: FitSpec; arc: ArcSection[] };

const text = { type: "string" },
  index = { type: "integer" },
  range = { type: "array", items: index };
const PLAN = {
  type: "object",
  required: ["brief", "fit", "arc"],
  properties: {
    brief: {
      type: "object",
      required: ["subject", "mood", "motif", "bpm", "palette"],
      properties: {
        subject: text,
        mood: text,
        motif: text,
        bpm: { type: "number" },
        palette: { type: "array", items: text },
      },
    },
    arc: {
      type: "array",
      items: {
        type: "object",
        required: ["from_word", "to_word", "situation", "emotion", "energy", "change", "music"],
        properties: {
          from_word: index,
          to_word: index,
          situation: text,
          emotion: text,
          energy: index,
          change: { type: "string", enum: ARC_CHANGES },
          music: text,
        },
      },
    },
    fit: {
      type: "object",
      required: ["accents"],
      properties: {
        accents: {
          type: "array",
          items: {
            type: "object",
            required: ["i", "word"],
            properties: {
              i: index,
              word: text,
              w: { type: "number" },
            },
          },
        },
        hush: range,
        chorus: range,
      },
    },
  },
};

function phrase(value: string, chars = 200, words = Infinity) {
  if (typeof value !== "string" || !value.trim()) throw new Error("Incomplete music brief or arc text.");
  const line = value.trim().split(/\s+/).slice(0, words).join(" ");
  if (line.length <= chars) return line;
  const space = line.lastIndexOf(" ", chars);
  return space > 0 ? line.slice(0, space) : line.slice(0, chars);
}

export function validatePlan(plan: MusicPlan | null, words: Word[]): MusicPlan {
  const b = plan?.brief;
  if (!b) throw new Error("Incomplete music brief.");
  if (!Number.isFinite(b.bpm) || b.bpm < 117 || b.bpm > 124) throw new Error("Choose a steady tempo of 117–124 BPM.");
  const palette = Array.isArray(b.palette) ? b.palette.map((s) => phrase(s, 80)) : [];
  if (
    palette.length < 2 ||
    palette.length > 4 ||
    palette.some((s) => /[,;]|\b(pads?|vocals?|choir)\b/i.test(s)) ||
    new Set(palette.map((s) => s.toLowerCase())).size !== palette.length
  )
    throw new Error("Choose 2–4 distinct instruments, one per entry.");
  const brief = { subject: phrase(b.subject), mood: phrase(b.mood), motif: phrase(b.motif), bpm: b.bpm, palette };
  validateFit(words, plan.fit);
  const fit = { ...plan.fit };
  if (fit.accents.length > 4) throw new Error("Pick up to four turning words.");
  if (fit.accents.some((a, i) => i && a.i <= fit.accents[i - 1].i))
    throw new Error("List accents in ascending word order.");
  if (!Array.isArray(plan.arc) || plan.arc.length < 4 || plan.arc.length > 9)
    throw new Error("Choose 4–9 arc sections.");
  const arc = plan.arc.map((s, i) => {
    const first = i ? plan.arc[i - 1].to_word + 1 : 0;
    if (!s || s.from_word !== first || !Number.isInteger(s.to_word) || s.to_word < first || s.to_word >= words.length)
      throw new Error(
        `Arc must be contiguous. Section ${i + 1} must start at word ${first} and end within ${first}–${words.length - 1}.`,
      );
    if (!Number.isInteger(s.energy) || s.energy < 1 || s.energy > 10 || !ARC_CHANGES.includes(s.change))
      throw new Error(`Use energy 1–10 and a valid change in section ${i + 1}.`);
    if (i) {
      const delta = s.energy - plan.arc[i - 1].energy;
      if (
        (s.change === "rise" && delta <= 0) ||
        (["fall", "drop"].includes(s.change) && delta >= 0) ||
        (s.change === "hold" && delta !== 0) ||
        (!delta && i === plan.arc.length - 1)
      )
        throw new Error(`Match change to energy in section ${i + 1}. The final line needs an energy change.`);
    }
    return {
      ...s,
      situation: phrase(s.situation, 200, 12),
      emotion: phrase(s.emotion, 40),
      music: phrase(s.music, 500, 25),
    };
  });
  if (arc.at(-1)!.to_word !== words.length - 1) throw new Error(`End the arc at word ${words.length - 1}.`);
  const finalStart = sentenceSpans(words).at(-1)!.a;
  if (finalStart > 0 && !arc.some((s, i) => s.from_word === finalStart && s.energy !== arc[i - 1].energy))
    throw new Error(`Give the final sentence its own energy change starting at word ${finalStart}.`);
  const energies = arc.map((s) => s.energy);
  for (const name of ["hush", "chorus"] as const) {
    const energy = name === "hush" ? Math.min(...energies) : Math.max(...energies);
    const range = fit[name];
    const section = arc.find(
      (s) => s.energy === energy && (!range || (s.from_word === range[0] && s.to_word + 1 === range[1])),
    );
    if (!section) throw new Error(`Choose the whole section with energy ${energy} for ${name} (exclusive end).`);
    fit[name] = [section.from_word, section.to_word + 1];
  }
  const [quietStart, quietEnd] = fit.hush!;
  if (fit.accents.some((a) => a.i >= quietStart && a.i < quietEnd))
    throw new Error("Keep strong accents outside the hush.");
  return { brief, arc, fit };
}

const clock = (s: number) => {
  const ms = Math.round(s * 1000);
  return `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, "0")}`.replace(/\.000$/, "");
};

// https://elevenlabs.io/docs/api-reference/music/compose
const PROMPT_LIMIT = 4100;

type Correction = "sparser" | "busier";

// Keep story details and word indices local. Only musical instructions go to the composer.
function composePrompt(
  { brief: b, fit, arc }: MusicPlan,
  words: Word[],
  seconds: number,
  voice: number | null,
  correction?: Correction,
) {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds < words.at(-1)!.end || seconds > 300)
    throw new Error("The film must fit in a single music take of up to 300 seconds.");
  const total = Math.min(300, seconds + 10);
  const header = [
    `One coherent instrumental song for a narrated short film about ${b.subject}.`,
    `Mood: ${b.mood}.`,
    `Rhythmic motif from the subject: ${b.motif}. Keep it audible from the first beat through the whole piece. No intro, no fade-in.`,
    `Only these instruments: ${b.palette.join(", ")}. Exclude all other instruments, pads, random fills, vocals, choir, humming and spoken words.`,
    `Steady 4/4 locked at ${b.bpm} BPM throughout. No rubato, tempo changes, silence or ducking.`,
    "One recurring theme, re-orchestrated for each story beat. Land each accent exactly on cue within its section's dynamics.",
  ];
  const sections = timedArc(arc, words, seconds);
  const target = musicTarget(voice);
  // Centre the arc by playing time so a long hush counts more than a short hit.
  const meanEnergy = sections.reduce((sum, s) => sum + s.energy * (s.end - s.start), 0) / seconds;
  function notes(energy: number) {
    if (!target) return 0;
    const { music, minMusic, maxMusic } = target;
    // Fit energy 1 through 10 inside the band without flattening the extremes.
    const slope = Math.min((music - minMusic) / (meanEnergy - 1), (maxMusic - music) / (10 - meanEnergy));
    const rate = music + (energy - meanEnergy) * slope;
    // On a retry move each cue toward the appropriate edge without crossing it.
    const corrected = correction ? (rate + (correction === "sparser" ? minMusic : maxMusic)) / 2 : rate;
    const bar = (4 * 60) / b.bpm;
    const tenths = Math.max(Math.ceil(minMusic * bar * 10), Math.round(corrected * bar * 10));
    return Math.min(tenths, Math.floor(maxMusic * bar * 10)) / 10;
  }
  if (target) {
    const direction =
      correction === "sparser"
        ? "Much sparser. Sustain chords together and leave space between attacks."
        : correction === "busier"
          ? "Busier. Add distinct, evenly spaced answering notes between beats."
          : "Keep the accompaniment sparse.";
    header.push(
      `${direction} Average about ${notes(meanEnergy)} notes per bar across all instruments. Count simultaneous attacks as one. Use long held notes, no busy arpeggios or fast ostinatos. Follow each bar count over any conflicting rhythm.`,
    );
  }
  const lines = sections.map((s) => {
    const role = fit.hush?.[0] === s.from_word ? " (hush)" : fit.chorus?.[0] === s.from_word ? " (chorus)" : "";
    const accents = fit.accents
      .filter((a) => a.i >= s.from_word && a.i <= s.to_word)
      .map((a) => ` [${clock(words[a.i].start)}] ${(a.w ?? 1) > 1 ? "Strong accent" : "Accent"}.`)
      .join("");
    const density = target ? `about ${notes(s.energy)} notes per bar, ` : "";
    return {
      cue: `[${clock(s.start)} - ${clock(s.end)}] ${s.emotion}, energy ${s.energy}/10, ${s.change}${role}, ${density}`,
      accents,
    };
  });
  const render = (limit: number) =>
    [
      ...header,
      ...lines.map(({ cue, accents }, i) => cue + phrase(arc[i].music, limit) + accents),
      `Carry the same pulse and motif through ${clock(total)}. Target length: ${+total.toFixed(3)} seconds.`,
    ].join("\n");
  const full = render(Infinity);
  if (full.length < PROMPT_LIMIT) return full;
  // Reserve every timestamp, dynamic and accent before sharing the remaining space.
  const fixed = full.length - arc.reduce((sum, s) => sum + s.music.length, 0);
  return render(Math.floor((PROMPT_LIMIT - 1 - fixed) / arc.length));
}

export function buildMusicPrompt(
  plan: MusicPlan,
  words: Word[],
  seconds: number,
  voice: number | null = null,
  correction?: Correction,
) {
  return composePrompt(validatePlan(plan, words), words, seconds, voice, correction);
}

export async function planMusic(id: string, notes: string, log: (line: string) => void) {
  const d = dir(id),
    project = getProject(id)!;
  const words = readJSON<Word[]>(path.join(d, "words.json"), []);
  validateWords(words);
  const timing = sceneTiming(id);
  const scene = timing.audio ? Math.ceil(unwarp(timing.map, timing.audio.frames / 30) * 30) / 30 : timing.duration;
  const end = words.at(-1)!.end;
  const seconds = scene ? Math.max(end, scene) : end + 1;
  if (seconds > 300) throw new Error("This film exceeds the 300 second music take limit.");
  const voiceFile = path.join(d, "audio", "voice.wav");
  const voice = fs.existsSync(voiceFile) ? await voiceOnsets(voiceFile) : null;
  const target = musicTarget(voice);
  let density = "";
  if (target && voice != null) {
    density =
      `Voice ${voice.toFixed(2)} onsets/s. Target music ${target.music.toFixed(2)} onsets/s ` +
      `(band ${target.minMusic.toFixed(2)}-${target.maxMusic.toFixed(2)}, voice/music ratio ${target.ratio} within ${target.minRatio}-${target.maxRatio}).`;
    log(`Density target · ${density}`);
    density +=
      " Multiply music onsets/s by 240 / your BPM for notes per bar in 4/4 across all instruments. " +
      "In each section's music text respect this target. Use fewer notes and longer holds at low energy. " +
      "Never exceed the top of the band, even at high energy. Avoid busy arpeggios and fast ostinatos. Describe the rhythm in words without numeric counts.";
  }
  const file = path.join(d, "narration.txt");
  const narration = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : words.map((w) => w.word).join(" ");
  const style = findStyle(project.style);
  const sentences = sentenceSpans(words).map(
    ({ a, b, from, to }) =>
      `[${from.toFixed(3)}–${to.toFixed(3)} s, words ${a}–${b}] ${words
        .slice(a, b + 1)
        .map((w) => w.word)
        .join(" ")}`,
  );
  const prompt = `Score a narrated short film in English. Return a brief, story arc and fit for ONE song.
Subject in a few words without names. Mood tied to the story and its ending. Choose a distinctive rhythmic motif physically drawn from the subject (a bell strike, ticking, etc.) and say how the first instrument carries the pulse.
Choose one steady 117–124 BPM tempo and 2–4 individual instruments for a single recurring theme. No vocals, pads, artists, song titles, paths or other names. Use the optional music direction to steer mood and palette.
${density}
Read the entire narration first. Divide it by meaning into 4–9 contiguous arc sections covering words 0 through ${words.length - 1}. from_word and to_word are zero-based and INCLUSIVE. Start each new section on the words that turn the story.
Give each setback, new resolve, question, answer, reveal and final sentence its OWN section with a clear energy change. Start a section on the first word of the final sentence. If a character tries again after defeat, lift the music on that renewed action, then intensify on a closing affirmation. Follow this story's actual turns, including quiet endings.
For each section give situation (what happens, <=12 words), emotion, integer energy 1–10 and change from the preceding section (rise, fall, hold, drop or hit). In music (<=25 words) describe HOW the same motif expresses that emotion: which of your instruments enter or thin out, register, dynamics and rhythmic density. Keep the pulse even at the lowest energy. No narration in music.
Choose 2–4 widely separated accents in ascending order on actual turning words in the arc (reversal, reveal, payoff or final button), outside the hush. For a very short story one is enough. Copy each index i and word exactly. Use weight w=1 or 1.5 for a crucial hit.
For fit.hush use the entire lowest-energy section, and fit.chorus the entire highest-energy section. Both fit ranges are [from_word, to_word + 1], end EXCLUSIVE (up to ${words.length}).
Visual style: ${style?.name ?? project.style} ${project.styleNotes ?? ""}
Optional music direction: ${notes.slice(0, 400)}
Narration: ${narration}
Timed sentences:
${sentences.join("\n")}
Word index, start in seconds and text:
${words.map((w, i) => `${i} ${w.start.toFixed(3)} ${w.word}`).join("\n")}`;

  let correction = "";
  for (;;) {
    let data;
    try {
      ({ data } = await agentCall<MusicPlan>("animation", {
        what: "helper:music",
        cwd: d,
        tools: "",
        schema: PLAN,
        prompt: prompt + correction,
      }));
      const plan = validatePlan(data, words);
      const musicPrompt = composePrompt(plan, words, seconds, voice);
      // Catch incompatible accents before spending music credit.
      searchGrid(
        plan.fit.accents.map((a) => words[a.i].start),
        plan.brief.bpm,
      );
      return { ...plan, words, seconds, voice, prompt: musicPrompt };
    } catch (e) {
      const reason = (e as Error).message;
      if (correction || (data === undefined && !reason.includes("structured output"))) throw e;
      log(`Revising music cues. ${reason}`);
      correction = `\nRevise your previous plan ${JSON.stringify(data ?? {})}. ${reason} If timing conflicts, choose just the two most important turning words far apart (ideally 10 s or more).`;
    }
  }
}
