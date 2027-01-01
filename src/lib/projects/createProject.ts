import fs from "node:fs";
import path from "node:path";
import { applyLookCaptions, captionStyle, dir, frameOf, saveProject, slug, type Project } from "@/lib/core/server";
import { saveRefs } from "@/lib/projects/refs";
import { submittedLook } from "@/lib/styles/look";
import { resolveLook } from "@/lib/scene/sceneLook";
import { METHODS } from "@/lib/script/story";
import { MAX_SECONDS } from "@/lib/projects/createFlow";

export function createProject(b: Record<string, unknown>) {
  const seconds = Math.round(Number(b.seconds));
  const topic = String(b.topic ?? "").trim();
  let script = String(b.script ?? "");
  if (!script.trim()) script = "";
  if (!topic && !script) throw new Error("Write an idea or paste a script.");
  if (!(seconds >= 15 && seconds <= MAX_SECONDS)) throw new Error("Length must be between 15 s and 1 hour.");
  const title = String(b.title || topic || script.trim().split("\n")[0]).slice(0, 80);
  const id = slug(title);
  const selection = resolveLook({ id }, submittedLook(b));
  const p: Project = {
    id,
    title,
    topic: topic || title,
    pasted: !!script,
    ...selection,
    seconds,
    format: b.format === "long" ? "long" : "shorts",
    depth: b.depth === "thorough" || b.depth === "fast" ? b.depth : "lite",
    method: METHODS.some((m) => m.id === b.method) ? String(b.method) : "auto",
    notes: "",
    styleNotes: String(b.styleNotes ?? ""),
    setting: String(b.setting ?? ""),
    editNotes: String(b.editNotes ?? ""),
    ...(Number(b.wpm) >= 100 && Number(b.wpm) <= 250 ? { wpm: Number(b.wpm) } : {}),
    created: new Date().toISOString(),
    stage: script ? "script" : "new",
  };
  if (p.format === "long") p.captions = captionStyle(b.captions) ?? captionStyle({ pos: "bottom" });
  applyLookCaptions(p);
  saveRefs(dir(p.id), b.refs ?? []);
  fs.mkdirSync(dir(p.id), { recursive: true });
  if (script) fs.writeFileSync(path.join(dir(p.id), "narration.txt"), script);
  saveProject(p);
  return { ...p, frame: frameOf(p) };
}
