// Render: headless browser steps window.renderAt(f / 30) frame by frame (scene + captions + saved camera edits),
// frames go to out/frames/ (a stopped render resumes there), then ffmpeg joins them with the voice into output.mp4 and
// the frames are deleted. When only the sound changed, the finished video keeps its picture and gets the new sound.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { ffmpegPath } from "../core/ffmpeg";
import { dir, frameOf, getProject, readJSON, run, writeJSON } from "../core/server";
import { applySavedCamera, launch, sealed } from "./sceneBrowser";
import { audioMix, musicOf, musicPath, musicSilences } from "../sound/music";
import { musicCredit } from "../sound/musicCredit";
import { sfxFiles } from "../sound/sfx";
import { frameSettings } from "./cinematic";
import { ensureMeasured, gains } from "../sound/mix";

// quality "4k": the kit draws at 2x (window.SCALE = 2 before the page loads: 2160x3840 for 9:16, 3840x2160 for 16:9),
// with its own frame folder and output file, so the 1080p version stays as it is
export const QUALITY = {
  "1080p": { scale: 1, frames: "frames", file: "output.mp4" },
  "4k": { scale: 2, frames: "frames-4k", file: "output-4k.mp4" },
} as const;
export type Quality = keyof typeof QUALITY;
export type CleanRender = {
  folder: string;
  layers: string;
  source: (name: string) => string | undefined;
  ready: (page: import("playwright").Page, frames: number) => Promise<number[]>;
};

/** Changes with everything that draws the picture: scene code, camera edits, voice timing (captions), the kit. */
function pictureStamp(d: string, cacheKey: string) {
  const h = createHash("sha1");
  for (const f of ["scene", "brand/logo.js", "edit/camera.json", "edit/timewarp.json", "words.json"]) {
    const p = path.join(d, f);
    if (!fs.existsSync(p)) continue;
    if (f === "brand/logo.js") h.update("logo-plane-v1");
    const files = fs.statSync(p).isDirectory()
      ? (fs.readdirSync(p, { recursive: true }) as string[]).sort().map((y) => path.join(p, y))
      : [p]; // subfolders too
    for (const x of files) if (fs.statSync(x).isFile()) h.update(x).update(fs.readFileSync(x));
  }
  // the shared kit draws too: people, hands, light
  const kit = path.join(process.cwd(), "kit");
  for (const f of (fs.readdirSync(kit, { recursive: true }) as string[]).sort())
    if (f.endsWith(".js")) h.update(f).update(fs.readFileSync(path.join(kit, f)));
  h.update(cacheKey);
  return h.digest("hex");
}

type Made = { stamp: string; frames: number; bytes: number };
/** The number of frames in the finished video when its picture is still right, or 0: draw it. */
export function finishedFrames(video: string, record: string, stamp: string) {
  const m = readJSON<Made | null>(record, null);
  return m?.stamp === stamp && fs.existsSync(video) && fs.statSync(video).size === m.bytes ? m.frames : 0;
}

export async function render(
  id: string,
  base: string,
  log: (s: string) => void,
  step: (s: string) => void,
  quality: Quality = "1080p",
  clean?: CleanRender,
) {
  const Q = QUALITY[quality] ?? QUALITY["1080p"];
  const d = dir(id),
    fd = clean ? path.join(clean.folder, "frames") : path.join(d, "out", Q.frames);
  const project = getProject(id)!,
    settings = frameSettings(project);
  if (clean) fs.mkdirSync(fd);
  const video = path.join(d, Q.file),
    record = path.join(d, "out", Q.frames + ".json"),
    stamp = clean ? "" : pictureStamp(d, settings.cacheKey);
  const finished = clean ? 0 : finishedFrames(video, record, stamp);
  if (!clean && !finished) {
    // the frames of a stopped render are used again only for the same picture
    const sf = path.join(fd, "stamp.txt");
    if (!fs.existsSync(sf) || fs.readFileSync(sf, "utf8") !== stamp) {
      fs.rmSync(fd, { recursive: true, force: true });
      fs.mkdirSync(fd, { recursive: true });
      fs.writeFileSync(sf, stamp);
    }
  }
  const ff = ffmpegPath();
  const n = finished || (await drawFrames(id, base, step, Q.scale, fd, settings.cinematic, clean));
  step(finished ? "The picture did not change: adding the sound" : "Joining video (ffmpeg)");
  const audio = clean ? null : await renderAudio(id, ff);
  const mix = audio ? audioMix(audio, n / 30) : { inputs: [], filter: null, map: null };
  const output = clean ? path.join(clean.layers, "video_clean.mp4") : path.join(d, "out", Q.file);
  const credit = musicCredit(audio?.music?.credit);
  const inputs = [
    "-y",
    ...(finished ? ["-i", video] : ["-framerate", "30", "-i", path.join(fd, "f%05d.jpg")]),
    ...mix.inputs.map((arg) => (path.isAbsolute(arg) ? path.relative(d, arg) : arg)),
  ];
  const r = await runMix(ff, d, inputs, mix.filter, [
    "-map",
    "0:v",
    ...(mix.map ? ["-map", mix.map] : []),
    "-frames:v",
    String(n),
    ...(finished
      ? ["-c:v", "copy", "-map_metadata", "-1"] // without the music credit of the old sound
      : // ffmpeg 8 would keep the full range of the JPEG frames, which some players show with wrong contrast
        ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-color_range", "tv"]),
    ...(mix.map ? ["-c:a", "aac", "-b:a", "192k"] : []),
    ...(credit ? ["-metadata", "comment=" + credit] : []),
    "-movflags",
    "+faststart",
    output,
  ]);
  if (r.code) throw new Error("ffmpeg failed:\n" + r.out.slice(-1500));
  if (clean) return;
  fs.renameSync(output, video);
  writeJSON(record, { stamp, frames: n, bytes: fs.statSync(video).size } satisfies Made);
  fs.rmSync(fd, { recursive: true, force: true, maxRetries: 3 }); // they take many times the space of the video
  log(`${Q.file} ready (${n} frames${Q.scale !== 1 ? ", 4K" : ""})`);
}

async function drawFrames(
  id: string,
  base: string,
  step: (s: string) => void,
  scale: number,
  fd: string,
  wantsCinematic: boolean,
  clean?: CleanRender,
) {
  const b = await launch();
  try {
    const fr = frameOf(getProject(id)!),
      page = await sealed(b, base, { width: fr.W * scale, height: fr.H * scale });
    // Never let an exported scene read the app or another project's assets.
    if (clean) {
      await page.addInitScript("window.CLEAN_RENDER = true;");
      await page.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        const name = url.pathname.slice("/files/".length);
        if (url.origin !== base || !url.pathname.startsWith("/files/")) return route.abort();
        let file: string | undefined;
        try {
          file = clean.source(name);
        } catch {
          return route.abort();
        }
        if (!file) return route.abort();
        await route.fulfill({
          path: file,
          headers: {
            "Access-Control-Allow-Origin": "*",
            ...(name.endsWith(".html") && { "Content-Security-Policy": "sandbox allow-scripts" }),
          },
        });
      });
    }
    if (wantsCinematic) await page.addInitScript("window.CINEMATIC_EXPORT = true;");
    if (scale !== 1) await page.addInitScript(`window.SCALE = ${scale};`);
    const open = async () => {
      await Promise.race([
        new Promise<never>((_, reject) => page.once("pageerror", reject)),
        page
          .goto(`${base}/files/${clean ? "" : "p/" + id + "/"}scene/index.html?render=1`)
          .then(() => page.waitForFunction("window.READY || window.SCENE_ERROR", null, { timeout: 180000 })),
      ]);
      const err = await page.evaluate("window.SCENE_ERROR || null");
      if (err) throw new Error("Scene did not open: " + err);
      await applySavedCamera(page, id);
    };
    await open();
    const n = Number(await page.evaluate("window.FRAMES"));
    const stills = clean ? await clean.ready(page, n) : [];
    let bytes = 0;
    // A restored legacy version can lack direction even when the project opted in.
    const cinematic = wantsCinematic && (await page.evaluate("window.META?.direction !== undefined")) === true;
    const name = (f: number) => path.join(fd, `f${String(f).padStart(5, "0")}.jpg`);
    let drawn = 0;
    const draw = async (f: number) => {
      if (drawn && drawn % 600 === 0) await open(); // long renders: a fresh page every 20 s of video keeps GPU memory flat
      drawn++;
      // shot() redraws at the editor time. Avoid running the shutter twice.
      const seek = cinematic ? `window.__edit.t = ${f} / 30` : `window.__edit.seek(${f} / 30)`;
      return String(await page.evaluate(`(() => { ${seek}; return window.__edit.shot(); })()`));
    };
    const todo = Array.from({ length: n }, (_, f) => f).filter((f) => !fs.existsSync(name(f))); // resume
    const t0 = Date.now();
    let done = 0;
    for (const f of todo) {
      const url = await draw(f);
      const frame = Buffer.from(url.split(",")[1], "base64");
      if (clean && (bytes += frame.length) > 4 * 1024 ** 3) throw new Error("Clean frames exceed 4 GiB.");
      fs.writeFileSync(name(f), frame);
      if (clean && stills.includes(f)) {
        const png = String(await page.evaluate('window.__edit.shot("image/png")'));
        fs.writeFileSync(path.join(clean.layers, `still-${f}.png`), Buffer.from(png.split(",")[1], "base64"));
      }
      if (done++ % 30 === 0) {
        const per = (Date.now() - t0) / done / 1000;
        step(`Render: frame ${f + 1}/${n} · ~${Math.ceil(((todo.length - done) * per) / 60)} min left`);
      }
    }
    return n;
  } finally {
    await b.close();
  }
}

// Per-sentence volume and effect filters can exceed the Windows command line.
export async function runMix(ff: string, cwd: string, inputs: string[], filter: string | null, outputs: string[]) {
  if (!filter) return run(ff, [...inputs, ...outputs], cwd);
  const graph = path.join(os.tmpdir(), `mix-${randomUUID()}.ffgraph`);
  try {
    fs.writeFileSync(graph, filter);
    const mix = (flag: string) => run(ff, [...inputs, flag, graph, ...outputs], cwd);
    const result = await mix("-/filter_complex");
    return result.code && result.out.includes("Unrecognized option '/filter_complex'")
      ? await mix("-filter_complex_script")
      : result;
  } finally {
    fs.rmSync(graph, { force: true });
  }
}

export async function renderAudio(id: string, ff: string) {
  const d = dir(id);
  const voicePath = path.join(d, "audio", "voice.wav"),
    voice = fs.existsSync(voicePath) ? voicePath : null;
  await ensureMeasured(id, ff);
  const G = gains(id),
    mu = musicPath(id); // every sound at its level (100 % = standard loudness)
  const track = musicOf(id);
  return {
    voice: voice ? { path: voice, gain: G.voice, spans: G.sentences } : null,
    music: mu
      ? {
          path: mu,
          gain: G.music,
          credit: G.music > 0 ? track.openverse : undefined,
          fitted: !!track.fit,
          duck: track.duck,
          silences: musicSilences(id),
        }
      : null,
    sfx: sfxFiles(id).map((x) => ({ path: x.path, t: x.t, len: x.len, off: x.off, gain: G.sfx[x.id] ?? 1 })),
  };
}

/** what a stopped render leaves behind; the finished video is another file */
export function removeUnfinished(id: string, quality: Quality) {
  const { frames, file } = QUALITY[quality];
  for (const name of [frames, file])
    fs.rmSync(path.join(dir(id), "out", name), { recursive: true, force: true, maxRetries: 3 });
}

// ---- cleanup: only pictures and the final video, never what is needed to make them again
const sizeOf = (p: string): number =>
  !fs.existsSync(p)
    ? 0
    : fs.statSync(p).isDirectory()
      ? fs.readdirSync(p).reduce((s, f) => s + sizeOf(path.join(p, f)), 0)
      : fs.statSync(p).size;
const countOf = (p: string) => (fs.existsSync(p) ? fs.readdirSync(p).length : 0);
export function cleanupPlan(id: string) {
  const d = dir(id);
  const items = [
    {
      key: "frames",
      label: "Left-over render frames (out/frames)",
      path: "out/frames",
      files: Math.max(0, countOf(path.join(d, "out/frames")) - 1),
      bytes: sizeOf(path.join(d, "out/frames")),
      regen: "A finished render deletes them itself. After a stopped render, the next one goes on from the last frame.",
    },
    {
      key: "snaps",
      label: "Editor chat screenshots (edit/snaps)",
      path: "edit/snaps",
      files: countOf(path.join(d, "edit/snaps")),
      bytes: sizeOf(path.join(d, "edit/snaps")),
      regen: "Cannot be restored; they are only the images in the chat history. The scene does not use them.",
    },
    {
      key: "video",
      label: "1080p video (output.mp4)",
      path: "output.mp4",
      files: fs.existsSync(path.join(d, "output.mp4")) ? 1 : 0,
      bytes: sizeOf(path.join(d, "output.mp4")),
      regen: "Render makes it again.",
    },
    {
      key: "frames4k",
      label: "Left-over 4K render frames (out/frames-4k)",
      path: "out/frames-4k",
      files: Math.max(0, countOf(path.join(d, "out/frames-4k")) - 1),
      bytes: sizeOf(path.join(d, "out/frames-4k")),
      regen: "A finished render deletes them itself. After a stopped render, the next one goes on from the last frame.",
    },
    {
      key: "video4k",
      label: "4K video (output-4k.mp4)",
      path: "output-4k.mp4",
      files: fs.existsSync(path.join(d, "output-4k.mp4")) ? 1 : 0,
      bytes: sizeOf(path.join(d, "output-4k.mp4")),
      regen: "Render in 4K makes it again.",
    },
  ];
  const kept = [
    "Script (SCRIPT.md, FACTS.md, story_panel/)",
    "Voice (audio/voice.wav, words.json)",
    "Scene code (scene/, versions/)",
    "Camera edits (edit/camera.json)",
    "Reference images (refs/)",
  ];
  return { items, kept };
}
export function cleanup(id: string, keys: string[]) {
  const d = dir(id),
    plan = cleanupPlan(id);
  let freed = 0;
  for (const it of plan.items)
    if (keys.includes(it.key)) {
      freed += it.bytes;
      fs.rmSync(path.join(d, it.path), { recursive: true, force: true });
    }
  return freed;
}

// ---- poster.jpg: one still of the scene (40 % in, with the saved camera) for the Animations card when there is no
// render. Small (360 px wide), kept in git. Made again when the scene, the camera or the timing is newer than it.
let posterQueue: Promise<unknown> = Promise.resolve(); // one hidden browser at a time
export function posterPath(id: string) {
  const d = dir(id),
    p = path.join(d, "poster.jpg");
  if (!fs.existsSync(path.join(d, "scene", "shotplan.js"))) return { file: p, fresh: false, hasScene: false };
  const at = fs.existsSync(p) ? fs.statSync(p).mtimeMs : 0;
  const newer = (x: string): boolean =>
    fs.existsSync(x) &&
    (fs.statSync(x).isDirectory()
      ? fs.readdirSync(x).some((y) => newer(path.join(x, y)))
      : fs.statSync(x).mtimeMs > at);
  return {
    file: p,
    fresh: !!at && !["scene", "brand/logo.js", "edit/camera.json", "words.json"].some((x) => newer(path.join(d, x))),
    hasScene: true,
  };
}
export async function makePoster(id: string, base: string, canCache = () => true): Promise<string> {
  const current = posterPath(id);
  if (current.fresh || !current.hasScene) return current.file;

  const run1 = async () => {
    // Another request may have refreshed the file while we waited.
    const P = posterPath(id);
    if (P.fresh || !P.hasScene || !canCache()) return P.file;
    const fr = frameOf(getProject(id)!),
      b = await launch();
    const capture = async () => {
      const page = await sealed(b, base, { width: fr.W, height: fr.H });
      // A failed module import can throw before the scene sets either flag.
      // Release the shared poster queue immediately in that case.
      await Promise.race([
        new Promise<never>((_, reject) => page.once("pageerror", reject)),
        page
          .goto(`${base}/files/p/${id}/scene/index.html?render=1`)
          .then(() => page.waitForFunction("window.READY || window.SCENE_ERROR")),
      ]);
      if (await page.evaluate("window.SCENE_ERROR || null")) throw new Error("The scene does not open.");
      await applySavedCamera(page, id);
      const t = (Number(await page.evaluate("window.FRAMES")) / 30) * 0.4;
      return String(await page.evaluate(`(() => { window.__edit.seek(${t}); return window.__edit.shot(); })()`));
    };
    // Share one deadline across navigation, readiness and frame capture.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let url: string;
    try {
      url = await Promise.race([
        capture(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Poster capture timed out.")), 30_000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
      await b.close();
    }
    // A job can start during the screenshot or resize. Keep both temporary
    // files outside the project and check again before the synchronous copy.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "animation-poster-"));
    try {
      const big = path.join(tmp, "full.jpg"),
        small = path.join(tmp, "poster.jpg");
      fs.writeFileSync(big, Buffer.from(url.split(",")[1], "base64"));
      const r = await run(ffmpegPath(), ["-y", "-i", big, "-vf", "scale=360:-2", "-q:v", "4", small], tmp);
      if (r.code) throw new Error("Could not make the poster.");
      if (canCache()) fs.copyFileSync(small, P.file);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return P.file;
  };
  const p = posterQueue.then(run1, run1);
  posterQueue = p.catch(() => {});
  return p;
}
