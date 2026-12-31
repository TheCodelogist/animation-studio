// The review screen's two agent helpers: the animation brief suggestion and change-the-script-by-prompt.
import fs from "node:fs";
import path from "node:path";
import { dir, type Project } from "../core/server";
import { agentCall } from "../agents/agents";
import { lookBrief } from "../styles/lookBrief";
import { generationLook } from "../scene/sceneLook";
import { findStyle } from "../styles/styles";
import { brandContext, brandKit } from "../core/brand";

const BRIEF = {
  type: "object",
  properties: { style: { type: "string" }, setting: { type: "string" }, story: { type: "string" } },
  required: ["style", "setting", "story"],
};
const narration = (p: Project) => {
  const f = path.join(dir(p.id), "narration.txt");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
};

export async function suggestBrief(p: Project, field: "style" | "setting" | "story" | null, current?: string) {
  const { detailed } = lookBrief(generationLook(p), brandKit().colors);
  const preset = findStyle(p.style); // the style picked on the review screen, even before it is saved
  const r = await agentCall<Partial<Record<"style" | "setting" | "story", string>>>("animation", {
    what: "helper:brief",
    cwd: dir(p.id),
    tools: "",
    schema: BRIEF,
    prompt:
      `Suggest an animation brief for a three.js animation of this narration. Three short fields (each under 300 characters, plain words):\n` +
      (detailed ? detailed + "\n" : "") +
      (p.styleNotes && !p.suggestedStyle
        ? `The user's own look description. Reuse its characters and world in the setting: ${JSON.stringify(p.styleNotes)}\n`
        : "") +
      `- style: the look of every scene (palette, drawing style, lighting, motion)${preset ? ` - it must fit the chosen style "${preset.name}": ${preset.prompt}` : ""}\n` +
      `- setting: one recurring place, the characters and props every scene can reuse\n` +
      `- story: how the pictures unfold across the scenes and where the camera goes (cuts, push-ins, the bookend back to the first shot)\n` +
      (brandContext() ? `${brandContext()}\n` : "") +
      `Write in the language of the narration.\n\nNarration:\n${current ?? narration(p)}`,
  });
  const d = r.data ?? {};
  return field ? { [field]: d[field] ?? "" } : d;
}

const EDIT = {
  type: "object",
  properties: { narration: { type: "string" }, note: { type: "string" } },
  required: ["narration", "note"],
};
export async function editNarration(p: Project, instruction: string, current: string) {
  const r = await agentCall<{ narration: string; note: string }>("animation", {
    what: "helper:edit-narration",
    cwd: dir(p.id),
    tools: "",
    schema: EDIT,
    prompt:
      `Change this narration as asked, and only that. Keep one spoken sentence per line, the same language and plain words.\n` +
      `Request: ${instruction}\n\nNarration:\n${current || narration(p)}\n\nReturn the whole new narration and a one-line note of what changed.`,
  });
  return r.data ?? { narration: current, note: "No change." };
}
