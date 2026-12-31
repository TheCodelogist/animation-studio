import { validProfile, type LookProfile } from "@/lib/styles/lookProfile";
// Styles: the general ones (styles/styles.json) and the saved ones (data/app.db).
// GET the picker list (saved styles first) | ?gallery=1 a page of cards | ?profile=co1 a saved style's measured look
// POST add or change one {id?, name, base, prompt, video?, refresh?}. Only creation and explicit refresh freeze a scene.
// There is no delete: videos may be built on a style.
import path from "node:path";
import { savedStyle, findStyle, styles } from "@/lib/styles/styles";
import { finishedScene, freezeScene } from "@/lib/scene/sceneLook";
import { hasScene } from "@/lib/scene/sceneVersions";
import {
  getSavedStyle,
  listSavedStyles,
  saveStyle,
  saveStyleSnapshot,
  styleCopyDir,
  type SavedStyle,
} from "@/lib/core/db";
import { getJob, getProject, readJSON } from "@/lib/core/server";
import { previewSource } from "@/lib/projects/createFlow";
import { videoPreview } from "@/lib/projects/videoPreview";
import { styleGallery, type GalleryPage } from "@/lib/styles/styleGallery";
import { isSavedStyle } from "@/lib/styles/look";

function videoTitle({ id, video }: SavedStyle) {
  if (!video) return null;
  const look = readJSON<{ version?: number; videoTitle?: string }>(path.join(styleCopyDir(id), "look.json"), {});
  // Older snapshots have no manifest.
  if ((look?.version === 1 || look?.version === 2) && typeof look.videoTitle === "string") return look.videoTitle;
  return getProject(video)?.title ?? null;
}

export async function GET(req: Request) {
  const own = listSavedStyles();
  const u = new URL(req.url).searchParams;
  if (u.has("profile")) {
    const style = own.find((c) => "my" + c.id === u.get("profile"));
    if (!style) return Response.json({ error: "Style unavailable." }, { status: 404 });
    const manifest = readJSON<{ version?: number; profile?: LookProfile }>(
      path.join(styleCopyDir(style.id), "look.json"),
      {},
    );
    const profile = manifest?.version === 2 && validProfile(manifest.profile) ? manifest.profile : null;
    return Response.json(profile, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (u.has("gallery")) {
    const gallery: GalleryPage = styleGallery(
      styles(),
      own.map((c) => ({ ...c, videoTitle: videoTitle(c) })),
      u,
    );
    if (u.get("source") === "saved") {
      const sources = new Map(own.map((c) => ["my" + c.id, c.video]));
      for (const entry of gallery.items) {
        const id = sources.get(entry.id);
        const project = id && /^[a-z0-9-]+$/.test(id) ? getProject(id) : null;
        if (!project || project.id !== id || !finishedScene(project.id)) continue;
        const preview = videoPreview(project);
        if (previewSource(preview) !== "none") entry.preview = preview;
      }
    }
    return Response.json(gallery, { headers: { "Cache-Control": "private, no-store" } });
  }
  return Response.json(
    [...own.map((c) => savedStyle(c)), ...styles()].map(({ id, name, group }) => ({ id, name, group })),
  );
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const invalid = (error: string) => Response.json({ error }, { status: 400 });
  try {
    const id = b.id ? Number(String(b.id).replace(/^my/, "")) : undefined;
    const existing = id ? getSavedStyle(id) : null;
    if (id !== undefined && !existing) return invalid("No such style.");

    // Older clients echo the whole style on edit, including its video. Ignore that field.
    const video = existing ? (b.refresh === true ? existing.video : null) : b.video;
    if (existing && b.refresh === true && (!video || (b.video && b.video !== video)))
      return invalid("Refresh requires the original video.");
    const source = video ? getProject(String(video)) : null;
    if (video && (!source || source.id !== video)) return invalid("That video is unavailable.");
    if (source && (!hasScene(source.id) || getJob(source.id)?.status === "running"))
      return invalid("Wait until the video has a finished scene and no running job.");

    // A saved style already resolves its general base. Never chain one snapshot to another.
    const style = source && !existing ? findStyle(source.style) : undefined;
    const inherited = style && isSavedStyle(style.id) ? style.base : style?.id;
    const base = String(b.base ?? existing?.base ?? inherited ?? "");
    if (base && base !== existing?.base && !styles().some((s) => s.id === base))
      return invalid("Pick a general style from the list.");
    const fields = {
      id,
      name: String(b.name ?? existing?.name ?? ""),
      base,
      prompt: existing
        ? String(b.prompt ?? existing.prompt)
        : String(b.prompt ?? "").trim() || source?.styleNotes || "",
      video: source?.id,
    };
    const saved = source ? saveStyleSnapshot(fields, (dest) => freezeScene(source, dest)) : saveStyle(fields);
    return Response.json({ id: `my${saved}` });
  } catch (error) {
    return invalid(error instanceof Error && !("code" in error) ? error.message : "Could not save the style.");
  }
}
