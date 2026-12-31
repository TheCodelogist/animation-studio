// Looks: what a new video takes from a style or from a finished video it builds on.
import fs from "node:fs";
import path from "node:path";
import { type Look, lookFields, normaliseLook, type Remix } from "../styles/look";
import { extractLook } from "../styles/lookExtract";
import { getVersions, hasScene, regularFile } from "./sceneVersions";
import { dir, getJob, getProject, type Project, ROOT, writeJSON } from "../core/server";
import { findStyle, styles } from "../styles/styles";

export function sceneProfile(source: Project, scene: string, sourceVersion: number) {
  return extractLook({
    scene,
    sourceVersion,
    captions: source.captions,
    project: dir(source.id),
    root: ROOT,
    styles: styles().map((s) => s.id),
  });
}

export function freezeScene(source: Project, destination: string) {
  exampleCopy(path.join(dir(source.id), "scene"), destination, { snapshot: true });
  if (!regularFile(path.join(destination, "shotplan.js"))) throw new Error("Could not copy the finished scene.");
  const poster = path.join(dir(source.id), "poster.jpg");
  if (regularFile(poster)) fs.copyFileSync(poster, path.join(destination, "poster.jpg"));
  const sceneVersion = getVersions(source.id).current;
  writeJSON(path.join(destination, "look.json"), {
    version: 2,
    videoTitle: source.title,
    sceneVersion,
    profile: sceneProfile(source, destination, sceneVersion),
  });
}

// Give the animator the selected example's scene code without granting access
// to the source video or the private saved-style directory.
export function exampleCopy(src: string, dst: string, { snapshot = false } = {}) {
  if (fs.realpathSync(src) !== src) throw new Error("Linked scene examples are not supported.");
  fs.cpSync(src, dst, {
    recursive: true,
    filter(file) {
      const name = path.basename(file);
      if (name.startsWith(".") || /^(?:data|words\.js)$/i.test(name)) return false;
      if (snapshot && /^(?:audio|node_modules|(?:words|narration|voice|timing|voice[-_.]?timing)\.m?js)$/i.test(name))
        return false;
      const stat = fs.lstatSync(file);
      return stat.isDirectory() || (stat.isFile() && stat.nlink === 1 && /\.m?js$/i.test(name));
    },
  });
  return dst;
}

type Target = Pick<Project, "id">;

export function finishedScene(id: string) {
  return hasScene(id) && getJob(id)?.status !== "running";
}

// Version folders are the editor's immutable undo history. Never fall back
// to a different scene when the requested version is missing.
export function remixScene(target: Target, look: Remix) {
  const id = look.baseVideo;
  const video = id !== target.id && /^[a-z0-9-]+$/.test(id) ? getProject(id) : null;
  if (!video || video.id !== id || !finishedScene(id))
    throw new Error("This video is unavailable. Choose a finished video.");
  return { ...versionedScene(video, look.sourceVersion), video };
}

export function versionedScene(video: Project, requested?: number) {
  const id = video.id,
    versions = getVersions(id);
  const sourceVersion = requested ?? versions.current;
  if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 0) throw new Error("Invalid source version.");
  const archived = path.join(dir(id), "versions", String(sourceVersion));
  const recorded = versions.list?.some((v) => v.n === sourceVersion);
  const hasCopy = recorded && regularFile(path.join(archived, "shotplan.js"));
  if (recorded && !hasCopy)
    throw new Error("The selected scene version is unavailable. Choose another version or video.");
  if (!hasCopy && sourceVersion !== versions.current)
    throw new Error("Source changed. Refresh to use the latest version or choose another video.");
  const scene = hasCopy ? archived : path.join(dir(id), "scene");
  if (fs.realpathSync(scene) !== scene) throw new Error("Linked scene folders are not supported.");
  return { title: video.title, sourceVersion, scene };
}

export function resolveLook(target: Target, look: Look, forGeneration = false) {
  if (look.source === "remix") {
    const { sourceVersion, video, scene } = remixScene(target, look);
    if (look.profile && sourceVersion !== look.profile.sourceVersion)
      throw new Error("Review this video version again.");
    // Older selections may have only a pinned ID.
    if (!look.profile && (forGeneration || look.inherit || look.overrides))
      return lookFields({
        ...look,
        sourceVersion,
        profile: sceneProfile(video, scene, sourceVersion),
      });
    return lookFields({ ...look, sourceVersion });
  }
  if ("style" in look) {
    const selected = findStyle(look.style);
    if (!selected || selected.id !== look.style) throw new Error("This style is unavailable. Choose another style.");
  }
  return lookFields(look);
}

export function generationLook(p: Project) {
  const resolved = resolveLook(p, normaliseLook(p), true);
  Object.assign(p, resolved);
  return resolved.look;
}
