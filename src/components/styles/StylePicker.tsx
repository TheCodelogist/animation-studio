"use client";
// The popup that chooses a look: a style from the gallery, one of your videos, or your own directions and images.
import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { StyleGallery } from "@/components/styles/StyleGallery";
import { canUseLook, lookChoices } from "@/lib/styles/lookChoices";
import { sameLook, styleLook, type Look } from "@/lib/styles/look";
import { readFiles } from "@/lib/browser/client";
import { MAX_NOTES, type ReferenceImage } from "@/lib/projects/referenceImages";
import { checkedJson } from "@/lib/browser/saveNotice";
import { StyleReferences } from "@/components/styles/ReferenceImagesDialog";
import { LookIcon, lookIcons } from "@/components/styles/LookIcon";
import { SourceChangedNotice, useLookDetails, VideoSearch } from "@/components/styles/RemixPicker";

type Source = Look["source"];
const sources = Object.keys(lookChoices) as Source[];

export type CustomDraft = { notes: string; images: ReferenceImage[] };

function CustomLook({
  id,
  draft,
  update,
}: {
  id: string;
  draft: CustomDraft;
  update: Dispatch<SetStateAction<CustomDraft>>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [previous, setPrevious] = useState("");
  const request = useRef<AbortController>(undefined);
  const field = useId();
  useEffect(() => () => request.current?.abort(), []);
  const setNotes = (notes: string) => update((d) => ({ ...d, notes }));
  const analyze = async () => {
    const { signal } = (request.current = new AbortController());
    setBusy(true);
    setError("");
    try {
      const files = await Promise.all(
        draft.images.map(async (image) => {
          if (typeof image !== "string") return image;
          const saved = await fetch(`/files/p/${id}/refs/${encodeURIComponent(image)}`, { signal });
          if (!saved.ok) throw new Error("Could not open a saved reference.");
          const blob = await saved.blob();
          return new File([blob], image, { type: blob.type });
        }),
      );
      const { description } = await checkedJson(
        await fetch("/api/tools/style-notes", {
          method: "POST",
          signal,
          body: JSON.stringify({ refs: await readFiles(files), notes: draft.notes }),
        }),
        "Could not analyze the references.",
      );
      setPrevious(draft.notes);
      setNotes(description);
    } catch (e) {
      if (!signal.aborted) setError((e as Error).message);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <StyleReferences id={id} images={draft.images} onApply={(images) => update((d) => ({ ...d, images }))} />
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={field} className="text-sm font-medium">
            Describe your look
          </label>
          <button type="button" className="btn text-xs" disabled={busy || !draft.images.length} onClick={analyze}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {busy ? "Analyzing…" : "Analyze references"}
          </button>
        </div>
        <textarea
          id={field}
          required
          readOnly={busy}
          aria-busy={busy}
          className="field resize-y font-normal"
          rows={14}
          maxLength={MAX_NOTES}
          placeholder="Describe colours, textures, lighting, characters or movement. Or add references and let the AI write this for you."
          value={draft.notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <p role="status" className="text-xs text-muted-foreground">
          {busy ? (
            "Describing everything in your references. This can take a minute and uses a little of your agent plan."
          ) : previous.trim() && previous !== draft.notes ? (
            <>
              Your text was combined with the references.{" "}
              <button
                type="button"
                className="font-medium text-primary"
                onClick={() => {
                  setNotes(previous);
                  setPrevious("");
                }}
              >
                Restore my text
              </button>
            </>
          ) : draft.images.length ? (
            "Analyze describes everything in your references here: drawing style, colours, characters, place, objects and light. You can edit the result."
          ) : (
            ""
          )}
        </p>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export function StylePickerDialog({
  id = "",
  value,
  notes,
  images,
  onChange,
  onClose,
}: CustomDraft & {
  id?: string;
  value: Look;
  onChange: (look: Look, custom?: CustomDraft) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLElement>(null);
  const title = useId();
  const [source, setSource] = useState(value.source);
  const [initial] = useState({ notes, images });
  const [custom, setCustom] = useState(initial);
  // Remember work while browsing. Only the active source can reach onChange.
  const [choices, setChoices] = useState<Partial<Record<Source, Look>>>({
    auto: { source: "auto" },
    manual: { source: "manual" },
    custom: { source: "custom" },
    [value.source]: value,
  });
  const chosen = choices[source];
  const { name, checking, unavailable, video } = useLookDetails(chosen ?? { source: "auto" }, id);
  const valid = canUseLook(chosen, custom.notes, custom.images.length, !checking && !unavailable);
  const choice = lookChoices[source];
  const Icon = lookIcons[source];
  const focusChoice = () => rail.current?.querySelector<HTMLInputElement>(":checked")?.focus();
  useEffect(() => {
    dialog.current?.showModal();
    focusChoice();
  }, []);
  const select = (look: Look) => {
    if (chosen && sameLook(chosen, look) && !("profile" in look && look.profile)) return;
    setChoices({ ...choices, [look.source]: look });
  };
  const close = () => dialog.current?.close();
  const confirm = () => {
    if (!chosen || !valid) return;
    onChange(chosen, source === "custom" || custom !== initial ? custom : undefined);
    close();
  };
  const confirmButton = (
    <button type="button" className="btn btn-primary !h-9" disabled={!valid} onClick={confirm}>
      Use this look
    </button>
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 !m-auto h-[90dvh] max-h-[48rem] w-[96vw] max-w-6xl overflow-hidden rounded-2xl bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/70"
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-6">
          <h2 id={title} className="font-semibold sm:text-lg">
            How should the scenes be made?
          </h2>
          <button type="button" className="btn shrink-0" aria-label="Close look picker" onClick={close}>
            <X size={16} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:overflow-hidden">
          <div
            ref={rail}
            role="radiogroup"
            aria-labelledby={title}
            className="grid content-start gap-2 border-b border-border bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-1 lg:overflow-y-auto lg:border-b-0 lg:border-r"
          >
            {sources.map((key) => {
              const option = lookChoices[key];
              const ChoiceIcon = lookIcons[key];
              const active = key === source;
              return (
                <label
                  key={key}
                  className={`relative flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring
                ${active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/60"}`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={title}
                    checked={active}
                    value={key}
                    onChange={() => {
                      setSource(key);
                      pane.current?.scrollTo(0, 0);
                    }}
                    onClick={(e) => {
                      if (e.detail && !window.matchMedia("(min-width: 1024px)").matches)
                        requestAnimationFrame(() => pane.current?.scrollIntoView({ block: "start" }));
                    }}
                  />
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                  >
                    <ChoiceIcon size={17} aria-hidden />
                  </span>
                  <span className="flex-1">
                    <span className="flex items-center justify-between gap-1 text-sm font-semibold">
                      {option.title}
                      {active && <Check size={16} aria-hidden className="shrink-0 text-primary" />}
                    </span>
                    <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <section
            ref={pane}
            aria-label={choice.title}
            className="min-w-0 space-y-4 p-4 sm:p-5 lg:overflow-y-auto [&_nav]:flex-wrap"
          >
            <div className="flex items-start gap-3 rounded-xl bg-muted/60 p-3">
              <Icon size={18} aria-hidden className="mt-0.5 shrink-0 text-primary" />
              <div>
                <h3 className="text-sm font-semibold">{choice.title} · What happens</h3>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">{choice.note}</p>
                <button type="button" className="mt-2 text-xs font-medium text-primary lg:hidden" onClick={focusChoice}>
                  Change source
                </button>
              </div>
            </div>
            {unavailable && (
              <p role="alert" className="text-sm text-destructive">
                {name} is unavailable. Choose another look.
              </p>
            )}
            {source === "builtin" || source === "saved" ? (
              <StyleGallery
                key={source}
                source={source}
                value={chosen && "style" in chosen ? chosen.style : ""}
                currentProfile={chosen?.source === "saved" ? chosen.profile : undefined}
                onPick={({ id }, profile) => select(profile ? { source: "saved", style: id, profile } : styleLook(id))}
              />
            ) : source === "remix" ? (
              <>
                {chosen?.source === "remix" && video && (
                  <SourceChangedNotice look={chosen} video={video} onRefresh={select} />
                )}
                <VideoSearch exclude={id} selected={chosen?.source === "remix" ? chosen : undefined} onPick={select} />
              </>
            ) : source === "custom" ? (
              <>
                <CustomLook id={id} draft={custom} update={setCustom} />
                {confirmButton}
              </>
            ) : (
              <div className="flex flex-col items-center gap-4 rounded-xl border border-border px-5 py-10 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Icon size={28} aria-hidden />
                </span>
                <h3 className="text-lg font-semibold">
                  {source === "auto" ? "Let the AI choose a look" : "Start with an empty scene"}
                </h3>
                <p className="max-w-sm text-sm text-muted-foreground">
                  {source === "auto"
                    ? "You can focus on your script now and change the suggested look during review."
                    : "You direct each shot in the editor. The AI won’t build any scenes in advance."}
                </p>
                {confirmButton}
              </div>
            )}
          </section>
        </div>
        <footer className="sticky bottom-0 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-card px-4 py-3 sm:px-6">
          <div role="status" className="mr-auto flex min-w-0 basis-full items-center gap-2 text-sm sm:flex-1">
            <span className="text-muted-foreground">Selected:</span>
            {chosen && <LookIcon look={chosen} />}
            <span className="truncate font-medium">{!chosen ? "None" : checking ? "Checking…" : name}</span>
          </div>
          <button type="button" className="btn !h-9" onClick={close}>
            Cancel
          </button>
          {confirmButton}
        </footer>
      </div>
    </dialog>
  );
}
