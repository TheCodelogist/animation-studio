import { Bookmark, Clapperboard, Film, Palette, PenLine, Sparkles } from "lucide-react";
import type { Look } from "@/lib/styles/look";
import { stylePreview } from "@/components/styles/StyleGallery";

export const lookIcons = {
  auto: Sparkles,
  builtin: Palette,
  saved: Bookmark,
  remix: Film,
  custom: PenLine,
  manual: Clapperboard,
};

export function LookIcon({ look }: { look: Look }) {
  const Icon = lookIcons[look.source];
  const still = "style" in look ? stylePreview(look.style) : null;
  return (
    <span
      aria-hidden
      className={`relative grid h-5 shrink-0 place-items-center overflow-hidden rounded ${still ? "w-8" : "w-5"}`}
    >
      <Icon size={15} />
      {still && (
        <img
          key={still}
          src={still}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}
