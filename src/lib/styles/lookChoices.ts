import { submittedLook, type Look } from "./look";
import { MAX_REFERENCES } from "../projects/referenceImages";

export const lookChoices = {
  auto: {
    title: "Auto",
    description: "The AI suggests a look from your script.",
    note: "Review the suggested colours, lighting and motion in the brief. You can edit them before the AI builds your scenes.",
  },
  builtin: {
    title: "Built-in style",
    description: "Pick a ready-made look. The AI builds every scene in it.",
    note: "Open a style to see it up close and watch examples. Your script sets the action.",
  },
  saved: {
    title: "My saved styles",
    description: "Looks you saved from your own finished videos.",
    note: "The AI uses the saved copy. Later changes to the original video won’t change your style.",
  },
  remix: {
    title: "From one of my videos",
    description: "Remix: reuse the look of a video you made. Your new script decides the story.",
    note: "Choose a video, then review and edit which details carry over. Your new script determines the story and timing.",
  },
  custom: {
    title: "Custom",
    description: "Describe the look yourself and add reference images. The AI builds the scenes from your description.",
    note: "Write a description to guide every scene, or add images or a short video and let the AI describe their look and characters. Your script decides what happens.",
  },
  manual: {
    title: "Build it myself",
    description:
      "Start from an empty scene and build it shot by shot in the editor with the agent. Nothing is generated now.",
    note: "After review, you’ll open an empty scene. Tell the agent what to add for the first shot, then build the next one when you’re ready.",
  },
} as const satisfies Record<Look["source"], { title: string; description: string; note: string }>;

export function lookName(look: Look, name?: string) {
  if ("style" in look) return name || look.style;
  if (look.source === "remix") return `Remix of ${name || look.baseVideo}`;
  return lookChoices[look.source].title;
}

export function canUseLook(look: Look | undefined, notes: string, referenceCount: number, available = true) {
  if (!look || !available || referenceCount > MAX_REFERENCES) return false;
  if (look.source === "custom" && !notes.trim()) return false;
  if ("style" in look && !look.style.trim()) return false;
  // Use the same version, profile and exclusive-source checks as submission.
  try {
    submittedLook({ look });
    return true;
  } catch {
    return false;
  }
}

export function videoDuration(duration: number | undefined, estimate: number) {
  const seconds = Math.round(duration || estimate);
  return `${duration ? "" : "~"}${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
