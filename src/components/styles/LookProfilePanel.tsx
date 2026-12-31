"use client";

import { useEffect, useMemo, useState } from "react";
import { CaptionControls } from "@/components/editor/CaptionMenu";
import {
  categories,
  categoryKeys,
  effectiveCaptionFont,
  effectivePalette,
  isHex,
  validProfile,
  type CaptionFont,
  type Category,
  type LookProfile,
  type Swatch,
} from "@/lib/styles/lookProfile";
import { editedProfile, inheritance, type Inheritance, type Look } from "@/lib/styles/look";

export function useLookProfile(look: Look) {
  const stored = "profile" in look ? look.profile : undefined;
  const url = stored
    ? ""
    : look.source === "saved"
      ? "/api/styles?profile=" + encodeURIComponent(look.style)
      : look.source === "remix" && look.sourceVersion !== undefined
        ? `/api/projects/${encodeURIComponent(look.baseVideo)}/look-profile?version=${look.sourceVersion}`
        : "";
  const [result, setResult] = useState<{ url: string; profile?: LookProfile; failed?: boolean }>();
  const [retry, setRetry] = useState(0);
  const version = look.source === "remix" ? look.sourceVersion : undefined;
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const profile = await response.json();
        // A legacy or text-only saved style has no visual snapshot.
        if (profile === null && version === undefined) return undefined;
        if (!validProfile(profile) || (version !== undefined && profile.sourceVersion !== version)) throw new Error();
        return profile;
      })
      .then((profile) => {
        if (!controller.signal.aborted) setResult({ url, profile });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ url, failed: true });
      });
    return () => controller.abort();
  }, [url, version, retry]);
  const match = result?.url === url ? result : undefined;
  const status = !url ? null : !match ? (
    <p role="status" className="text-xs">
      Reading the look…
    </p>
  ) : match.failed ? (
    <p role="alert" className="text-xs text-destructive">
      Couldn’t load the selected look.{" "}
      <button
        type="button"
        className="underline"
        onClick={() => {
          setResult(undefined);
          setRetry(retry + 1);
        }}
      >
        Retry
      </button>
    </p>
  ) : null;
  const profile = stored ?? match?.profile;
  const edited = profile && look.source === "remix" ? editedProfile(look, profile) : profile;
  const reviewed = useMemo<Look>(() => {
    if (profile && look.source === "remix") return { ...look, profile, inherit: inheritance(look, profile) };
    if (profile && look.source === "saved") return { ...look, profile };
    return look;
  }, [look, profile]);
  return { status, profile, reviewed, ready: !status && (!edited || validProfile(edited)) };
}

function Palette({ colours }: { colours: Swatch[] }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {colours.map(({ hex, role }, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          <span
            className="h-4 w-4 rounded border border-border"
            style={{ backgroundColor: isHex(hex) ? hex : undefined }}
          />
          {role} {hex}
        </span>
      ))}
    </span>
  );
}

function summary(p: LookProfile, key: Category, captionFont = effectiveCaptionFont(p.captions, p.fonts)) {
  switch (key) {
    case "characters":
      return p.characters.map((c) => [c.name, c.description, c.helper].filter(Boolean).join(" · ")).join("\n");
    case "fonts":
      return p.fonts.map((f) => [f.family, f.weight].filter(Boolean).join(" · ")).join(", ");
    case "colours":
      return p.colours.length ? <Palette colours={p.colours} /> : "";
    case "captions":
      return [p.captions.on ? "On" : "Off", captionFont, p.captions.pos, p.captions.color, p.captions.grouping].join(
        " · ",
      );
    default:
      return p[key];
  }
}

function Rows<T>({
  items,
  blank,
  limit,
  onChange,
  render,
}: {
  items: T[];
  blank: T;
  limit: number;
  onChange: (items: T[]) => void;
  render: (item: T, set: (patch: Partial<T>) => void) => React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div className="flex items-start gap-2" key={i}>
          <div className="min-w-0 flex-1 space-y-1">
            {render(item, (patch) => onChange(items.map((v, j) => (j === i ? { ...v, ...patch } : v))))}
          </div>
          <button type="button" className="btn" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            Remove
          </button>
        </div>
      ))}
      {items.length < limit && (
        <button type="button" className="btn" onClick={() => onChange([...items, blank])}>
          Add
        </button>
      )}
    </div>
  );
}

function editor(p: LookProfile, key: Category, captionFont: CaptionFont, change: (p: LookProfile) => void) {
  const input = (title: string, value: string, update: (v: string) => void, maxLength = 100) => (
    <input
      className="field"
      aria-label={title}
      placeholder={title}
      maxLength={maxLength}
      value={value}
      onChange={(e) => update(e.target.value)}
    />
  );
  switch (key) {
    case "characters":
      return (
        <Rows
          items={p.characters}
          blank={{ name: "", helper: "", description: "" }}
          limit={16}
          onChange={(characters) => change({ ...p, characters })}
          render={(c, set) => (
            <>
              {input("Name", c.name, (name) => set({ name }))}
              <textarea
                rows={2}
                className="field resize-y"
                aria-label="Appearance and clothing"
                placeholder="Appearance and clothing"
                maxLength={600}
                value={c.description}
                onChange={(e) => set({ description: e.target.value })}
              />
              {input("Character helper", c.helper, (helper) => set({ helper }))}
            </>
          )}
        />
      );
    case "fonts":
      return (
        <Rows
          items={p.fonts}
          blank={{ family: "", weight: "" }}
          limit={16}
          onChange={(fonts) => change({ ...p, fonts })}
          render={(f, set) => (
            <>
              {input("Font family", f.family, (family) => set({ family }))}
              {input("Weight", f.weight, (weight) => set({ weight }))}
            </>
          )}
        />
      );
    case "colours":
      return (
        <Rows
          items={p.colours}
          blank={{ hex: "#ffffff", role: "" }}
          limit={24}
          onChange={(colours) => change({ ...p, colours })}
          render={(c, set) => (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Choose colour"
                  value={isHex(c.hex) ? c.hex : "#000000"}
                  onChange={(e) => set({ hex: e.target.value })}
                />
                {input("Hex colour", c.hex, (hex) => set({ hex }), 7)}
              </div>
              {!isHex(c.hex) && (
                <p role="alert" className="text-destructive">
                  Use six hex digits, for example #336699.
                </p>
              )}
              {input("Colour role", c.role, (role) => set({ role }))}
            </>
          )}
        />
      );
    case "captions":
      return (
        <div className="space-y-2">
          <CaptionControls
            value={p.captions}
            inheritedFont={captionFont}
            onChange={(c) => change({ ...p, captions: { ...p.captions, ...c } })}
          />
          <label className="block">
            Word grouping
            {input(
              "Word grouping",
              p.captions.grouping,
              (grouping) => change({ ...p, captions: { ...p.captions, grouping } }),
              300,
            )}
          </label>
        </div>
      );
    default:
      return (
        <textarea
          className="field resize-y"
          rows={3}
          aria-label={categories[key]}
          maxLength={1500}
          placeholder={
            key === "camera"
              ? "Describe framing, movement and transitions"
              : "Describe the sets, props and reusable helpers"
          }
          value={p[key]}
          onChange={(e) => change({ ...p, [key]: e.target.value })}
        />
      );
  }
}

export function LookProfilePanel({
  profile,
  onChange,
  brand,
  selection,
}: {
  profile: LookProfile;
  onChange: (p: LookProfile, key: Category) => void;
  brand?: Swatch[];
  selection?: {
    flags: Inheritance;
    toggle: (key: Category) => void;
    all: (enabled: boolean) => void;
    original: LookProfile;
    edited: (key: Category) => boolean;
    reset: (key: Category) => void;
  };
}) {
  const [open, setOpen] = useState<Category>();
  const captionFont = effectiveCaptionFont(profile.captions, selection && !selection.flags.fonts ? [] : profile.fonts);
  const palette = effectivePalette(
    selection && !selection.flags.colours ? { ...profile, colours: [] } : profile,
    brand,
  );
  return (
    <section className="space-y-2 rounded-lg border border-border p-3 text-xs">
      {selection ? (
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-sm font-semibold">What should carry over?</h3>
          <button type="button" className="btn" onClick={() => selection.all(true)}>
            All
          </button>
          <button type="button" className="btn" onClick={() => selection.all(false)}>
            Clear
          </button>
        </div>
      ) : (
        <h3 className="font-semibold text-sm">Reusable look · Version {profile.sourceVersion}</h3>
      )}
      <p className="text-muted-foreground">
        {profile.partial && "Some scene details could not be read. "}
        Code analysis can miss procedural details. Edits apply to the new video only.
      </p>
      <div className="divide-y divide-border">
        {categoryKeys.map((key) => (
          <div key={key} className="space-y-2 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 font-semibold">
                {selection && (
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={selection.flags[key]}
                    onChange={() => selection.toggle(key)}
                  />
                )}
                {categories[key]}
              </label>
              <span className="text-muted-foreground">
                {selection?.edited(key) ? "Edited" : profile.confidence[key]}
              </span>
              <button
                type="button"
                aria-expanded={open === key}
                aria-label={`${open === key ? "Done editing" : "Edit"} ${categories[key]}`}
                className="ml-auto py-1 font-medium text-primary"
                onClick={() => setOpen(open === key ? undefined : key)}
              >
                {open === key ? "Done" : "Edit"}
              </button>
            </div>
            <div
              className={`whitespace-pre-wrap break-words ${selection && !selection.flags[key] ? "text-muted-foreground" : ""}`}
            >
              {summary(profile, key, captionFont) || "Add details with Edit."}
            </div>
            {open === key && (
              <>
                {selection && !selection.flags[key] && <p>Editing will select this category.</p>}
                {selection?.edited(key) && (
                  <div className="space-y-1 rounded bg-muted/50 p-2">
                    <p className="font-medium">Original · {profile.confidence[key]}</p>
                    <div className="whitespace-pre-wrap break-words">
                      {summary(selection.original, key) || "No details found."}
                    </div>
                    <button type="button" className="font-medium text-primary" onClick={() => selection.reset(key)}>
                      Reset to original
                    </button>
                  </div>
                )}
                {editor(profile, key, captionFont, (next) => onChange(next, key))}
              </>
            )}
          </div>
        ))}
      </div>
      {brand && (
        <div className="space-y-1 border-t border-border pt-2">
          <strong>Effective palette</strong>
          {!!brand.length && " · Brand colours take priority"}
          {palette.length ? <Palette colours={palette} /> : <p>Follows your style notes.</p>}
        </div>
      )}
      {!validProfile(profile) && (
        <p role="alert" className="text-destructive">
          Check the colour values before continuing.
        </p>
      )}
    </section>
  );
}
