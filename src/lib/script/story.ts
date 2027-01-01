// Each script call starts fresh. Files carry the state between steps.
import { flagDefinitions, promptSection, references } from "./storyBrief";
import { lookBrief } from "../styles/lookBrief";
import { generationLook } from "../scene/sceneLook";
import { styles } from "../styles/styles";
import { styleBrief } from "../styles/styleGallery";
import { brandContext, brandKit } from "../core/brand";
import { listSavedStyles } from "../core/db";
import fs from "node:fs";
import path from "node:path";
import { dir, python, runPy, STORY, readJSON, writeJSON, type Project } from "../core/server";
import { agentCall } from "../agents/agents";

const PERSONAS = [
  "you watch on mute and English is your second language",
  "you are an engineer / domain expert",
  "you are a sceptic who hates clickbait and fake drama",
  "you are a 3D animator who has to build every shot in three.js (you judge not_filmable)",
];
const FLAGS = ["misleading", "confusing", "boring", "no_event", "not_filmable", "not_relatable", "news_like"];
const flagList = {
  type: "array",
  items: {
    type: "object",
    properties: { flags: { type: "array", items: { type: "string", enum: FLAGS } }, note: { type: "string" } },
    required: ["flags", "note"],
  },
};
const DIAG = { type: "object", properties: { hooks: flagList, frames: flagList }, required: ["hooks", "frames"] };
const VOTES = {
  type: "object",
  properties: {
    votes: {
      type: "array",
      items: {
        type: "object",
        properties: { pair: { type: "integer" }, choice: { type: "string", enum: ["A", "B"] } },
        required: ["pair", "choice"],
      },
    },
  },
  required: ["votes"],
};

// Length rules come from 21-76 s Shorts; a longer animation keeps every other rule.
const LENGTH_RULES = new Set(["words", "sentences", "cap", "duration", "solution_late", "longest"]);
export const formatFor = (s: number) => (s <= 37 ? "short" : "long");

export async function gate(cwd: string, seconds: number, words = false) {
  const args = [
    path.join(STORY, "gate.py"),
    "story_panel/script.json",
    "--facts",
    "FACTS.md",
    "--seconds",
    String(seconds),
    ...(words ? ["--words", "words.json"] : []),
  ];
  const { out, code } = await runPy(args, cwd);
  // A Python exception also exits with code 1, but it is not a review of the script.
  if (out.includes("FileNotFoundError") && out.includes("english_10k.txt"))
    throw new Error(
      "The script gate needs its English word list (story/data/english_10k.txt). Restore it from a fresh download of the app.",
    );
  const verdict = out.match(/^GATE (OPEN|CLOSED)\b/m)?.[1];
  if (!verdict || (verdict === "OPEN" && code !== 0) || (verdict === "CLOSED" && !/^FAIL\s*\|/m.test(out)))
    throw new Error("The script gate did not finish. Check the Python installation and script files, then retry.");
  const fails = out
    .split("\n")
    .filter((l) => l.startsWith("FAIL"))
    .map((l) => l.split("|").map((x) => x.trim()));
  const real = fails.filter(([, key]) => !(seconds > 55 && LENGTH_RULES.has(key)));
  const note =
    seconds > 55 && fails.length > real.length
      ? `\n(${fails.length - real.length} length rule(s) ignored: target is ${seconds} s, the gate's limits are for Shorts <= 55 s)`
      : "";
  return { failures: real.map((fields) => fields.join(" | ")), open: real.length === 0, out: out + note };
}

// pairs.py text, in JS (pairs.py imports Pillow even for text): every pair in both orders, shuffled, split into judge batches
export function pairs(items: string[], judges: number, seed = 7) {
  const qs: { pair: number; a: number; b: number }[] = [];
  for (let i = 0; i < items.length; i++)
    for (let j = 0; j < items.length; j++) if (i !== j) qs.push({ pair: 0, a: i, b: j });
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = qs.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [qs[i], qs[j]] = [qs[j], qs[i]];
  }
  qs.forEach((q, k) => (q.pair = k));
  return {
    kind: "text",
    items,
    batches: [...Array(Math.min(judges, qs.length))].map((_, k) => qs.filter((_, i) => i % judges === k)),
  };
}

async function tournament(
  cwd: string,
  name: string,
  items: string[],
  judges: number,
  what: string,
  log: (s: string) => void,
) {
  if (!items.length) throw new Error(`No candidates for ${name}.`);
  const out = path.join(cwd, "story_panel", name);
  const B = pairs(items, judges);
  writeJSON(path.join(out, "batches.json"), B);
  const ask = (q: { pair: number; a: number; b: number }) =>
    `Pair ${q.pair}:\n--- A ---\n${items[q.a]}\n--- B ---\n${items[q.b]}`;
  const who = `You are a typical viewer scrolling YouTube on your phone. Each item is a video (${what}). For each pair, which one would you keep watching? `;
  const res = await Promise.all(
    B.batches.map((b, i) =>
      agentCall<{ votes: unknown[] }>("script", {
        cwd,
        what: "script:judge",
        log: (s) => log(`[judge ${i + 1}] ${s}`),
        schema: VOTES,
        tools: "",
        prompt:
          who +
          "Judge only what you see; there is no right answer to find. Answer A or B for every pair. Do not use any tool.\n\n" +
          b.map(ask).join("\n\n"),
      }).catch((e) => {
        log(`judge ${i + 1} failed: ${e.message}`);
        return null;
      }),
    ),
  );
  writeJSON(
    path.join(out, "votes.json"),
    res.flatMap((r) => r?.data?.votes ?? []),
  );
  const ranking = await runPy(
    [path.join(STORY, "rank.py"), "batches.json", "votes.json", "--out", "ranking.json"],
    out,
  );
  if (ranking.code) throw new Error(`Could not rank ${name}: ${ranking.out}`);
  return readJSON<{ ranking: { index: number; strength: number }[]; order_consistency: number }>(
    path.join(out, "ranking.json"),
    { ranking: [], order_consistency: 0 },
  );
}

export { SCRIPT_CALLS, METHOD_DESCRIPTIONS } from "./storyOptions";
const methodLib = JSON.parse(fs.readFileSync(path.join(STORY, "methods.json"), "utf8"));
export const METHODS = methodLib.methods as { id: string; name: string; question: string; fits: string }[];
const fileText = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "(missing)");

export async function runStory(p: Project, log: (s: string) => void, stepRaw: (s: string) => void) {
  // every step logs how long the previous one took (to see where the time goes)
  let t0 = Date.now(),
    cur = "";
  const step = (s: string) => {
    if (cur) log(`(${cur}: ${Math.round((Date.now() - t0) / 1000)} s)`);
    cur = s;
    t0 = Date.now();
    if (s) stepRaw(s);
  };
  const cwd = dir(p.id),
    sp = path.join(cwd, "story_panel");
  fs.mkdirSync(sp, { recursive: true });
  const fmt = formatFor(p.seconds),
    words = Math.round(p.seconds * 2.9);
  const fast = p.depth === "fast",
    lite = p.depth === "lite" || !p.depth;
  const fixed = METHODS.find((m) => m.id === p.method);
  const visual = lookBrief(generationLook(p), brandKit().colors).short;
  const context = brandContext();
  const brief =
    `Topic: ${p.topic}\nTarget length: ${p.seconds} s (~${words} words at 2.9 w/s). Gate format: "${fmt}". The gate uses --seconds ${p.seconds}.` +
    (p.seconds > 55
      ? `\nThis is longer than a Short: keep the story rules (a question in frame 0, the answer held, open loop, bookend) but build it as ${Math.max(2, Math.round(p.seconds / 45))} rounds of the method's question -> answer, each opening the next question. The gate's length rules are ignored for this length; every other rule holds.`
      : "") +
    (fixed ? `\nUse only method ${fixed.id}.` : "") +
    (context ? `\n${context}` : "") +
    (p.notes ? `\nUser's notes (story, editing, facts): ${p.notes}` : "") +
    (p.style ? styleBrief(styles(), listSavedStyles(), p.style) : "") +
    (visual ? `\nVisual guidance for the new story: ${visual}` : "") +
    `\nThe video will be built as a three.js animation (${p.format === "long" ? "16:9 landscape" : "9:16 vertical"})${p.style ? ` in the style "${p.style}"` : ""}. Every visual must be buildable there.`;
  const methodFiles = fixed ? [] : ["story_panel/methods.json"];
  const writer: Writer = async (name, inputs, task) => {
    // Short Lite scripts already use this schema. Send the three small inputs
    // together for the revision, keeping the normal gate and rollback below.
    if (lite && name === "writer:final-fixes") {
      const script = path.join(sp, "script.json");
      const prompt = [
        brief,
        task,
        "Return the complete corrected script as JSON. Preserve all unaffected beats and metadata.",
        ...inputs.map((file) => file + "\n" + fileText(path.join(cwd, file))),
      ].join("\n\n");
      if (prompt.length <= 16_000) {
        const result = await agentCall<{ beats: Beat[] }>("script", {
          cwd,
          what: "script:" + name,
          tools: "",
          log,
          schema: SCRIPT_SCHEMA,
          prompt,
        });
        if (!result.data?.beats?.length) throw new Error("The revision returned no script.");
        writeJSON(script, result.data);
        return;
      }
    }
    const refs = references(name);
    const methodIds = fixed
      ? [fixed.id]
      : name === "facts" || !refs.length
        ? []
        : readJSON<{ id: string }[]>(path.join(sp, "methods.json"), []).map((m) => m.id);
    const selected = METHODS.filter((m) => methodIds.includes(m.id));
    if (refs.length)
      refs.push(
        JSON.stringify({
          core: methodLib.core,
          methods: selected.length ? selected : METHODS.map(({ id, question, fits }) => ({ id, question, fits })),
        }),
      );
    return agentCall("script", {
      cwd,
      what: "script:" + name,
      jail: "writer",
      log,
      prompt: [
        name === "writer:gate-fix"
          ? `Repair the ${p.seconds} s animation script in place.` + (context ? "\n" + context : "")
          : `You write one step of an animation script. ${brief}`,
        name === "writer:gate-fix"
          ? "Read story_panel/script.json once. Consult FACTS.md only for claims, numbers or citations. The app reruns the gate after your edit. Do not run it yourself."
          : `Batch reads once. Read only these project inputs: ${inputs.join(", ") || "none"}. Reference excerpts below are complete for this step. Do not open reference documents or follow their file links.`,
        ...refs,
        `Current task (overrides excerpts): ${name === "writer:final-fixes" ? "Change only story_panel/script.json. " : ""}${task} Write only the requested files. The app runs the gate and tournaments. Reply in one line.`,
      ].join("\n\n"),
    });
  };
  if (lite) return runLite(p, cwd, sp, brief, fmt, log, step, writer);

  const rd = (f: string) => readJSON<string[]>(path.join(sp, f), []);
  const inputs = ["FACTS.md", ...methodFiles];
  step("1-3 · Facts, story frames, hooks");
  await writer(
    "facts",
    fs.existsSync(path.join(cwd, "FACTS.md")) ? ["FACTS.md"] : [],
    `Research primary sources and write FACTS.md.${fast ? " Use at most 6 web searches and 10-12 rows." : ""}` +
      (fixed
        ? ""
        : ' Shortlist the two best methods for these facts in story_panel/methods.json as [{"id":"...", "why":"one line"}].'),
  );
  await Promise.all([
    writer(
      "frames",
      inputs,
      "Write six frames evenly across the selected methods in story_panel/frames.json and story_panel/frames_full.json. Include method in each full record.",
    ),
    writer(
      "hooks",
      inputs,
      "Write ten hooks across the selected methods in story_panel/hooks.json only. Frames are being written separately.",
    ),
  ]);

  type Diagnosis = Record<"hooks" | "frames", { flags: string[] }[]>;
  let diagnoses: Diagnosis[] = [];
  for (let round = 0; round < 2; round++) {
    step(`4 · Persona check (4 personas, flags only)${round ? " — again" : ""}`);
    const files = `\n\n=== FLAG DEFINITIONS (use them word for word) ===\n${flagDefinitions()}\n\n=== FACTS.md ===\n${fileText(path.join(cwd, "FACTS.md"))}\n\n=== hooks.json ===\n${fileText(path.join(sp, "hooks.json"))}\n\n=== frames.json ===\n${fileText(path.join(sp, "frames.json"))}`;
    const prompt = (who: string) =>
      `${who}. Everything you need is below. For every hook and every frame, in order, return its flags (empty = fine) and a one-line note. You do not rank and do not say which is best. Do not use any tool.${files}`;
    const diag = await Promise.all(
      PERSONAS.map((who, i) =>
        agentCall<Record<"hooks" | "frames", { flags: string[] }[]>>("script", {
          cwd,
          what: "script:persona",
          tools: "",
          schema: DIAG,
          prompt: prompt(`You are a viewer: ${who}`),
          log: (s) => log(`[persona ${i + 1}] ${s}`),
        }).then(
          (r) => r.data,
          (e) => {
            log(`persona ${i + 1} failed: ${e.message}`);
            return null;
          },
        ),
      ),
    );
    diagnoses = diag.filter((x) => x !== null);
    writeJSON(path.join(sp, "diagnosis.json"), diagnoses);
    for (const kind of ["hooks", "frames"]) {
      const result = await runPy(
        [
          path.join(STORY, "flags.py"),
          "story_panel/diagnosis.json",
          kind,
          `story_panel/${kind}.json`,
          `story_panel/${kind}_kept.json`,
          "--drop",
          "misleading=2",
          "not_filmable=2",
          "news_like=2",
          ...(kind === "frames" ? ["no_event=2", "not_relatable=2"] : []),
        ],
        cwd,
      );
      log(result.out);
      if (result.code) throw new Error(`Could not filter ${kind}.`);
    }
    if (rd("hooks_kept.json").length >= 5 && rd("frames_kept.json").length >= 2) break; // a tournament works with 2 (skill said 3; user chose 2 to skip a slow second round)
    if (round)
      throw new Error("Not enough hooks/frames left after the persona check. Change the topic or notes and try again.");
    await writer(
      "writer:replace",
      [
        ...inputs,
        ...["diagnosis", "hooks", "frames", "frames_full", "hooks_kept", "frames_kept"].map(
          (n) => `story_panel/${n}.json`,
        ),
      ],
      "Too few survived diagnosis. Keep the survivors and replace rejected items in story_panel/hooks.json, story_panel/frames.json and story_panel/frames_full.json. Fix the flagged problems.",
    );
  }

  step("5 · Blind pairwise tournaments (hooks, frames)");
  // flags.py removes disqualified candidates. Prefer fewer remaining flags, then source order.
  const shortlist = (kind: "hooks" | "frames", limit: number) => {
    const kept = new Set(rd(kind + "_kept.json"));
    return rd(kind + ".json")
      .map((item, index) => ({
        item,
        index,
        flags: diagnoses.reduce((n, d) => n + new Set(d[kind]?.[index]?.flags).size, 0),
      }))
      .filter((c) => kept.has(c.item))
      .sort((a, b) => a.flags - b.flags)
      .slice(0, limit);
  };
  const hooks = shortlist("hooks", 6).map((c) => c.item),
    frames = shortlist("frames", 4);
  const [th, tf] = await Promise.all([
    tournament(cwd, "t_hooks", hooks, 6, "what is on screen at the start and what the narrator says first", log),
    tournament(
      cwd,
      "t_frames",
      frames.map((c) => c.item),
      4,
      "a short pitch of the story it tells",
      log,
    ),
  ]);
  log(`hooks consistency ${th.order_consistency}, frames ${tf.order_consistency}`);

  // Rankings index the capped arrays. Map back to the original frame records before handing off.
  const records = readJSON<unknown[]>(path.join(sp, "frames_full.json"), []);
  const bestHooks = th.ranking.slice(0, 3).map((r) => hooks[r.index]);
  const bestFrames = tf.ranking.slice(0, 2).map(({ index }) => ({
    pitch: frames[index].item,
    record: records[frames[index].index],
  }));
  if (!bestHooks.length || !bestFrames.length) throw new Error("Missing hook or frame ranking.");
  const script = `Write the full script as gate JSON with format "${fmt}", using the winning frame's method.`;
  if (fast) {
    step("5 · Full script from winning hook and frame");
    writeJSON(path.join(sp, "winners.json"), { hook: bestHooks[0], frame: bestFrames[0] });
    await writer(
      "writer:full",
      [...inputs, "story_panel/winners.json"],
      `${script} Use the winning hook and frame together. Write story_panel/script.json only.`,
    );
  } else {
    step("5 · First 10 seconds");
    writeJSON(path.join(sp, "finalists.json"), { hooks: bestHooks, frames: bestFrames });
    await writer(
      "writer:openings",
      [...inputs, "story_panel/finalists.json"],
      "Combine compatible finalists into 2-4 openings, strongest first. Write story_panel/openings.json and story_panel/openings_map.json with zero-based indices into finalists.json.",
    );
    const openings = rd("openings.json").slice(0, 4);
    const to = await tournament(cwd, "t_openings", openings, 3, "its first ten seconds: picture and narration", log);
    const win = to.ranking[0]?.index ?? 0;
    const draft = `story_panel/script_o${win}.json`;
    step("5 · Full script for the winning opening");
    await writer(
      "writer:full",
      [...inputs, "story_panel/finalists.json", "story_panel/openings.json", "story_panel/openings_map.json"],
      `${script} Use opening index ${win} (zero-based). Write only ${draft}.`,
    );
    step("6 · 2-3 variants and full script round");
    await writer(
      "writer:variants",
      [...inputs, draft],
      `Write 2-3 full variants of ${draft} in story_panel/script_v1.json, script_v2.json etc. Gate each with ${python().join(" ")} "${STORY}/gate.py" <file> --facts FACTS.md --seconds ${p.seconds}. Write story_panel/full.json in matching order.`,
    );
    const full = rd("full.json").slice(0, 3);
    const tfull = await tournament(cwd, "t_full", full, 1, "its whole narration, with what is on screen", log);
    const best = tfull.ranking[0]?.index ?? 0;
    fs.copyFileSync(path.join(sp, `script_v${best + 1}.json`), path.join(sp, "script.json"));
  }
  const used = readJSON<{ method?: string }>(path.join(sp, "script.json"), {}).method || "standard";
  log(`Script method: ${METHODS.find((m) => m.id === used)?.name ?? used} (${used})`);
  await finish(p, cwd, sp, writer, log, step);
}

type Beat = { role: string; text: string; visual: string; facts?: string[]; replay?: number | null };
const sentencesOf = (t: string) =>
  t
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
const beatsOf = (sp: string) => readJSON<{ beats: Beat[] }>(path.join(sp, "script.json"), { beats: [] }).beats;
const scriptInputs = ["FACTS.md", "story_panel/script.json"];

// Match gate.py's table headers and optional F prefix. Unknown rows need a check.
export function needsFactCheck(facts: string, beats: Beat[], gateOut: string) {
  if (/^WARN\b|\b[1-9]\d* warnings?\b/im.test(gateOut)) return true;
  const key = (id: string) => String(id).toUpperCase().replace(/^F/, "");
  const safe = new Set<string>();
  let confidence = -1,
    value = -1;
  for (const line of facts.split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((c) => c.trim());
    if (!/^[a-z]?\d+[a-z]?$/i.test(cells[0])) {
      if (cells.some((c) => /confidence/i.test(c))) {
        confidence = cells.findIndex((c) => /confidence/i.test(c));
        value = cells.findIndex((c) => /value/i.test(c));
      }
      continue;
    }
    const id = key(cells[0]);
    if (/^high$/i.test(cells[confidence]) && !/\babout\b/i.test(cells[value] ?? "")) safe.add(id);
    else safe.delete(id);
  }
  return beats.some((b) => b.facts?.some((id) => !safe.has(key(id))));
}

function repairBrief(failures: string[], beats: Beat[]) {
  const indexes = new Set<number>();
  for (const line of failures) {
    const key = line.split("|")[1]?.trim();
    for (const match of line.matchAll(/\bbeat (\d+)\b/gi)) indexes.add(+match[1]);
    for (const match of line.matchAll(/(?:missing|early): \[([^\]]*)\]/gi))
      for (const n of match[1].matchAll(/(?:^|, )\(?(\d+)/g)) indexes.add(+n[1]);
    if (["hook_first", "opening", "event_frame0"].includes(key)) indexes.add(0);
    if (["ending", "bookend", "term_last"].includes(key)) indexes.add(beats.length - 1);
    if (key === "longest") {
      const max = Number(/max (\d+)/.exec(line)?.[1]);
      beats.forEach((b, i) => {
        if (sentencesOf(b.text).some((s) => s.split(/\s+/).length > max)) indexes.add(i);
      });
    }
    if (key === "english" || key === "roles") {
      const bad = line.split(key === "roles" ? "bad:" : "not:")[1] ?? "";
      beats.forEach((b, i) => {
        if (
          (key === "roles" ? [b.role] : (b.text.toLowerCase().match(/[a-z]+/g) ?? [])).some((w) =>
            bad.includes(`'${w}'`),
          )
        )
          indexes.add(i);
      });
    }
  }
  return [...failures, ...[...indexes].filter((i) => beats[i]).map((i) => `Beat ${i}: ${beats[i].text}`)].join("\n");
}

type Writer = (name: string, inputs: string[], task: string) => Promise<unknown>;

async function finish(
  p: Project,
  cwd: string,
  sp: string,
  writer: Writer,
  log: (s: string) => void,
  step: (s: string) => void,
) {
  const thorough = p.depth === "thorough",
    lite = !p.depth || p.depth === "lite";
  step(lite ? "3 · Gate" : "7 · Gate");
  let g = await gate(cwd, p.seconds);
  // Each repair starts a fresh session. Keep it from undoing an earlier fix.
  const previous = new Set<string>();
  const repair = async () => {
    log(g.out);
    const resolved = [...previous].filter((line) => !g.failures.includes(line));
    const history = resolved.length
      ? "\nDo not reintroduce these earlier failures (counts refer to earlier drafts):\n" + resolved.join("\n")
      : "";
    await writer(
      "writer:gate-fix",
      scriptInputs,
      "Edit story_panel/script.json to fix these failures only. Keep the story and limits.\n" +
        repairBrief(g.failures, beatsOf(sp)) +
        history,
    );
    for (const line of g.failures) previous.add(line);
    g = await gate(cwd, p.seconds);
  };
  for (let i = 0; !g.open && g.failures.length && i < 4; i++) await repair();
  log(g.out);
  // a script always comes out: if the gate is still closed the user sees the failures in the review and can edit
  if (!g.open)
    log("[gate] still closed after 4 repair rounds - delivering the best draft; fix the flagged lines in review.");

  step(thorough ? "8 · Fresh eyes and fact check" : lite ? "4 · Fact check" : "8 · Fact check");
  const beats = beatsOf(sp),
    facts = fileText(path.join(cwd, "FACTS.md"));
  const check = needsFactCheck(facts, beats, g.out);
  const skipped = "fact check skipped: every cited fact is High confidence and the gate has no warnings";
  if (!check) log(skipped);
  const [fresh, fact] = await Promise.all([
    thorough
      ? agentCall("script", {
          what: "script:fresh-eyes",
          cwd: "/",
          projectId: p.id,
          tools: "",
          log,
          prompt:
            `Read as a non-native English speaker. Also list nonliteral phrases.\n${promptSection("Fresh-eyes review")}\n\n` +
            beats.map((b) => `${b.text}\n  [on screen: ${b.visual}]`).join("\n"),
        }).then((r) => r.text)
      : "Skipped outside Thorough.",
    check
      ? agentCall("script", {
          what: "script:factcheck",
          cwd,
          tools: "",
          log,
          prompt: `Use the supplied script JSON and facts only. Return one verdict per sentence.\n${promptSection("Fact-check agent")}\n\n=== FACTS.md ===\n${facts}\n\n=== script.json ===\n${fileText(path.join(sp, "script.json"))}`,
        }).then((r) => r.text)
      : skipped,
  ]);
  writeJSON(path.join(sp, "review.json"), { fresh, fact });

  if (!lite) step("9 · Fixes and delivery (SCRIPT.md)");
  if (thorough || (check && /\b(unsupported|wrong|hedge_missing)\b/i.test(fact))) {
    const file = path.join(sp, "script.json"),
      before = fs.readFileSync(file, "utf8"),
      wasOpen = g.open,
      out = g.out;
    await writer(
      "writer:final-fixes",
      [...scriptInputs, "story_panel/review.json"],
      `Fix the issues in the review. Keep every citation accurate. ${PLAIN} ${NO_SOURCE} Replace a claim that no row supports with one that a row does, and keep the story and its moment. ` +
        "Stay inside the gate: use only common English words (10k list) and keep allowed_words at " +
        (p.seconds <= 37 ? 6 : 10) +
        " or fewer.",
    );
    g = await gate(cwd, p.seconds);
    // the review fixes can break the gate (rare words, too many allowed_words): repair like the first gate pass
    for (let i = 0; wasOpen && !g.open && g.failures.length && i < 2; i++) await repair();
    log(g.out);
    if (wasOpen && !g.open) {
      // still broken: keep the draft that passed the gate
      fs.writeFileSync(file, before);
      g = { ...g, out };
      log("[gate] review fixes broke the gate - kept the draft that passed it.");
    }
  }
  deliver(cwd, p, g.out, fresh, fact);
  step("");
}

// step 9's files, written from the locked script.json (they used to be written by the writer, who could skip one)
export function deliver(cwd: string, p: Project, gateOut: string, fresh: string, fact: string) {
  const sp = path.join(cwd, "story_panel");
  const sj = readJSON<{
    method?: string;
    format?: string;
    term?: string;
    allowed_words?: string[];
    answer_words?: string[];
    loop?: string;
    beats: Beat[];
  }>(path.join(sp, "script.json"), { beats: [] });
  if (!sj.beats.length) throw new Error("story_panel/script.json has no beats.");
  const lines = sj.beats.flatMap((b) => sentencesOf(b.text));
  fs.writeFileSync(path.join(cwd, "narration.txt"), lines.join("\n") + "\n");
  const words = lines.join(" ").split(/\s+/).length,
    m = METHODS.find((x) => x.id === (sj.method || "standard"));
  let t = 0;
  const rows = sj.beats.map((b, i) => {
    const n = b.text.split(/\s+/).filter(Boolean).length,
      a = t;
    t += n / 2.9;
    return `| ${i} | ${b.role} | ${b.text.replace(/\|/g, "/")} | ${n} | ${a.toFixed(1)}-${t.toFixed(1)} | ${(b.replay === 0 ? "(= frame 0) " : typeof b.replay === "number" ? `(REPLAY of beat ${b.replay}) ` : "") + b.visual.replace(/\|/g, "/")} | ${(b.facts ?? []).join(", ")} |`;
  });
  const hide = [...(sj.answer_words ?? []), ...(sj.term ? [sj.term] : [])];
  fs.writeFileSync(
    path.join(cwd, "SCRIPT.md"),
    [
      `# ${p.topic}`,
      "",
      `Method: ${m?.name ?? sj.method} (${sj.method || "standard"}) · format ${sj.format} · ${words} words · about ${Math.round(words / 2.9)} s at 2.9 w/s · gate ${/^FAIL/m.test(gateOut) ? "CLOSED - fix the flagged lines" : "open"}`,
      "",
      "## Narration",
      "",
      ...lines,
      "",
      "## Beat sheet",
      "",
      "| # | Role | Narration | Words | Planned start-end (s) | Literal visual | FACTS ids |",
      "|---|---|---|---|---|---|---|",
      ...rows,
      "",
      `Loop: ${sj.loop ?? "-"}`,
      `Allowed words: ${(sj.allowed_words ?? []).join(", ") || "-"}`,
      "",
      `Title and cover: do not show or name ${hide.length ? hide.join(", ") : "the payoff"}.`,
      "",
    ].join("\n"),
  );
  const rank = (n: string) => {
    const r = readJSON<{ ranking?: { index: number; strength: number }[]; order_consistency?: number }>(
      path.join(sp, n, "ranking.json"),
      {},
    );
    return r.ranking
      ? `${n}: winner #${r.ranking[0]?.index} (strength ${r.ranking[0]?.strength?.toFixed?.(2)}), order consistency ${r.order_consistency}`
      : `${n}: -`;
  };
  const tournaments =
    p.depth === "thorough"
      ? ["t_hooks", "t_frames", "t_openings", "t_full"]
      : p.depth === "fast"
        ? ["t_hooks", "t_frames"]
        : [];
  const picked =
    tournaments.length && (!p.method || p.method === "auto")
      ? readJSON<{ id: string; why: string }[]>(path.join(sp, "methods.json"), [])
      : [];
  fs.writeFileSync(
    path.join(sp, "report.md"),
    [
      `# Report: ${p.topic}`,
      "",
      `Date: ${new Date().toISOString().slice(0, 10)} · method ${sj.method || "standard"} · depth ${p.depth ?? "lite"}`,
      "",
      "## Method shortlist",
      "",
      ...(picked.length ? picked.map((x) => `- ${x.id}: ${x.why}`) : [`- ${sj.method ?? "standard"}`]),
      "",
      ...(tournaments.length ? ["## Tournaments", "", ...tournaments.map(rank), ""] : []),
      "## Gate",
      "",
      "```",
      gateOut.trim(),
      "```",
      "",
      "## Fresh eyes",
      "",
      fresh.trim(),
      "",
      "## Fact check",
      "",
      fact.trim(),
      "",
      "Caveats: simulated judges and personas; views depend on the topic more than on the wording; nothing was tested on real viewers yet.",
      "",
    ].join("\n"),
  );
}

// Lite uses a single research session and a tool-free draft. The shared gate handles repairs.
const PLAIN =
  'Say a sourced fact plainly, a Medium one too: keep the row\'s "about", never add "may", "likely" or "seems".';
const NO_SOURCE =
  "The narration never names its source (a patent, a standard, a company, a study), unless the topic is about it.";
const LITE_RULES = `RULES (from the process):
- Story: one moment viewers know from their own life, happening to someone (a person, a family, a crowd, or a pet); the hook unsettles or makes curious; a bad possibility begins and the video shows why it does not happen (or a build the viewer could do). The affected one is on screen early and the payoff returns to them. No real accident that did not happen, no injury or distress, no invented event at a real named place.
- Shape (method "standard"; any other method uses ITS roles, required roles, answer beat and ending from its spec below instead): hook > flip|stakes > naive > problem|complication > solution > mechanism > payoff|name. A failure (problem / naive fix / complication) comes before the first solution; the obvious fix or belief is shown failing before the real fix; the first solution comes at 25-60 % of the beats. Right after the solution add a short "But ..." complication that opens one more question, answered before the payoff. Last beat: payoff, name or a closing line that returns to frame 0 (bookend: "loop" says how; the last beat has "replay": 0). Repeat one earlier setup with one change somewhere ("replay": that beat's index).
- Roles: only the chosen method's "roles" (standard: hook, flip, stakes, naive, problem, complication, solution, mechanism, escalation, payoff, name, aside), every "required" role present, the last beat one of its "ending" roles. The first beat is the hook, ideally in the form "This X just Y." with the event on screen at 0.0 s; use the title's own numbers and words in it when they are true.
- Words: plain global English a viewer anywhere understands on first listen: full literal sentences, subject-verb-object, one idea each; no idioms, no phrasal verbs, no figurative words, no participle clauses; name a part once and repeat the same words. Present tense. "So" opens the fix, "But" a new problem. Turn numbers into familiar objects. Never narrate what the picture already shows. No filler sentences: every sentence carries a fact or moves the story. Opening sentence at most 17 words, no sentence over 24. The thing's name ("term") only in the last sentence.
- Facts: every beat cites FACTS.md ids ("facts": ["F1"]) that exist, have a source and are not Low. ${PLAIN}
- Numbers: a number in a beat (also "half", "0.5", "two") must be written in one of that beat's cited FACTS rows.
- Length: about one sentence per 2.5-3 s of the target length; split long sentences rather than dropping content.
- Common words only (the gate checks a 10,000-word list): prefer plain words ("broken" not "torn"); at most the allowed number of uncommon topic words, listed in "allowed_words".
- In each "visual", name the subject, physical action and reveal. Keep it literal and buildable in 3D. No face close-up carries the story.`;
const SCRIPT_SCHEMA = {
  type: "object",
  required: ["format", "method", "loop", "beats"],
  properties: {
    format: { type: "string" },
    method: { type: "string" },
    answer_words: { type: "array", items: { type: "string" } },
    loop: { type: "string" },
    term: { type: "string" },
    allowed_words: { type: "array", items: { type: "string" } },
    beats: {
      type: "array",
      items: {
        type: "object",
        required: ["role", "text", "visual", "facts"],
        properties: {
          role: { type: "string" },
          text: { type: "string" },
          visual: { type: "string" },
          facts: { type: "array", items: { type: "string" } },
          replay: { type: ["integer", "null"] },
        },
      },
    },
  },
};

async function runLite(
  p: Project,
  cwd: string,
  sp: string,
  brief: string,
  fmt: string,
  log: (s: string) => void,
  step: (s: string) => void,
  writer: Writer,
) {
  // the method's own spec (roles, required, answer, ending, guide): gate.py checks the script against it
  const fixed = METHODS.find((m) => m.id === p.method);
  const methods = (fixed ? [fixed] : METHODS).map((m) => JSON.stringify(m)).join("\n");
  step("1 · Facts");
  await agentCall("script", {
    cwd,
    jail: "writer",
    what: "script:facts",
    log: (s) => log(`[facts] ${s}`),
    prompt:
      `You research facts for a short animated explainer video. Do not read any other file.\n${brief}\n\n` +
      `Write FACTS.md: a markdown table "| # | Claim | Source | Value | Confidence |" with ids F1, F2..., one row per claim, 8-12 rows, only what this story needs (the event, the failure that does not happen, the mechanism, the numbers). ` +
      `Primary sources (standards, manufacturer data, papers, official reports) with the URL in the row; mark typical or assumed values with "about". Confidence High | Medium | Low. Never invent a number: leave it out when you cannot find it. ` +
      `Use at most 3 web searches and open at most 3 pages. Write FACTS.md only; reply with one line.`,
  });
  const facts = fileText(path.join(cwd, "FACTS.md"));
  const ask1 = (what: string) =>
    agentCall<{ beats: Beat[] }>("script", {
      cwd,
      tools: "",
      what: "script:writer:full",
      schema: SCRIPT_SCHEMA,
      log: (s) => log(`[writer] ${s}`),
      prompt:
        `You write the narration script of a short animated explainer video, as JSON for the app's gate. You have no tools and need none: every rule, the method spec and FACTS.md are below. Return the complete script (every beat) in your answer now - never a placeholder or an empty beats list.\n${brief}\n\n${LITE_RULES}\n\n` +
        `Methods as JSON specs (follow the chosen one's roles, required, answer and guide exactly; pick the one the topic has honest material for${fixed ? "; this one is chosen" : ""}; coaster needs a real failure and a hidden part that catches it); unless the method is "standard", list in "answer_words" the words that give the answer away, which are not said before the answer beat:\n${methods}\n\n` +
        `format: "${fmt}". allowed_words: at most ${fmt === "short" ? 6 : 10} topic words that may be uncommon. ${NO_SOURCE}\n\n=== FACTS.md ===\n${facts}\n\n${what}`,
    });
  // a small model sometimes answers with an empty placeholder first (it wanted to read files): one more try, told so
  const ask = async (what: string) => {
    let r = await ask1(what);
    if (!r.data?.beats?.length) {
      log("the writer returned an empty script: asking again");
      r = await ask1(`${what}\n\nYour last answer had no beats. Write every beat of the script now.`);
    }
    if (!r.data?.beats?.length) throw new Error("The writer returned no script.");
    writeJSON(path.join(sp, "script.json"), r.data);
    return r.data;
  };
  step("2 · Script");
  await ask("Think through a few openings, keep the strongest, and return the whole script.");
  await finish(p, cwd, sp, writer, log, step);
}
