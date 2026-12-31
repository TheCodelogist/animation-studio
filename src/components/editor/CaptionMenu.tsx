"use client";
// The scene page applies saved caption settings to preview and export without a rebuild.
import { useEffect, useRef, useState } from "react";
import { Captions } from "lucide-react";

import {
  captionSizes,
  isCaptionSize,
  captionFamilies,
  defaultCaptionFont,
  defaultCaptions as CAPTION_DEFAULT,
  isCaptionFont,
  type CaptionFont,
  type Captions as CaptionStyle,
} from "@/lib/styles/lookProfile";
export { CAPTION_DEFAULT, type CaptionStyle };
const POS = [
  ["top", "Top"],
  ["middle", "Middle"],
  ["lower", "Lower (Reels-safe)"],
  ["bottom", "Bottom (Reels text covers it)"],
] as const;
const COLORS = [
  ["#fefdfc", "White"],
  ["#ffd60a", "Yellow"],
  ["#ff9f1c", "Orange"],
  ["#5ee6ff", "Cyan"],
  ["#7dff7a", "Green"],
  ["#ff6b9a", "Pink"],
] as const;

export function CaptionMenu({
  value,
  onChange,
  disabled,
}: {
  disabled?: boolean;
  value?: CaptionStyle;
  onChange: (c: CaptionStyle) => void;
}) {
  const c = { ...CAPTION_DEFAULT, ...value },
    [open, setOpen] = useState(false),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("mousedown", away);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener("mousedown", away);
      removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        disabled={disabled}
        className={`btn ${c.on ? "" : "opacity-70"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title="Caption visibility, font, size, position and colour"
      >
        <Captions className="h-4 w-4" />
        Captions{c.on ? "" : " · off"}
      </button>
      {open && !disabled && (
        <div
          role="dialog"
          aria-label="Captions"
          className="absolute right-0 top-full z-50 mt-1 max-h-[55vh] w-64 overflow-y-auto max-lg:fixed max-lg:inset-0 max-lg:m-auto max-lg:h-fit max-lg:max-h-[80dvh] space-y-3 rounded-lg border border-border bg-card p-3 text-xs shadow-xl"
        >
          <CaptionControls value={c} onChange={onChange} />
          <p className="text-[11px] text-muted-foreground">
            Applies to the preview and the next render. The black outline stays for readability.
          </p>
        </div>
      )}
    </div>
  );
}

export function CaptionControls({
  value: c,
  inheritedFont,
  onChange,
}: {
  value: CaptionStyle;
  inheritedFont?: CaptionFont;
  onChange: (c: CaptionStyle) => void;
}) {
  const set = (x: Partial<CaptionStyle>) => onChange({ ...c, ...x });
  return (
    <div className="space-y-3">
      <label className="flex items-center justify-between font-medium">
        Show captions
        <input type="checkbox" className="h-4 w-4" checked={c.on} onChange={(e) => set({ on: e.target.checked })} />
      </label>
      <fieldset disabled={!c.on} className="space-y-3 disabled:opacity-40">
        <label className="block space-y-1">
          <span className="text-muted-foreground">Caption font</span>
          <select
            className="field w-full"
            value={isCaptionFont(c.font) ? c.font : (inheritedFont ?? defaultCaptionFont)}
            onChange={(e) => {
              if (isCaptionFont(e.target.value)) set({ font: e.target.value });
            }}
          >
            {captionFamilies.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          {inheritedFont && !c.font && (
            <span className="block text-muted-foreground">
              Captions use the first supported font from your selection, or Arial Black. Choose a font here to override
              it.
            </span>
          )}
        </label>
        <label className="block space-y-1">
          <span className="text-muted-foreground">Size</span>
          <select
            aria-label="Size"
            className="field w-full"
            value={isCaptionSize(c.size) ? c.size : "Medium"}
            onChange={(e) => {
              if (isCaptionSize(e.target.value)) set({ size: e.target.value });
            }}
          >
            {Object.keys(captionSizes).map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <div className="space-y-1">
          <div className="text-muted-foreground">Position</div>
          <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Caption position">
            {POS.map(([k, t]) => (
              <button
                type="button"
                key={k}
                role="radio"
                aria-checked={c.pos === k}
                onClick={() => set({ pos: k })}
                className={`rounded-md border px-2 py-1 ${c.pos === k ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-muted-foreground">Colour</div>
          <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Caption colour">
            {COLORS.map(([hex, t]) => (
              <button
                type="button"
                key={hex}
                role="radio"
                aria-checked={c.color === hex}
                title={t}
                aria-label={t}
                onClick={() => set({ color: hex })}
                className={`h-6 w-6 rounded-full border-2 ${c.color === hex ? "border-primary ring-2 ring-primary/30" : "border-black/60"}`}
                style={{ background: hex }}
              />
            ))}
            <label
              title="Any colour"
              className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-full border-2 border-dashed border-border"
            >
              <input
                type="color"
                aria-label="Any colour"
                className="absolute -inset-2 h-10 w-10 cursor-pointer"
                value={c.color}
                onChange={(e) => set({ color: e.target.value })}
              />
            </label>
          </div>
        </div>
      </fieldset>
    </div>
  );
}
