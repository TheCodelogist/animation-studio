// PUT: what the user edits by hand. Saved at once, without a job.
import fs from "node:fs";
import path from "node:path";
import { applyLookCaptions, dir, editProjectCaptions, saveProject, writeJSON, type Project } from "@/lib/core/server";
import { listRefs, saveRefs } from "@/lib/projects/refs";
import { markChanged } from "@/lib/projects/steps";
import { resolveLook } from "@/lib/scene/sceneLook";
import { submittedLook } from "@/lib/styles/look";
import { err } from "./respond";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a request body: every handler checks the fields it uses
type Change = (p: Project, id: string, b: any) => Response;

const refs: Change = (_p, id, b) => {
  saveRefs(dir(id), b.refs, b.retain ?? null);
  return Response.json(listRefs(dir(id)));
};

const camera: Change = (_p, id, b) => {
  const shots = (b.shots ?? []).filter(
    (s: { from: number; to: number; pos?: unknown[] }) =>
      Number.isFinite(s.from) && Number.isFinite(s.to) && s.to > s.from && s.pos?.length === 3,
  );
  writeJSON(path.join(dir(id), "edit", "camera.json"), { version: 1, shots });
  markChanged(id, "camera");
  return Response.json({ ok: true });
};

const narration: Change = (_p, id, b) => {
  const file = path.join(dir(id), "narration.txt"),
    before = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (typeof b.text !== "string" || !b.text.trim()) return err("Write some narration before saving.");
  if (before !== b.text) {
    if (b.previous !== undefined && b.previous !== before)
      return err("The script changed elsewhere. Copy your edits before reloading.", 409);
    fs.writeFileSync(file, b.text);
    markChanged(id, "narration");
  }
  return Response.json({ ok: true });
};

const project: Change = (p, _id, b) => {
  const captions = p.captions;
  if (["look", "style", "manual", "baseVideo"].some((key) => key in b)) {
    Object.assign(p, resolveLook(p, submittedLook(b)));
    applyLookCaptions(p);
  }
  if (typeof b.styleNotes === "string") p.suggestedStyle = b.suggestedStyle === true;
  for (const k of ["title", "notes", "styleNotes", "editNotes", "setting"] as const)
    if (typeof b[k] === "string") p[k] = b[k];
  if (p.look?.source !== "remix") delete p.remixSuggestions;
  else if (typeof b.setting === "string" || typeof b.editNotes === "string") {
    p.remixSuggestions = {
      setting: typeof b.setting === "string" ? b.remixSuggestions?.setting === true : p.remixSuggestions?.setting,
      story: typeof b.editNotes === "string" ? b.remixSuggestions?.story === true : p.remixSuggestions?.story,
    };
  }
  if (b.captions !== undefined) editProjectCaptions(p, b.captions);
  if (JSON.stringify(captions) !== JSON.stringify(p.captions)) p.stale = { ...p.stale, video: true, video4k: true };
  saveProject(p);
  return Response.json(p);
};

export const changes: Record<string, Change> = { refs, camera, narration, project };
