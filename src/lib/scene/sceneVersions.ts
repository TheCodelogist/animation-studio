// Scene versions: a numbered copy after every change, so the editor can undo and redo the agent's edits too.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dir, readJSON, writeJSON } from "../core/server";
import { unseen, type SceneAudio, type TimeMap } from "../sound/soundSync";

// everything the agent wrote in scene/, subfolders included (words.js and index.html belong to the app, not to a version)
export const KEEP = new Set(["words.js", "index.html"]);
export const sceneEntries = (d: string) => fs.readdirSync(d).filter((f) => !KEEP.has(f));

// ---- versions: projects/<id>/versions/<n>/*.js, versions.json { current, list }
export type Timing = { duration?: number; audio?: SceneAudio };
type Versions = { current: number; list: ({ n: number; label: string; at: string; logo?: string | null } & Timing)[] };
export const vfile = (id: string) => path.join(dir(id), "versions.json");
export const getVersions = (id: string) => readJSON<Versions>(vfile(id), { current: 0, list: [] });
export function sceneTiming(id: string) {
  const v = getVersions(id);
  const version = v.list.find((x) => x.n === v.current);
  const map = readJSON<{ map?: TimeMap }>(path.join(dir(id), "edit", "timewarp.json"), {}).map ?? null;
  // Cut movements need no sound. Keep the saved cues for when the sentence returns.
  if (map && version?.audio) version.audio.cues = version.audio.cues.filter((c) => !unseen(map, c.frame / 30));
  return { versions: v, audio: version?.audio, duration: version?.duration, map };
}
// The logo module lives outside scene/. Keep one copy per distinct logo for Undo,
// outside both the saved-style example and the staged generation inputs.
export function archiveLogo(id: string) {
  const file = path.join(dir(id), "brand", "logo.js");
  if (!regularFile(file)) return null;
  if (fs.realpathSync(file) !== file) throw new Error("Linked logos are not supported.");
  const bytes = fs.readFileSync(file),
    key = createHash("sha256").update(bytes).digest("hex");
  const folder = path.join(dir(id), "versions", ".logos");
  fs.mkdirSync(folder, { recursive: true });
  if (fs.realpathSync(folder) !== folder) throw new Error("Linked logo archives are not supported.");
  const copy = path.join(folder, key + ".js");
  if (!regularFile(copy)) fs.writeFileSync(copy, bytes, { flag: "wx" });
  return key;
}

export function clearLogo(id: string) {
  const folder = path.join(dir(id), "brand");
  if (!fs.existsSync(folder)) return;
  if (fs.realpathSync(folder) !== folder) throw new Error("Linked brand folders are not supported.");
  for (const ext of ["js", "png", "jpg", "webp"]) fs.rmSync(path.join(folder, "logo." + ext), { force: true });
}

export function snapshot(id: string, label: string, timing?: Timing) {
  const v = getVersions(id),
    n = (v.list.at(-1)?.n ?? 0) + 1,
    src = path.join(dir(id), "scene"),
    dst = path.join(dir(id), "versions", String(n));
  fs.mkdirSync(dst, { recursive: true });
  for (const f of sceneEntries(src)) fs.cpSync(path.join(src, f), path.join(dst, f), { recursive: true });
  v.list.push({ n, label, ...timing, logo: archiveLogo(id), at: new Date().toISOString() });
  v.current = n;
  writeJSON(vfile(id), v);
  return n;
}
export function restoreVersion(id: string, n: number) {
  const v = getVersions(id),
    src = path.join(dir(id), "versions", String(n)),
    dst = path.join(dir(id), "scene");
  if (!v.list.some((x) => x.n === n) || !fs.existsSync(src)) throw new Error("no such version: " + n);
  const logo = v.list.find((x) => x.n === n)?.logo;
  if (logo !== undefined) {
    if (logo !== null && !/^[a-f0-9]{64}$/.test(logo)) throw new Error("Invalid logo version.");
    const file = logo && path.join(dir(id), "versions", ".logos", logo + ".js");
    if (file && (!regularFile(file) || fs.realpathSync(file) !== file))
      throw new Error("Missing or linked logo version.");
    const bytes = file && fs.readFileSync(file);
    if (bytes && createHash("sha256").update(bytes).digest("hex") !== logo) throw new Error("Damaged logo version.");
    clearLogo(id);
    if (bytes) {
      fs.mkdirSync(path.join(dir(id), "brand"), { recursive: true });
      fs.writeFileSync(path.join(dir(id), "brand", "logo.js"), bytes, { flag: "wx" });
    }
  }
  for (const f of sceneEntries(dst)) fs.rmSync(path.join(dst, f), { recursive: true, force: true });
  for (const f of fs.readdirSync(src)) fs.cpSync(path.join(src, f), path.join(dst, f), { recursive: true });
  v.current = n;
  writeJSON(vfile(id), v);
}

export function regularFile(file: string) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  return !!stat && stat.isFile() && stat.nlink === 1 && stat.size > 0;
}

export function hasScene(id: string) {
  const scene = path.join(dir(id), "scene");
  return (
    !!fs.lstatSync(scene, { throwIfNoEntry: false })?.isDirectory() && regularFile(path.join(scene, "shotplan.js"))
  );
}
