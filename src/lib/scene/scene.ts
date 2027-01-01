// Scene: the agent writes scene/shotplan.js (+ env.js) for the kit runtime (kit/stage.js), the app checks that it loads
// in a real browser and reviews the pictures, and keeps a numbered copy after every change.
import { isStopped } from "../core/stop";
import fs from "node:fs";
import path from "node:path";
import { warp } from "../../../kit/timewarp.js";
import { agents, type ChatRun, recentChat } from "../agents/chat";
import { skippedMessage } from "../agents/jail";
import { ensurePeople } from "./people";
import { contract, roundBrief, styleBrief, styleFolder } from "./sceneBrief";
import { checkScene, inspectScene, SceneFailure } from "./sceneBrowser";
import { generationLook } from "./sceneLook";
import { changedFiles, sceneFiles, sceneRetry } from "./sceneRetry";
import { reviewStills } from "./sceneStills";
import { getVersions, sceneTiming, snapshot, type Timing } from "./sceneVersions";
import {
  applyLookCaptions,
  dir,
  frameOf,
  getProject,
  getSettings,
  type Project,
  readJSON,
  saveProject,
} from "../core/server";
import { agentCall } from "../agents/agents";

const index = (p: Project) => `<!doctype html>
<html><head><meta charset="utf-8">
<script>window.FRAME = ${JSON.stringify(frameOf(p))};</script>
<script type="importmap">{ "imports": { "three": "/files/three/three.module.js", "three/addons/": "/files/jsm/", "kit/": "/files/kit/", "styles/": "/files/styles/" } }</script>
<style>canvas { width: 100vw !important; height: 100vh !important; left: 0 !important; top: 0 !important; object-fit: contain; }</style>
</head><body><script type="module">
import { createStage } from 'kit/stage.js';
import { withEdit } from 'kit/edit.js';
import { plan } from './shotplan.js';
try { await createStage(await withEdit(plan)); } catch (e) { window.SCENE_ERROR = String(e && e.stack || e); console.error(e); }
</script></body></html>
`;

// "Manual": no automatic scene. A plain starter set (sky, ground, captions, a slow camera drift) that the user
// builds up shot by shot by chatting with the agent in the editor.
const STARTER = `import * as THREE from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords } from 'kit/captions.js';
import { WORDS } from './words.js';

const caps = captionsFromWords(WORDS, { tail: 0.6 });
const F = caps.frames;
const camera = cameraPath({ pos: [0, 1.6, 6], look: [0, 1, 0], fov: 45 }).drift(F - 1, { by: [0.6, 0.1, -0.8] });

export const plan = {
  world: 'painted', frames: F, camera, captions: caps,
  async build({ scene }) {
    scene.background = new THREE.Color(0x6fa8dc);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5b8f4a }));
    scene.add(ground);
    return [];
  },
};
`;
export function writeStarter(p: Project) {
  const sd = path.join(dir(p.id), "scene");
  fs.mkdirSync(sd, { recursive: true });
  fs.writeFileSync(path.join(sd, "index.html"), index(p));
  fs.writeFileSync(path.join(sd, "shotplan.js"), STARTER);
  return snapshot(p.id, "Empty starter scene");
}

// Scene turns on map or history topics can run past the 10-minute default.
/** 25 min for a build or review round, plus 2 min for every minute of video */
export const sceneTimeout = (seconds: number) => 25 * 60_000 + Math.ceil(seconds) * 2000; // whole ms: spawn rejects fractions

export async function generateScene(
  p: Project,
  base: string,
  log: (s: string) => void,
  reviewRounds: 1 | 2 = getSettings().reviewRounds === 1 ? 1 : 2,
) {
  generationLook(p);
  applyLookCaptions(p);
  const d = dir(p.id),
    sd = path.join(d, "scene");
  if (fs.realpathSync(d) !== d) throw new Error("Linked project folders are not supported.");
  fs.mkdirSync(sd, { recursive: true });
  const page = path.join(sd, "index.html");
  const existing = fs.lstatSync(page, { throwIfNoEntry: false });
  if (fs.realpathSync(sd) !== sd || (existing && (!existing.isFile() || existing.nlink !== 1)))
    throw new Error("Linked scenes are not supported.");
  fs.writeFileSync(page, index(p));
  if (!fs.existsSync(path.join(sd, "words.js"))) throw new Error("words.js missing: make the voice first.");
  // Sentences were changed on the old scene (src/lib/projects/revise.ts): a new scene is built on the words spoken now.
  const clock = path.join(d, "edit", "timewarp.json");
  if (readJSON<{ slots?: number[] }>(clock, {}).slots) {
    fs.writeFileSync(
      path.join(sd, "words.js"),
      `export const WORDS = ${JSON.stringify(readJSON(path.join(d, "words.json"), []))};\n`,
    );
    fs.rmSync(clock);
  }
  const examples = fs.mkdtempSync(path.join(d, "examples-"));
  let retry: ReturnType<typeof sceneRetry>;
  try {
    const prompt =
      `You are a three.js animator. Build the animation for SCRIPT.md or narration.txt (narration timing in words.json) in this folder.\n\n${contract(p, "build")}\n\n${styleBrief(p, examples)}\n\n` +
      `Frame the subject first. Let light follow the action to the reveal. Use anticipation before big moves and follow-through as they settle. ` +
      `Time sound cues in shotplan.js to the action's start, peak speed or contact using movement events.\nWrite the scene files now. Reply with one line when done.`;
    if (prompt.includes("kit/people")) await ensurePeople(log); // now, not inside the 2-minute browser check
    const style = styleFolder(p);
    retry = sceneRetry(d, JSON.stringify([prompt, p.captions, p.style]), examples, style);
    if (!retry.resume) {
      const result = await agentCall("animation", {
        cwd: d,
        styleFolder: style,
        jail: true,
        what: "scene:build",
        skipped: retry.skipped,
        timeout: sceneTimeout(p.seconds),
        log: (s) => log(`[scene] ${s}`),
        prompt,
      });
      p.sceneSession = result.session;
      saveProject(p);
    }
  } finally {
    fs.rmSync(examples, { recursive: true, force: true });
  }
  retry.remember(retry.resume?.round ?? 1, retry.resume?.changed ?? []);
  const timing = await visualReview(p, base, log, retry, reviewRounds);
  const version = snapshot(p.id, "Scene created", timing);
  retry.clear();
  if (retry.skipped.size) log(skippedMessage(retry.skipped));
  return version;
}

const freshRound = (p: Project, log: (s: string) => void, tag: string, skipped: Set<string>) => ({
  skipped,
  cwd: dir(p.id),
  styleFolder: styleFolder(p),
  jail: true as const,
  timeout: sceneTimeout(p.seconds),
  what: `scene:${tag}`,
  log: (s: string) => log(`[${tag}] ${s}`),
});

function reviewedStills(p: Project, base: string, log: (s: string) => void, round: number, skipped: Set<string>) {
  return withRepairs(p, log, skipped, async (attempt) => {
    if (attempt) {
      const errors = await checkScene(base, p.id);
      if (errors.length) throw new SceneFailure(errors.join("\n"));
    }
    return reviewStills(p, base, round);
  });
}

async function visualReview(
  p: Project,
  base: string,
  log: (s: string) => void,
  retry: ReturnType<typeof sceneRetry>,
  reviewRounds: 1 | 2,
) {
  let checked = await fixUntilLoads(p, base, log, retry.skipped),
    changed = retry.resume?.changed ?? [];
  for (let round = retry.resume?.round ?? 1; round <= reviewRounds; round++) {
    retry.remember(round, changed);
    log(`== Visual review, round ${round}`);
    const { sheets, guide, count, blocked, timing } = await reviewedStills(p, base, log, round, retry.skipped);
    log(`took ${count} stills; camera blocked in ${blocked} places`);
    const before = sceneFiles(dir(p.id));
    const r = await agentCall("animation", {
      ...freshRound(p, log, "review", retry.skipped),
      images: sheets,
      prompt:
        roundBrief(p, "review") +
        `Review the scene as a picture editor would. ${guide}` +
        (changed.length
          ? `Recheck changes in scene/ first: ${changed.join(", ").slice(0, 500)}. Inspect other code only for specific findings or timing.\n`
          : "") +
        `Check every still for: the camera inside or right behind an object (a wall, a roof, a pillar across the picture); a big object hiding the subject; ` +
        `text or labels cut off at an edge or overlapping the captions; ` +
        (p.format === "long"
          ? ""
          : `text, labels, numbers or logos outside the safe area (the top 14 %, the bottom 35 %, the left 6 % and the right 11 % of the frame are covered by the app's buttons and text); `) +
        `the subject too small, off frame or missing; empty or unreadable frames; ` +
        `objects floating or sunk into others; the look not matching the chosen style and brief (palette, materials, light).\n` +
        `Fix clear problems in the scene files (camera keys, positions, sizes, materials). If nothing needs fixing, change nothing and reply exactly LOOKS GOOD. ` +
        `Otherwise reply with one line per fix.`,
    });
    changed = changedFiles(before, sceneFiles(dir(p.id)));
    if (!changed.length && /^\s*LOOKS GOOD\s*$/i.test(r.text)) {
      log("visual review: looks good");
      return timing;
    }
    retry.remember(round, changed);
    checked = await fixUntilLoads(p, base, log, retry.skipped);
    changed = changedFiles(before, sceneFiles(dir(p.id)));
  }
  return checked;
}

// "improve" rounds (asked per video): richer, topic-true detail on top of the fixes of the build's own review
export async function improveScene(p: Project, base: string, round: number, log: (s: string) => void) {
  log(`== Visual improvement, round ${round}`);
  const skipped = new Set<string>();
  const { sheets, guide } = await reviewedStills(p, base, log, 10 + round, skipped);
  const r = await agentCall("animation", {
    ...freshRound(p, log, "improve", skipped),
    images: sheets,
    prompt:
      roundBrief(p, "review") +
      `Visual improvement pass ${round} for this scene. ${guide}` +
      `Watch it like a critical viewer seeing it on a phone for the first time. Go through the stills one by one and list everything that catches the eye as wrong, ugly or confusing: ` +
      `objects clipping into each other or floating, broken or stretched shapes, z-fighting or flicker, a camera inside or behind something, the subject too small, cut off or hidden, ` +
      `text that is cut off, overlapping, too small to read, overlapping the captions${p.format === "long" ? "" : " or outside the safe area (top 14 %, bottom 35 %, left 6 %, right 11 %)"}, ` +
      `a shot that does not show what its sentence says, an empty or plain frame, a generic block where a real object belongs, colours or light that drift from the style, anything that looks cheap or unfinished. ` +
      `Fix them, worst first (read narration.txt, SCRIPT.md and FACTS.md for what each shot must show). Where a frame is empty or vague, add real, topic-true detail (the actual parts, the real place, a clear diagram from FACTS.md), never unrelated decoration or invented facts. ` +
      `${round > 1 ? "The previous round's changes are in these stills: check they look right and fix what they broke. " : ""}` +
      `Keep the timing (words.js) and what works. Change the scene files, then reply with one line per problem you fixed.`,
  });
  log(r.text.slice(0, 2000));
  const timing = await fixUntilLoads(p, base, log, skipped);
  snapshot(p.id, `Visual improvement ${round}`, timing);
  if (skipped.size) log(skippedMessage(skipped));
}

async function fixUntilLoads(p: Project, base: string, log: (s: string) => void, skipped: Set<string>, run?: ChatRun) {
  return withRepairs(
    p,
    log,
    skipped,
    async () => {
      const { errors, timing } = await inspectScene(base, p.id);
      if (errors.length) throw new SceneFailure(errors.join("\n"));
      log("scene opened in the browser without errors");
      return timing;
    },
    run,
  );
}

async function withRepairs<T>(
  p: Project,
  log: (s: string) => void,
  skipped: Set<string>,
  check: (attempt: number) => Promise<T>,
  run?: ChatRun,
) {
  for (let i = 0; ; i++) {
    try {
      return await check(i);
    } catch (error) {
      if (!(error instanceof SceneFailure)) throw error;
      log("scene error: " + error.message.slice(0, 300));
      if (i === 3)
        throw new Error("Scene still fails after 3 fixes:\n" + error.message.slice(0, 1500), { cause: error });
      const details = [...new Set(error.message.split("\n"))].join("\n").slice(0, 4000);
      const files = [...new Set(details.match(/scene\/[\w.-]+\.m?js\b/g))].slice(0, 5);
      await agentCall("animation", {
        ...freshRound(p, log, "fix", skipped),
        ...run,
        prompt:
          roundBrief(p, run ? "edit" : "fix") +
          `Fix the browser failure. Start in ${files.join(", ") || "scene/shotplan.js"}. Follow only relevant imports. Reply with one line.\n${details}`,
      });
    }
  }
}

type EditMessage = { text: string; images: string[]; t: number; camera?: unknown; label?: string };

function prepareEdit(p: Project, msg: EditMessage) {
  const id = p.id;
  const d = dir(id);
  if (!getVersions(id).list.length) snapshot(id, "Start"); // so the first edit can be undone
  // attached images, in order ("image 1", "image 2" in the text): screenshots (marked areas) or references
  const imgs = msg.images.map((x, i) => {
    const ext = x.slice(11, x.indexOf(";")).replace("jpeg", "jpg");
    if (!/^(jpg|png|webp)$/.test(ext)) throw new Error("image type not supported");
    const f = `edit/snaps/${Date.now()}-${i + 1}.${ext}`;
    fs.mkdirSync(path.join(d, "edit", "snaps"), { recursive: true });
    fs.writeFileSync(path.join(d, f), Buffer.from(x.split(",")[1], "base64"));
    return f;
  });
  const { map } = sceneTiming(id);
  const said = recentChat(readJSON(path.join(d, "chat.json"), []));
  const context =
    (said ? `Earlier in this chat:\n${said}\n\n` : "") +
    `The user is watching the animation in the editor at ${msg.t.toFixed(2)} s (frame ${Math.round(msg.t * 30)})` +
    (map
      ? `. The voice runs on its own clock (edit/timewarp.json, made by the app): in the scene's own time this is frame ${Math.round(warp(map, msg.t) * 30)}, and scene/words.js keeps the words and times the scene was built on`
      : "") +
    (msg.camera ? `, camera ${JSON.stringify(msg.camera)}` : "") +
    `.\n` +
    (imgs.length
      ? `They attached ${imgs.length > 1 ? "images" : "an image"} (inspect each image): ${imgs.map((f, i) => (imgs.length > 1 ? `image ${i + 1} = ${f}` : f)).join(", ")} - screenshots of frames (red numbered strokes mark the areas their request is about) or references.\n`
      : "") +
    `Their request: ${msg.text}\n\nVerify the current code around the request instead of relying on chat history. Camera holds the user set in the editor live in edit/camera.json: do not edit that file.\nSound effects are made by the app, not by you: never generate audio with other tools. When the request is about sound effects (replace, remake, fit them to the picture), write edit/request.json = {"sfx": "procedural" (offline library), "elevenlabs", "free" or "auto" (use "auto" unless the user named a source), "mode": "add" or "replace", "notes": "<the sounds they want, with times; the playhead time when they say 'here'>"}. "add" (the default) makes only the asked sounds and keeps every existing effect; "replace" removes all effects and makes a new set - only when the user explicitly asks to remove or replace all of them. If the scene already declares movement events, describe requested sounds on those events in shotplan.js (sound:{at:'start',name:'metal click',seconds:1}), using a new stable event id for each added sound. For add include "eventIds" in the request listing just the requested ids. After your turn the app makes the sounds, timed to the scene code. Say so in your reply.\nThe voice-over is made by the app as well (never by you). When they ask for a voice-over or to record the narration again but did not say whether all of it or which part: change nothing and ask in your reply - the whole voice again, or which sentences (list narration.txt's sentences, numbered from 1). When they said it: if words must change, edit those sentences in narration.txt (keep the number of sentences, so the scene keeps its timing); then put "voice": "all" or "voice": [the sentence numbers] in edit/request.json (next to "sfx" when they also want sounds). The app reads only those sentences again and fits them into their old places.\n${roundBrief(p)}\nReply in the language of the user's request, in one or two short sentences: what you changed.`;
  return { imgs, context };
}

export async function editScene(
  id: string,
  base: string,
  msg: EditMessage,
  run: ChatRun,
  log: (s: string) => void,
  step: (s: string) => void,
  reply: (run: ChatRun, text: string, version?: number) => void,
) {
  let text: string;
  let timing: Timing | undefined;
  let failure: Error | undefined;
  try {
    const p = getProject(id)!;
    const { imgs, context } = prepareEdit(p, msg);
    step(agents[run.agent] + " is editing the scene");
    const task = "Change the scene files to do only what the user asked. Keep the rest.";
    const skipped = new Set<string>();
    const options = { ...freshRound(p, log, run.agent, skipped), ...run, prompt: context + "\n" + task };
    const result = await agentCall("animation", { ...options, what: "chat", images: imgs });
    timing = await fixUntilLoads(p, base, log, skipped, run);
    text = result.text + (skipped.size ? "\n" + skippedMessage(skipped) : "");
  } catch (e) {
    failure = e instanceof Error ? e : new Error(String(e));
    text = (isStopped() ? "" : "Failed: ") + failure.message;
  }
  reply(run, text, failure ? undefined : snapshot(id, msg.label ?? msg.text.slice(0, 60), timing));
  if (failure) throw failure;
}
