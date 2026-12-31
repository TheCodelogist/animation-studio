import fs from "node:fs";
import path from "node:path";
import { hasScene } from "../scene/sceneVersions";
import { dir, type Project } from "../core/server";

export function videoPreview(p: Project) {
  const has = (file: string) => fs.existsSync(path.join(dir(p.id), file));
  return {
    id: p.id,
    title: p.title,
    format: p.format ?? "shorts",
    video: has("output.mp4"),
    video4k: has("output-4k.mp4"),
    scene: hasScene(p.id) && has("scene/index.html"),
  };
}

export type PreviewVideo = ReturnType<typeof videoPreview>;
