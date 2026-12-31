import styles from "../../../styles/styles.json";
import { normaliseLook, type LookProject } from "../styles/look";

type RenderProject = LookProject & { cinematic?: unknown; captions?: unknown };

// Only built-in looks can opt in. A saved style or Remix can change its base
// style's materials and post-processing, so it cannot inherit this permission.
export function cinematicAllowed(project: LookProject) {
  const look = normaliseLook(project);
  return look.source === "builtin" && styles.some((s) => s.id === look.style && s.cinematic === true);
}

export function submittedCinematic(project: LookProject, value: unknown) {
  if (typeof value !== "boolean") throw new Error("Cinematic must be on or off.");
  if (value && !cinematicAllowed(project)) throw new Error("Cinematic is unavailable for this style.");
  return value;
}

// Use the same decision for the export page and its resume stamp. Keep the
// original caption-only stamp when off. Bump the version when the pass changes.
export function frameSettings(project: RenderProject) {
  const cinematic = project.cinematic === true && cinematicAllowed(project);
  const captions = JSON.stringify(project.captions ?? null);
  return { cinematic, cacheKey: cinematic ? captions + "|cinematic-v1" : captions };
}
