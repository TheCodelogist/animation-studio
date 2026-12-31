"use client";
// Shared by Create review and the editor's scene and voice rebuilds.
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Images, Loader2, Maximize2, RefreshCw, Sparkles } from "lucide-react";
import { readDraft, writeDraft } from "@/lib/browser/sessionDraft";
import {
  briefSummary,
  changeBrief,
  clearRemixSuggestions,
  mergeBrief,
  type Brief,
  type RemixSuggestions,
} from "@/lib/projects/createFlow";
import { lookChoices } from "@/lib/styles/lookChoices";
import { lookIcons } from "@/components/styles/LookIcon";
import { stylePreview } from "@/components/styles/StyleGallery";
import { StylePickerDialog, type CustomDraft } from "@/components/styles/StylePicker";
import { Lightbox } from "@/components/ui/Lightbox";
import { addImages, MAX_NOTES, MAX_REFERENCES, type ReferenceImage } from "@/lib/projects/referenceImages";
import { StyleReferences } from "@/components/styles/ReferenceImagesDialog";
import { LookProfilePanel, useLookProfile } from "@/components/styles/LookProfilePanel";
import { RemixPanel } from "@/components/styles/RemixPanel";
import { useLookDetails, videoLook } from "@/components/styles/RemixPicker";
import { reviewLook, sameLook, type Look, type LookProject as Selection } from "@/lib/styles/look";
import type { LookDraft } from "@/lib/styles/saveLook";

export type LookProject = Selection & {
  brandColors?: { role: string; hex: string }[];
  styleNotes?: string;
  suggestedStyle?: boolean;
  remixSuggestions?: RemixSuggestions;
  setting?: string;
  editNotes?: string;
  music?: { prompt?: string };
  format?: string;
};

const FIELDS = [
  [
    "style",
    "Style",
    "The look of every scene: palette, drawing style, lighting, motion.",
    "e.g. warm paper cut-out with soft shadows, muted terracotta and teal, gentle bouncy motion",
  ],
  [
    "setting",
    "Setting",
    "The world: a recurring place, characters and props every scene can reuse.",
    "e.g. a small kitchen at night, a sleepy dad in a robe, a white plastic kettle",
  ],
  [
    "story",
    "Story",
    "How the pictures unfold and where the camera goes. The narration still decides what each scene shows.",
    "e.g. open close on the boiling kettle, pull back to the kitchen, cut inside the base to the metal disc, end on the same first shot",
  ],
] as const;

export function LookPicker({
  agent,
  id,
  project,
  existingRefs,
  narration,
  onChange,
  compact = false,
}: {
  agent: string;
  id: string;
  project: LookProject;
  existingRefs: string[];
  narration?: string;
  onChange: (l: LookDraft | null) => void;
  compact?: boolean;
}) {
  const modeKey = `look-mode:${id}`;
  const [look, setLook] = useState<Look>(() => reviewLook(project, readDraft(modeKey)));
  const { view, checking, unavailable, video, brandColors, name: styleName } = useLookDetails(look, id);
  const Icon = lookIcons[look.source];
  const [suggestedStyle, setSuggestedStyle] = useState(!!project.suggestedStyle);
  const [remixSuggestions, setRemixSuggestions] = useState<RemixSuggestions>(project.remixSuggestions ?? {});
  const [keptNotes, setKeptNotes] = useState(false);
  const colors = brandColors ?? project.brandColors;
  useEffect(() => {
    if (look.source === "remix" && look.sourceVersion === undefined && video) setLook(videoLook(video));
  }, [look, video]);
  const [brief, setBrief] = useState<Brief>({
    style: project.styleNotes ?? "",
    setting: project.setting ?? "",
    story: project.editNotes ?? "",
  });
  const [suggesting, setSuggesting] = useState(false),
    [err, setErr] = useState("");
  const [refs, setRefs] = useState<ReferenceImage[] | null>(null);
  const overLimit = (refs ?? existingRefs).length > MAX_REFERENCES;
  const [referenceError, setReferenceError] = useState("");
  const [styleOpen, setStyleOpen] = useState(false),
    [briefOpen, setBriefOpen] = useState(false);
  const prefix = useId();
  const summary = briefSummary(brief);
  const { profile, status, reviewed, ready: profileReady } = useLookProfile(look);
  const ready =
    profileReady && !checking && !unavailable && !(look.source === "remix" && look.sourceVersion === undefined);
  useEffect(() => {
    onChange(
      !ready || suggesting || overLimit
        ? null
        : { look: reviewed, styleName, brief, refs, suggestedStyle, remixSuggestions },
    );
  }, [reviewed, styleName, brief, refs, suggestedStyle, remixSuggestions, ready, suggesting, overLimit, onChange]);

  // Invalidate pending fields independently when the user changes a direction.
  const pending = useRef<Partial<Record<keyof Brief, symbol>>>({});
  const suggest = async (field: keyof Brief | null, selected: Look = reviewed, starting = brief, initial = false) => {
    const fields = field
      ? [field]
      : FIELDS.map(([key]) => key).filter(
          (key) => !initial || key !== "style" || (selected.source !== "remix" && selected.source !== "custom"),
        );
    if (!fields.length) return;
    const request = Symbol();
    for (const key of fields) pending.current[key] = request;
    const active = () => fields.filter((key) => pending.current[key] === request);
    setSuggesting(true);
    setErr("");
    try {
      const r = await fetch(`/api/projects/${id}/brief`, {
        method: "POST",
        body: JSON.stringify({ field, look: selected, narration }),
      }).then((r) => r.json());
      if (r.error) throw new Error(r.error);
      const keys = active();
      if (keys.includes("style") && typeof r.style === "string") {
        setSuggestedStyle(true);
        setKeptNotes(false);
      }
      if (selected.source === "remix") {
        setRemixSuggestions((current) => ({
          ...current,
          ...(keys.includes("setting") && typeof r.setting === "string" && { setting: true }),
          ...(keys.includes("story") && typeof r.story === "string" && { story: true }),
        }));
      }
      setBrief((current) => mergeBrief(current, starting, r, keys));
    } catch (error) {
      if (active().length) setErr(error instanceof Error ? error.message : "Could not suggest a brief.");
    } finally {
      for (const key of active()) delete pending.current[key];
      setSuggesting(Object.keys(pending.current).length > 0);
    }
  };
  const editRemix = (next: Look) => {
    pending.current = {};
    setSuggesting(false);
    setErr("");
    setLook(next);
    setBrief((current) => clearRemixSuggestions(changeBrief(current, suggestedStyle), remixSuggestions));
    setRemixSuggestions({});
    setSuggestedStyle(false);
  };
  const initialized = useRef(false);
  useEffect(() => {
    if (!ready || initialized.current) return;
    initialized.current = true;
    if (!compact && look.source !== "manual" && !brief.style && !brief.setting && !brief.story)
      void suggest(null, reviewed, brief, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one suggestion, when the page is ready (initialized guards it)
  }, [ready]);

  const choose = (next: Look, custom?: CustomDraft) => {
    if (!custom && sameLook(next, look)) {
      if ("profile" in next && next.profile) setLook(next);
      return;
    }
    initialized.current = true;
    if (look.source === "remix" || next.source === "remix") pending.current = {};
    else delete pending.current.style;
    setSuggesting(Object.keys(pending.current).length > 0);
    setErr("");
    setLook(next);
    writeDraft(modeKey, next.source === "manual" ? "manual" : "style");
    const updated = changeBrief(clearRemixSuggestions(brief, remixSuggestions), suggestedStyle, custom?.notes);
    setRemixSuggestions({});
    setBrief(updated);
    setKeptNotes(next.source !== "custom" && !!updated.style);
    setSuggestedStyle(false);
    if (custom) {
      if (custom.images !== (refs ?? existingRefs)) setRefs(custom.images);
      if (next.source === "custom") setBriefOpen(true);
    }
    if (!updated.style && next.source !== "custom" && next.source !== "manual" && next.source !== "remix") {
      void suggest("style", next, updated);
    }
  };

  return (
    <div className={compact ? "space-y-4" : "divide-y divide-border"}>
      <section className={compact ? "space-y-3" : "space-y-2 px-4 py-3 sm:px-6"}>
        <div
          className={
            look.source === "remix" || compact ? "space-y-2" : "space-y-2 sm:flex sm:items-center sm:gap-4 sm:space-y-0"
          }
        >
          <div
            className={`flex items-center justify-between gap-2 ${look.source !== "remix" && !compact ? "sm:contents" : ""}`}
          >
            <h2 className="flex items-center gap-2 font-semibold">
              {!compact && <ReviewNumber number={2} />}
              <span className={compact ? "" : "text-sm"}>Look</span>
            </h2>
            <button
              type="button"
              className="btn sm:order-last"
              aria-haspopup="dialog"
              aria-expanded={styleOpen}
              onClick={() => setStyleOpen(true)}
            >
              <Images size={15} />
              Change look
            </button>
          </div>
          {checking ? (
            <p role="status" className="text-sm">
              Checking look…
            </p>
          ) : unavailable ? (
            <p role="alert" className="text-sm text-destructive">
              {styleName} is unavailable. Choose another look.
            </p>
          ) : look.source === "remix" && video ? (
            <RemixPanel
              look={look}
              video={video}
              profile={profile}
              status={status}
              brand={colors ?? []}
              onChange={editRemix}
              onRefresh={choose}
              onChangeVideo={() => setStyleOpen(true)}
            />
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {view.kind === "preset" && "style" in look ? (
                <StylePreview key={look.style} style={look.style} name={view.name} />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                {view.kind === "preset" && (
                  <p className="break-words text-xs text-muted-foreground">
                    {lookChoices[look.source].title} · {view.group}
                  </p>
                )}
                <h3 className="break-words text-sm font-semibold">{styleName}</h3>
                {view.kind !== "preset" && (
                  <p className="text-xs text-muted-foreground">{lookChoices[look.source].description}</p>
                )}
                {view.kind === "custom" && (
                  <button type="button" className="text-xs text-primary" onClick={() => setBriefOpen(true)}>
                    Edit description and references in the brief
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        {styleOpen && (
          <StylePickerDialog
            id={id}
            value={look}
            notes={suggestedStyle ? "" : brief.style}
            images={refs ?? existingRefs}
            onChange={choose}
            onClose={() => setStyleOpen(false)}
          />
        )}
        {keptNotes && (
          <p role="status" className="text-xs text-attention">
            Your style notes were kept. Check the brief for conflicts with the new look.
          </p>
        )}
        {!unavailable &&
          !checking &&
          look.source === "saved" &&
          (status ||
            (profile && (
              <LookProfilePanel
                profile={profile}
                brand={colors ?? []}
                onChange={(profile) => setLook({ ...look, profile })}
              />
            )))}
        {!profile && look.source !== "manual" && colors && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {colors.length ? "Brand colours take priority" : "Palette follows your look and style notes."}
            {colors.map(({ role, hex }) => (
              <span key={role + hex} className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-sm border border-border" style={{ backgroundColor: hex }} />
                {role} {hex}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className={compact ? "" : "px-4 py-5 sm:px-6"}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-auto">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md text-left font-semibold hover:text-primary"
              aria-expanded={briefOpen}
              aria-controls={`${prefix}-brief`}
              onClick={() => setBriefOpen(!briefOpen)}
            >
              {!compact && <ReviewNumber number={3} />}Brief
              <span className="text-xs font-normal text-muted-foreground">Optional</span>
              <ChevronDown size={18} className={`ml-auto transition-transform ${briefOpen ? "rotate-180" : ""}`} />
            </button>
          </h2>
          {briefOpen && (
            <button className="btn" disabled={suggesting} onClick={() => suggest(null)}>
              <Sparkles size={14} />
              Regenerate all
            </button>
          )}
        </div>
        {!briefOpen && (
          <p className="mt-2 flex gap-3 text-xs text-muted-foreground">
            {FIELDS.map(([key, label]) => (
              <span key={key} title={summary[key]} className="min-w-0 flex-1 truncate">
                <span className="font-medium text-foreground">{label}</span> · {summary[key]}
              </span>
            ))}
          </p>
        )}
        {suggesting && (
          <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 size={14} className="animate-spin" />
            {agent} is suggesting a brief from the script…
          </p>
        )}
        {overLimit && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            Open the Brief and manage style references to keep up to {MAX_REFERENCES} images.
          </p>
        )}
        {err && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {err}
          </p>
        )}
        <div id={`${prefix}-brief`} hidden={!briefOpen} className="mt-3 space-y-4">
          <StyleReferences
            id={id}
            images={refs ?? existingRefs}
            onApply={(images) => {
              setRefs(images);
              setReferenceError("");
            }}
          />
          {referenceError && (
            <p role="alert" className="text-xs text-destructive">
              {referenceError}
            </p>
          )}
          {FIELDS.map(([key, label, hint, placeholder]) => (
            <div
              key={key}
              className="space-y-1.5"
              onPaste={(e) => {
                if (key !== "style") return;
                const images = [...e.clipboardData.files].filter((file) => file.type.startsWith("image/"));
                if (!images.length) return;
                e.preventDefault();
                try {
                  setRefs(addImages(refs ?? existingRefs, images));
                  setReferenceError("");
                } catch (error) {
                  setReferenceError((error as Error).message);
                }
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-medium" htmlFor={`${prefix}-${key}`}>
                  {label}
                </label>
                <button
                  className="flex items-center gap-1 py-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                  aria-label={`Regenerate ${label}`}
                  disabled={suggesting}
                  onClick={() => suggest(key)}
                >
                  <RefreshCw size={13} />
                  Regenerate
                </button>
              </div>
              <p id={`${prefix}-${key}-hint`} className="text-xs text-muted-foreground">
                {hint}
              </p>
              <textarea
                id={`${prefix}-${key}`}
                aria-describedby={`${prefix}-${key}-hint`}
                rows={2}
                maxLength={MAX_NOTES}
                className="field resize-y"
                placeholder={placeholder}
                value={brief[key]}
                onChange={(e) => {
                  delete pending.current[key];
                  if (key === "style") {
                    setSuggestedStyle(false);
                    setKeptNotes(false);
                  } else setRemixSuggestions((current) => ({ ...current, [key]: false }));
                  setBrief({ ...brief, [key]: e.target.value });
                }}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ReviewNumber({ number }: { number: number }) {
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {number}
    </span>
  );
}

function StylePreview({ style, name }: { style: string; name: string }) {
  const [failed, setFailed] = useState(false),
    [big, setBig] = useState(false);
  const size = "aspect-video w-20 shrink-0 rounded-lg bg-recessed";
  if (failed)
    return <span className={`grid place-items-center text-xs text-muted-foreground ${size}`}>Preview unavailable</span>;
  return (
    <>
      <button
        type="button"
        className={`group relative ${size}`}
        aria-haspopup="dialog"
        aria-label={`See it big — ${name}`}
        onClick={() => setBig(true)}
      >
        <img
          src={stylePreview(style)}
          alt=""
          className="absolute inset-0 h-full w-full rounded-lg object-contain"
          onError={() => setFailed(true)}
        />
        <span className="absolute bottom-1 right-1 rounded bg-black/70 p-1 text-white group-hover:bg-black/90">
          <Maximize2 size={13} />
        </span>
      </button>
      {big && <Lightbox src={stylePreview(style)} title={name} onClose={() => setBig(false)} />}
    </>
  );
}
