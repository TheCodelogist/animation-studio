import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { captionsFromWords } from "../../../kit/captions.js";
import { captionEdits } from "./revise";
import { unwarp } from "../../../kit/timewarp.js";
import {
  ROOT,
  FONTS,
  sceneGlobals,
  captionStyle,
  dir,
  frameOf,
  readJSON,
  run,
  runPy,
  writeJSON,
  type Project,
} from "../core/server";
import { frameSettings } from "../scene/cinematic";
import { ensurePeople } from "../scene/people";
import { sceneTiming } from "../scene/sceneVersions";
import { audioMix } from "../sound/music";
import { ffmpegPath } from "../core/ffmpeg";
import { render, renderAudio } from "../scene/render";
import { allowedSource, moduleGraph, subtitles, type Chunk } from "./sourceFiles";
import { guide, player } from "./sourcePlayer";
import type { Word } from "../sound/voice";

// /files/p serves project files directly. Keep the download outside that tree
// and key it to this instance of the project (slugs can be reused).
const cache = path.join(ROOT, ".next", "cache", "source-packages");
const archive = (p: Project) =>
  path.join(
    cache,
    createHash("sha256")
      .update(JSON.stringify([p.id, p.created]))
      .digest("hex") + ".zip",
  );
const limit = 1024 ** 3;

export function hasPackage(p: Project) {
  const stat = fs.lstatSync(archive(p), { throwIfNoEntry: false });
  return !!stat?.isFile() && stat.nlink === 1 && stat.size <= limit && fs.realpathSync(cache) === cache;
}
export function deletePackage(p: Project) {
  if (hasPackage(p)) fs.unlinkSync(archive(p));
}
export function downloadPackage(p: Project) {
  if (!hasPackage(p))
    return new Response("Make the project files first: Download → Project files (ZIP).", { status: 404 });
  const stream = fs.createReadStream(archive(p));
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${p.id}-source.zip"`,
    },
  });
}

function checked(file: string, max: number) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isFile() || stat.nlink !== 1 || fs.realpathSync(file) !== file || stat.size > max)
    throw new Error(`Linked, invalid or oversized input: ${path.basename(file)}`);
  return stat;
}

function stageSource(p: Project, root: string) {
  const project = dir(p.id),
    modules = fs.realpathSync(path.join(ROOT, "node_modules"));
  const bases: Record<string, string> = {
    kit: path.join(ROOT, "kit"),
    styles: path.join(ROOT, "styles"),
    three: path.join(modules, "three/build"),
    jsm: path.join(modules, "three/examples/jsm"),
    geo: path.join(modules, "world-atlas"),
  };
  let size = 0;
  const copied = new Set<string>();
  function copy(name: string, optional = false) {
    if (!allowedSource(name)) throw new Error(`Unsupported source file: ${name}`);
    const target = path.join(root, name);
    if (copied.has(name)) return target;
    const [folder, ...rest] = name.split("/");
    const src = bases[folder] ? path.join(bases[folder], ...rest) : path.join(project, name);
    const stat = checked(src, folder === "audio" ? 256e6 : 16e6);
    if (!stat && optional) return;
    if (!stat) throw new Error(`Missing source file: ${name}`);
    if ((size += stat.size) > 512e6 || copied.size >= 512) throw new Error("Source exceeds 512 MB or 512 files.");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(src, target, fs.constants.COPYFILE_EXCL);
    copied.add(name);
    return target;
  }
  for (const name of ["versions.json", "edit/camera.json", "edit/timewarp.json"])
    checked(path.join(project, name), 16e6);
  const { map } = sceneTiming(p.id);
  if (
    map &&
    (!Array.isArray(map) ||
      !map.length ||
      map.some((pair) => !Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isFinite)))
  )
    throw new Error("Invalid time map.");
  const script =
    sceneGlobals(p.captions, map, captionEdits(p.id)) +
    (frameSettings(p).cinematic ? "<script>window.CINEMATIC_EXPORT = true;</script>" : "");
  const entry = copy("scene/index.html")!;
  const html = fs
    .readFileSync(entry, "utf8")
    .replaceAll("/files/", "../")
    .replace("<head>", () => "<head>" + script)
    .replace("</head>", FONTS + "</head>");
  fs.writeFileSync(entry, html);
  const graph = moduleGraph(html, (name) => {
    const file = copy(name)!;
    if (name === "brand/logo.js") fs.appendFileSync(file, "\nglobalThis.BRAND_LOGO = LOGO;\n");
    // This older map helper counts the app's extra p/<id> path components.
    if (name.startsWith("scene/")) {
      const code = fs.readFileSync(file, "utf8").replaceAll("../../../geo/", "../geo/");
      fs.writeFileSync(file, code);
      return code;
    }
    return fs.readFileSync(file, "utf8");
  });
  // Include the author's scene/*.js files, even a helper they currently have
  // switched off. Only traverse imports from the active scene for shared code.
  for (const entry of fs.readdirSync(path.join(project, "scene"), { withFileTypes: true })) {
    const name = "scene/" + entry.name;
    if (entry.isFile() && name.endsWith(".js") && allowedSource(name)) copy(name);
  }
  for (const name of ["narration.txt", "SCRIPT.md", "audio/voice.wav"]) copy(name, true);
  if (p.music?.file) copy("audio/" + p.music.file, true);
  for (const fx of p.sfx ?? []) copy("audio/sfx/" + fx.file, true);
  const wordsFile = copy("words.json")!;
  const words = (JSON.parse(fs.readFileSync(wordsFile, "utf8")) as Word[]).map(({ word, start, end }) => ({
    word,
    start,
    end,
  }));
  if (words.some((w) => typeof w.word !== "string" || !Number.isFinite(w.start) || !Number.isFinite(w.end)))
    throw new Error("Invalid word timing.");
  writeJSON(wordsFile, words);
  // Pasted scripts can have narration without the longer story document.
  const narration = path.join(root, "narration.txt");
  if (!copied.has("narration.txt")) fs.writeFileSync(narration, words.map((w) => w.word).join(" "));
  if (!copied.has("SCRIPT.md"))
    fs.writeFileSync(path.join(root, "SCRIPT.md"), "# Narration\n\n" + fs.readFileSync(narration, "utf8"));
  const camera = readJSON<{ shots: Record<string, unknown>[] }>(path.join(project, "edit/camera.json"), { shots: [] });
  const shots = camera.shots.map(({ from, to, pos, yaw, pitch, fov, drift }) => {
    if (!Array.isArray(pos) || pos.length !== 3 || ![...pos, from, to, yaw, pitch, fov].every(Number.isFinite))
      throw new Error("Invalid camera hold.");
    return { from, to, pos, yaw, pitch, fov, drift: Number.isFinite(drift) ? drift : drift === true };
  });
  function licence(src: string, target: string) {
    if (!checked(src, 1e6)) throw new Error("Missing licence.");
    fs.copyFileSync(src, path.join(root, target));
  }
  licence(path.join(ROOT, "LICENSE"), "AGPL.txt");
  licence(path.join(modules, "three/LICENSE"), "three/LICENSE");
  licence(path.join(ROOT, "kit/fonts/LICENSE.md"), "kit/FONTS-LICENSE.md");
  const geo = [...graph.files].some((name) => name.startsWith("geo/"));
  if (geo) licence(path.join(modules, "world-atlas/LICENSE"), "geo/LICENSE");
  if ([...graph.files].some((name) => name.startsWith("kit/people/")))
    licence(path.join(ROOT, "kit/people/LICENSE.md"), "kit/people/LICENSE.md");
  return {
    words,
    map,
    shots,
    geo,
    source(name: string) {
      if (name === "scene/index.html" || graph.request(name) || (name === "scene/words.js" && copied.has(name)))
        return path.join(root, name);
    },
  };
}

async function writeAudio(id: string, folder: string, frames: number) {
  const ff = ffmpegPath(),
    inputs = await renderAudio(id, ff);
  const local = (file: string) => {
    const name = path.relative(dir(id), file).split(path.sep).join("/");
    if (!allowedSource(name) || !name.startsWith("audio/")) throw new Error("Invalid audio input.");
    return name;
  };
  const tracks = {
    voice: inputs.voice && { ...inputs.voice, path: local(inputs.voice.path) },
    music: inputs.music && { ...inputs.music, path: local(inputs.music.path) },
    sfx: inputs.sfx.map((x) => ({ ...x, path: local(x.path) })),
  };
  const mix = audioMix(tracks, frames / 30, true);
  if (mix.filter) {
    const outputs = ["-map", "[aout]", "-c:a", "pcm_s16le", "../player/mix.wav"];
    for (const lane of ["voice", "music", "sfx"] as const) {
      if (lane === "sfx" ? tracks.sfx.length : tracks[lane])
        outputs.push("-map", `[${lane}]`, "-c:a", "pcm_s24le", `../layers/${lane}.wav`);
    }
    const r = await run(
      ff,
      ["-v", "error", ...mix.inputs, "-filter_complex", mix.filter, ...outputs],
      path.join(folder, "source"),
    );
    if (r.code) throw new Error("Audio export failed. " + r.out.slice(-500));
  }
  fs.writeFileSync(path.join(folder, "player/index.html"), player(!!mix.filter));
  return tracks;
}

export async function exportPackage(p: Project, base: string, log: (s: string) => void, step: (s: string) => void) {
  fs.mkdirSync(cache, { recursive: true, mode: 0o700 });
  if (fs.realpathSync(cache) !== cache) throw new Error("Linked export cache.");
  const tmp = fs.mkdtempSync(path.join(cache, "work-"));
  const folder = path.join(tmp, "package"),
    source = path.join(folder, "source");
  try {
    step("Collecting scene and audio inputs");
    for (const sub of ["source", "layers", "player"]) fs.mkdirSync(path.join(folder, sub), { recursive: true });
    const scene = path.join(dir(p.id), "scene");
    if (
      fs
        .readdirSync(scene)
        .some((f) => f.endsWith(".js") && fs.readFileSync(path.join(scene, f), "utf8").includes("kit/people"))
    )
      await ensurePeople(log);
    const staged = stageSource(p, source);
    const { W, H } = frameOf(p);
    let frames = 0;
    step("Rendering clean video");
    await render(p.id, base, log, step, "1080p", {
      folder: tmp,
      layers: path.join(folder, "layers"),
      source: staged.source,
      async ready(page, n) {
        if (!Number.isSafeInteger(n) || n < 3 || n > 18000) throw new Error("Export requires 3 to 18,000 frames.");
        frames = n;
        const meta = JSON.parse(
          await page.evaluate(`(() => {
          const data = JSON.stringify({ payoff: window.META?.payoff, chunks: window.CAPTIONS.map(({text,from,to}) => ({text,from,to})) });
          if (data.length > 2000000) throw new Error("Too many captions.");
          return data;
        })()`),
        ) as { payoff?: number; chunks: Chunk[] };
        const chunks = meta.chunks.length
          ? meta.chunks
          : staged.words.length
            ? captionsFromWords(staged.words, { frames, chunks: undefined })
            : [];
        const map = meta.chunks.length ? staged.map : null;
        writeJSON(path.join(source, "captions.json"), chunks);
        fs.writeFileSync(path.join(folder, "layers/captions.srt"), subtitles(chunks, frames, map));
        const moments = [
          meta.payoff == null ? null : unwarp(staged.map, meta.payoff / 30) * 30,
          n * 0.12,
          n * 0.45,
          n * 0.8,
          0,
          n - 1,
          1,
        ];
        return [
          ...new Set(
            moments
              .filter((f): f is number => f != null)
              .map(Math.round)
              .filter((f) => f >= 0 && f < n),
          ),
        ].slice(0, 4);
      },
    });
    step("Mixing audio and writing player");
    const mix = await writeAudio(p.id, folder, frames);
    writeJSON(path.join(source, "project.json"), {
      format: p.format === "long" ? "long" : "shorts",
      width: W,
      height: H,
      fps: 30,
      frames,
      captions: captionStyle(p.captions),
      cinematic: frameSettings(p).cinematic,
      shots: staged.shots,
      timewarp: staged.map,
      mix,
    });
    fs.writeFileSync(path.join(folder, "README.md"), guide(W, H, frames, staged.geo));
    step("Packaging ZIP");
    const files = fs.readdirSync(folder, { recursive: true }) as string[];
    const bytes = files.reduce((sum, name) => sum + fs.statSync(path.join(folder, name)).size, 0);
    if (bytes > limit) throw new Error("Package exceeds 1 GiB.");
    const result = await runPy(
      ["-I", "-m", "zipfile", "-c", "../source.zip", "README.md", "source", "player", "layers"],
      folder,
    );
    if (result.code) throw new Error("Could not create ZIP. " + result.out.slice(-500));
    const zip = path.join(tmp, "source.zip");
    if (fs.statSync(zip).size > limit) throw new Error("ZIP exceeds 1 GiB.");
    fs.renameSync(zip, archive(p));
    log(`${p.id}-source.zip ready`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
