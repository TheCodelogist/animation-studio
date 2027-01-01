import fs from "node:fs";
import path from "node:path";
import { videoState } from "./steps";
import { hasScene } from "../scene/sceneVersions";
import { dir, type Project } from "../core/server";

export function videoPreview(p: Project) {
  return {
    id: p.id,
    title: p.title,
    format: p.format ?? "shorts",
    ...videoState(p),
    scene: hasScene(p.id) && fs.existsSync(path.join(dir(p.id), "scene/index.html")),
  };
}

export type PreviewVideo = ReturnType<typeof videoPreview>;
