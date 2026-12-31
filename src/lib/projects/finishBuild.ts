import { soundStep } from "./createFlow";
import { makePoster } from "../scene/render";
import { saveProject, type Project } from "../core/server";
import { makeSfx, needsEffects, NoMatchingEffects } from "../sound/sfx";

// The build saves the scene before this optional step. A resumed job must
// check the stage from before the voice step overwrote it.
export async function finishBuild(
  project: Project,
  base: string,
  initialStage: Project["stage"],
  log: (message: string) => void,
  step: (message: string) => void,
  services = { saveProject, makePoster, needsEffects, makeSfx },
) {
  const { id } = project;
  project.stage = "scene";
  services.saveProject(project);
  await services.makePoster(id, base).catch(() => {});

  if (initialStage === "scene" || initialStage === "render" || initialStage === "done") return;
  try {
    if (!services.needsEffects(id)) return;
    step(soundStep);
    // Keep the build on one step and never ask an agent to infer missing cues.
    const quiet = () => {};
    await services.makeSfx(id, "procedural", quiet, quiet, "", false, undefined, { cuesOnly: true });
    log("Added local sound effects.");
  } catch (error) {
    const reason = error instanceof NoMatchingEffects ? "no matching sounds" : "local sound planning failed";
    try {
      log(`Automatic sound effects skipped: ${reason}.`);
    } catch {
      /* The job log may itself be unavailable. */
    }
  }
}
