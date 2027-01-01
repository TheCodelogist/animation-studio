import { lookChoices } from "../styles/lookChoices";

/** the longest video the app accepts, in seconds */
export const MAX_SECONDS = 3600;

export type Door = "idea" | "script";
export type ProjectOrigin = { pasted?: boolean; topic?: string; scriptSession?: unknown };

export function projectDoor({
  project,
  narration,
  script,
}: {
  project: ProjectOrigin & { title: string };
  narration: string;
  script?: string;
}): Door {
  if (project.pasted !== undefined) return project.pasted ? "script" : "idea";
  if (project.scriptSession) return "idea";
  // Older pastes defaulted both title and topic to the first 80 characters of line one.
  const firstLine = narration.trim().split("\n", 1)[0].slice(0, 80);
  return !project.topic || (!script && project.topic === project.title && project.title === firstLine)
    ? "script"
    : "idea";
}

const shared = ["Review & look", "Animation being built", "Edit & render"] as const;
const flows = {
  idea: ["Idea", "Script being written", ...shared],
  script: ["Your script", ...shared],
};
export type Phase = "create" | "writing" | "review" | "building" | "edit";

export function createFlow(door: Door, phase: Phase) {
  const steps = flows[door];
  const review = steps.length - shared.length;
  const indices = { create: 0, writing: 1, review, building: review + 1, edit: review + 2 };
  return { steps, at: indices[phase] };
}

export const soundStep = "Adding sound effects";

// A step marker starts a new activity. Its first update may arrive much later.
export function currentActivity(log: string[]) {
  const last = log.at(-1);
  return last?.startsWith("==") ? undefined : last;
}

export function stylePickerView(mode: "style" | "manual", style: string, preset?: { name: string; group: string }) {
  if (mode === "manual") return { kind: "manual", name: lookChoices.manual.title } as const;
  if (!style) return { kind: "auto", name: lookChoices.auto.title } as const;
  if (style === "custom") return { kind: "custom", name: lookChoices.custom.title } as const;
  return { kind: "preset", name: preset?.name ?? style, group: preset?.group } as const;
}

export type Brief = { style: string; setting: string; story: string };

export function briefSummary(brief: Brief) {
  const summary = (value: string) => value.trim().replace(/\s+/g, " ") || "Auto";
  return { style: summary(brief.style), setting: summary(brief.setting), story: summary(brief.story) };
}

// Ignore stale responses and preserve edits made while a suggestion was in flight.
export function mergeBrief(
  current: Brief,
  original: Brief,
  suggestion: Partial<Brief>,
  fields: readonly (keyof Brief)[],
) {
  const next = { ...current };
  for (const key of fields) {
    if (current[key] === original[key] && typeof suggestion[key] === "string") next[key] = suggestion[key];
  }
  return next;
}

type VideoFiles = { video: boolean; video4k?: boolean; videoStale?: boolean; video4kStale?: boolean };

export function freshVideos(has: VideoFiles) {
  return { video: has.video && !has.videoStale, video4k: !!has.video4k && !has.video4kStale };
}

export function videoFile(has: VideoFiles) {
  const { video, video4k } = freshVideos(has);
  if (video) return "output.mp4";
  if (video4k) return "output-4k.mp4";
}

export function previewSource(has: VideoFiles & { scene: boolean }) {
  return videoFile(has) ?? (has.scene ? "live" : "none");
}

// A manually edited direction follows the user. An untouched suggestion
// belongs to its old source and should never be saved under the new look.
export function changeBrief(brief: Brief, suggestedStyle: boolean, custom?: string) {
  return { ...brief, style: custom ?? (suggestedStyle ? "" : brief.style) };
}

// Setting and Story can echo a previous Remix selection. Keep any field the
// user has written or edited, including their approved narrative directions.
export type RemixSuggestions = Partial<Record<"setting" | "story", boolean>>;
export function clearRemixSuggestions(brief: Brief, generated: RemixSuggestions): Brief {
  return {
    ...brief,
    setting: generated.setting ? "" : brief.setting,
    story: generated.story ? "" : brief.story,
  };
}
