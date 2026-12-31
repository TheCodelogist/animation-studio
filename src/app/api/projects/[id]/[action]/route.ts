// One address per video and action: /api/projects/<id>/<action>. What each action does is in reads.ts, steps.ts and changes.ts;
// here are the checks they share.
import { dir, getJob, getProject, isReviewRounds, stopJob } from "@/lib/core/server";
import { stepProblem } from "@/lib/projects/steps";
import { resolveLook } from "@/lib/scene/sceneLook";
import { normaliseLook } from "@/lib/styles/look";
import { changes } from "./changes";
import { lookProfile, reads } from "./reads";
import { err, LOCAL } from "./respond";
import { steps } from "./steps";

type Ctx = { params: Promise<{ id: string; action: string }> };
const find = <T>(handlers: Record<string, T>, action: string) =>
  Object.hasOwn(handlers, action) ? handlers[action] : undefined;

export async function GET(req: Request, { params }: Ctx) {
  const { id, action } = await params;
  if (action === "look-profile") return lookProfile(req, id);
  const p = getProject(id);
  if (!p) return err("project not found", 404);
  const read = find(reads, action);
  return read ? read(p, id) : err("unknown action", 404);
}

// Helpers run inline instead of creating a progress job. Avoid overlapping a
// second invocation or a scene job while the helper is recording usage.
const HELPERS = ["brief", "reading", "music-suggest", "edit-script"];
const helping = new Set<string>();

export async function POST(req: Request, { params }: Ctx) {
  const { id, action } = await params;
  const body = await req.json().catch(() => null);
  const p = getProject(id);
  if (!p) return err("project not found", 404);
  if (action === "stop") return Response.json({ stopping: stopJob(id) });
  const step = find(steps, action);
  if (!step) return err("unknown action", 404);
  if (!body || typeof body !== "object" || Array.isArray(body)) return err("Invalid project request.");
  if (getJob(id)?.status === "running") return err("Wait for the current job to finish.", 409);
  if (helping.has(id)) return err("Wait for the agent suggestion to finish.", 409);
  const helper = HELPERS.includes(action);
  if (helper) helping.add(id);
  try {
    if (action === "build" && body.reviewRounds !== undefined && !isReviewRounds(body.reviewRounds))
      return err("Scene review rounds must be 1 or 2.");
    if (action === "build" || action === "scene") Object.assign(p, resolveLook(p, normaliseLook(p)));
    const problem = stepProblem(p, action, body);
    if (problem) return err(problem);
    return await step({ id, p, body, base: LOCAL, d: dir(id) });
  } catch (e) {
    return err(e);
  } finally {
    if (helper) helping.delete(id);
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const b = await req.json().catch(() => null);
  const { id, action } = await params;
  const p = getProject(id);
  if (!p) return err("project not found", 404);
  const change = find(changes, action);
  if (!change) return err("unknown action", 404);
  if (getJob(id)?.status === "running") return err("Wait for the current job to finish.", 409);
  if (!b || typeof b !== "object" || Array.isArray(b)) return err("Invalid project request.");
  try {
    return change(p, id, b);
  } catch (e) {
    return err(e);
  }
}
