import type { PreviewVideo } from "../projects/videoPreview";
import type { SavedStyle } from "../core/db";
import type { Style } from "./styles";
import { pageOf } from "../core/paging";
import { sentencesOf } from "../script/sentences";

export const MY_STYLES = "My saved styles";
const THEMED_PRESETS = "Themed presets";
type Saved = SavedStyle & { videoTitle?: string | null };

function galleryEntries(general: Style[], saved: Saved[]) {
  return [
    ...saved.map((c) => ({
      id: `my${c.id}`,
      name: c.name,
      videoTitle: c.videoTitle ?? null,
      group: MY_STYLES,
      saved: { base: c.base, prompt: c.prompt },
      description:
        c.prompt.trim() || general.find((s) => s.id === c.base)?.prompt.trim() || "Matches the saved animation.",
    })),
    ...general.map(({ id, name, group, prompt }) => ({
      id,
      name,
      group,
      saved: undefined,
      videoTitle: null,
      description: prompt.trim(),
    })),
  ];
}

export function styleBrief(general: Style[], saved: Saved[], id: string) {
  const entry = galleryEntries(general, saved).find((s) => s.id === id);
  return entry
    ? `\nWrite for this visual style: ${entry.name} — ${sentencesOf(entry.description)[0].slice(0, 200)}`
    : "";
}

export function styleGallery(general: Style[], saved: Saved[], params: URLSearchParams) {
  const source = params.get("source");
  const entries = galleryEntries(source === "saved" ? [] : general, source === "builtin" ? [] : saved);
  const groups = [
    ...new Set([
      "All",
      ...(!source ? [MY_STYLES] : []),
      ...(source === "saved" ? [] : [THEMED_PRESETS]),
      ...entries.map((s) => s.group),
    ]),
  ];
  const requested = params.get("group") || "All",
    q = params.get("q")?.trim().toLowerCase();
  // Accept old gallery queries while returning only the current labels.
  const group = requested === "Newgen" ? THEMED_PRESETS : requested.replace(/^Newgen · /, "");
  const hits = entries.filter(
    (s) =>
      (group === "All" || (group === THEMED_PRESETS && s.id.startsWith("newgen-")) || s.group === group) &&
      (!q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.videoTitle?.toLowerCase().includes(q)),
  );
  const page = pageOf(hits, Number(params.get("page")), 24);
  return { ...page, groups, items: page.items.map((s) => ({ ...s, summary: sentencesOf(s.description)[0] })) };
}

type Gallery = ReturnType<typeof styleGallery>;
export type GalleryPage = Omit<Gallery, "items"> & {
  items: (Gallery["items"][number] & { preview?: PreviewVideo })[];
};
