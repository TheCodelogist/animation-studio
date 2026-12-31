// GET: what the pages read about one video.
import fs from "node:fs";
import { cleanupPlan, makePoster, posterPath } from "@/lib/scene/render";
import { finishedScene, sceneProfile, versionedScene } from "@/lib/scene/sceneLook";
import { getJob, getProject, type Project } from "@/lib/core/server";
import { listFiles } from "@/lib/projects/files";
import { projectState } from "@/lib/projects/projectState";
import { downloadPackage } from "@/lib/projects/sourcePackage";
import { err, LOCAL } from "./respond";

type Read = (p: Project, id: string) => Response | Promise<Response>;

/** the look of a finished video, for Remix. Its own checks: a missing video is a choice that is gone, not a wrong address */
export function lookProfile(req: Request, id: string) {
  const source = /^[a-z0-9-]+$/.test(id) && getProject(id);
  if (!source || source.id !== id) return err("Video unavailable.", 404);
  if (!finishedScene(id)) return err("Choose a finished video.", 409);
  const version = new URL(req.url).searchParams.get("version");
  if (version !== null && !/^\d+$/.test(version)) return err("Invalid source version.");
  try {
    const { scene, sourceVersion } = versionedScene(source, version === null ? undefined : Number(version));
    return Response.json(sceneProfile(source, scene, sourceVersion), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return err("The selected scene version is unavailable.", 409);
  }
}

/** a still of the scene for the card (made once, again when the scene changed) */
const poster: Read = async (_p, id) => {
  const started = getJob(id)?.started;
  const idle = () => {
    const job = getJob(id);
    return job?.status !== "running" && job?.started === started;
  };
  try {
    const { file, fresh, hasScene } = posterPath(id);
    if (hasScene && !fresh && idle()) {
      if (fs.existsSync(file)) void makePoster(id, LOCAL, idle).catch(() => {});
      else await makePoster(id, LOCAL, idle);
    }
    return new Response(new Uint8Array(fs.readFileSync(file)), {
      headers: { "content-type": "image/jpeg", "cache-control": "no-cache" },
    });
  } catch (e) {
    return err(e, 404);
  }
};

export const reads: Record<string, Read> = {
  state: async (p, id) => Response.json(await projectState(p, id)),
  files: (_p, id) => Response.json(listFiles(id)),
  cleanup: (_p, id) => Response.json(cleanupPlan(id)),
  export: (p, id) => (p.id === id ? downloadPackage(p) : err("project not found", 404)),
  poster,
};
