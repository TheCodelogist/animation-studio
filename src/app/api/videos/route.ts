// A style gallery can show drafts. Remix only accepts finished scenes.
import { brandKit } from "@/lib/core/brand";
import { listSavedStyles } from "@/lib/core/db";
import { normaliseLook } from "@/lib/styles/look";
import { lookName } from "@/lib/styles/lookChoices";
import { videoPreview } from "@/lib/projects/videoPreview";
import { getProject, listProjects } from "@/lib/core/server";
import { finishedScene } from "@/lib/scene/sceneLook";
import { getVersions } from "@/lib/scene/sceneVersions";
import { styles } from "@/lib/styles/styles";
import { pageOf } from "@/lib/core/paging";

export async function GET(req: Request) {
  const u = new URL(req.url).searchParams,
    q = (u.get("q") ?? "").trim().toLowerCase();
  const style = u.get("style"),
    id = u.get("id");
  const selected = id && /^[a-z0-9-]+$/.test(id) ? getProject(id) : null;
  const projects = id ? (selected?.id === id ? [selected] : []) : listProjects();
  const all = projects.filter(
    (p) =>
      p.id !== u.get("exclude") &&
      (!q || p.title.toLowerCase().includes(q)) &&
      (style ? p.style === style : finishedScene(p.id)),
  );
  const { items, ...page } = pageOf(all, Number(u.get("page")), style ? 8 : 20);
  const names = new Map(styles().map((s) => [s.id, s.name]));
  for (const s of listSavedStyles()) names.set("my" + s.id, s.name);
  const list = items.map((p) => {
    const { current, list: versions } = getVersions(p.id);
    const look = normaliseLook(p);
    return {
      ...videoPreview(p),
      style: p.style,
      styleName: look.source === "remix" ? "Remix" : lookName(look, names.get(p.style)),
      sourceVersion: current,
      duration: versions?.find((v) => v.n === current)?.duration,
      seconds: p.seconds,
    };
  });
  return Response.json({ ...page, list, brandColors: id ? brandKit().colors : undefined });
}
