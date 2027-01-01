import fs from "node:fs";
import path from "node:path";
import { dir, getJob, listProjects, readJSON, type Project } from "@/lib/core/server";
import { videoState } from "@/lib/projects/steps";
import { recordTime } from "@/lib/projects/projectStore";
import { getVersions, hasScene } from "@/lib/scene/sceneVersions";
import { createProject } from "@/lib/projects/createProject";

// the Animations grid: each project plus what its card shows (status, lines, duration, last change, preview)
const card = (p: Project) => {
  const d = dir(p.id),
    has = (f: string) => fs.existsSync(path.join(d, f));
  const narration = has("narration.txt") ? fs.readFileSync(path.join(d, "narration.txt"), "utf8") : "";
  const words = readJSON<{ end: number }[]>(path.join(d, "words.json"), []);
  const updated = Math.max(
    recordTime(p.id),
    ...["narration.txt", "output.mp4", "versions.json", "edit/camera.json"]
      .filter(has)
      .map((f) => fs.statSync(path.join(d, f)).mtimeMs),
  );
  const job = getJob(p.id);
  return {
    ...p,
    format: p.format ?? "shorts",
    narration: narration.slice(0, 2000),
    lines: narration.split("\n").filter((l) => l.trim()).length,
    duration: words.at(-1)?.end ?? 0,
    updated: new Date(updated).toISOString(),
    ...videoState(p),
    scene: hasScene(p.id),
    sourceVersion: getVersions(p.id).current,
    running: job?.status === "running" ? job.step || "Working" : null,
  };
};

// with ?samples: the ready-made animations, else the user's own;
// without ?page: every card (Create page). With ?page: one page of the Animations grid, searched, filtered and
// sorted on the server (q = title or narration, format = all|shorts|long, order = updated|created|oldest|name, per <= 48)
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams,
    samples = u.has("samples"),
    cards = listProjects()
      .filter((p) => !!p.sample === samples)
      .map(card);
  const q = (u.get("q") ?? "").trim().toLowerCase(),
    fmt = u.get("format") ?? "all",
    order = u.get("order") ?? "updated";
  const per = Math.max(1, Math.min(48, Number(u.get("per")) || 12));
  const hits = cards.filter(
    (c) =>
      (fmt === "all" || c.format === fmt) &&
      (!q || c.title.toLowerCase().includes(q) || c.narration.toLowerCase().includes(q)),
  );
  const by: Record<string, (a: (typeof cards)[number], b: (typeof cards)[number]) => number> = {
    updated: (a, b) => b.updated.localeCompare(a.updated),
    created: (a, b) => b.created.localeCompare(a.created),
    oldest: (a, b) => a.created.localeCompare(b.created),
    name: (a, b) => a.title.localeCompare(b.title),
  };
  hits.sort(by[order] ?? by.updated);
  const pages = Math.max(1, Math.ceil(hits.length / per)),
    page = Math.max(1, Math.min(pages, Number(u.get("page")) || 1));
  return Response.json({
    items: hits.slice((page - 1) * per, page * per).map(({ narration: _n, ...c }) => c),
    page,
    pages,
    matches: hits.length,
    total: cards.length,
    counts: {
      all: cards.length,
      shorts: cards.filter((c) => c.format === "shorts").length,
      long: cards.filter((c) => c.format === "long").length,
    },
  });
}

export async function POST(req: Request) {
  try {
    return Response.json(createProject(await req.json()));
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 400 });
  }
}
