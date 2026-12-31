// File cleanup overview: what every video could free.
import { getJob, listProjects } from "@/lib/core/server";
import { cleanupPlan } from "@/lib/scene/render";

const overview = () => {
  const videos = listProjects()
    .map((p) => {
      const items = cleanupPlan(p.id).items.map(({ key, bytes }) => ({ key, bytes }));
      return {
        id: p.id,
        title: p.title,
        format: p.format ?? "shorts",
        running: getJob(p.id)?.status === "running",
        freeable: items.reduce((s, i) => s + i.bytes, 0),
        items,
      };
    })
    .sort((a, b) => b.freeable - a.freeable);
  return {
    videos,
    freeable: videos.reduce((s, v) => s + v.freeable, 0),
  };
};

const PER = 10;
// one page of the list (search and paging on the server); totals always cover every video
const page = (o: ReturnType<typeof overview>, url: URL) => {
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const per = Math.max(1, Math.min(50, Number(url.searchParams.get("per")) || PER));
  const hits = q ? o.videos.filter((v) => v.title.toLowerCase().includes(q)) : o.videos;
  const pages = Math.max(1, Math.ceil(hits.length / per)),
    p = Math.max(1, Math.min(pages, Number(url.searchParams.get("page")) || 1));
  return {
    videos: hits.slice((p - 1) * per, p * per),
    page: p,
    pages,
    matches: hits.length,
    count: o.videos.length,
    freeable: o.freeable,
    max: o.videos[0]?.freeable ?? 0,
  };
};

export async function GET(req: Request) {
  return Response.json(page(overview(), new URL(req.url)));
}
