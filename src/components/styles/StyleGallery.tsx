"use client";

import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Check, Pencil, Plus, Search, Wand2, X } from "lucide-react";
import { VideoPreview, type PreviewVideo } from "@/components/projects/VideoPreview";
import { Pager } from "@/components/ui/Pager";
import { LookProfilePanel, useLookProfile } from "@/components/styles/LookProfilePanel";
import { StyleForm, type StyleFields } from "@/components/styles/StyleForm";
import { styleLook } from "@/lib/styles/look";
import { writeDraft } from "@/lib/browser/sessionDraft";
import type { LookProfile } from "@/lib/styles/lookProfile";
import type { GalleryPage } from "@/lib/styles/styleGallery";

type Entry = GalleryPage["items"][number];

export const stylePreview = (id: string) => `/api/styles/preview?id=${encodeURIComponent(id)}`;
type PickerProps = {
  value?: string;
  currentProfile?: LookProfile;
  onPick?: (entry: Entry, profile?: LookProfile) => void;
};

function Preview({ entry, large = false }: { entry: Entry; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const size = large ? "max-h-[55vh]" : "aspect-video";
  return failed ? (
    <span className={`grid place-items-center bg-muted text-xs text-muted-foreground ${size}`}>
      Preview unavailable
    </span>
  ) : (
    <img
      src={stylePreview(entry.id)}
      alt={large ? entry.name : ""}
      loading={large ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      className={`w-full bg-recessed object-contain ${size}`}
    />
  );
}

function StyleVideos({ style }: { style: string }) {
  const [videos, setVideos] = useState<PreviewVideo[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/videos?style=${encodeURIComponent(style)}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(({ list }) => setVideos(list))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [style]);

  return (
    <section className="space-y-2 px-5 pt-4">
      <h3 className="text-sm font-semibold">Videos in this style</h3>
      <div aria-live="polite" className="text-xs text-muted-foreground">
        {failed ? (
          "Couldn’t load videos."
        ) : !videos ? (
          "Loading videos…"
        ) : !videos.length ? (
          "No videos in this style yet"
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video) => (
              <div key={video.id} className="min-w-0 space-y-1">
                <VideoPreview video={video} />
                <a
                  href={`/p/${encodeURIComponent(video.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate hover:text-primary hover:underline"
                  aria-label={`Open ${video.title} in a new tab`}
                >
                  {video.title} ↗
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Details({
  entry,
  onClose,
  onPick,
  currentProfile,
  onEdit,
}: PickerProps & { entry: Entry; onClose: () => void; onEdit: () => void }) {
  const [edited, setEdited] = useState<LookProfile | undefined>(currentProfile);
  const { profile, ready, status } = useLookProfile(
    edited ? { source: "saved", style: entry.id, profile: edited } : styleLook(entry.id),
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="style-title"
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
      className="m-auto max-h-[90vh] w-[92vw] max-w-4xl rounded-xl bg-card text-foreground shadow-2xl backdrop:bg-black/80"
    >
      <div>
        <div className="flex items-center justify-between gap-4 p-4">
          <h2 id="style-title" className="font-semibold">
            {entry.name}
          </h2>
          <button type="button" className="btn" aria-label="Close preview" onClick={() => dialog.current?.close()}>
            <X size={16} />
          </button>
        </div>
        {entry.videoTitle && <p className="px-4 pb-3 text-xs text-muted-foreground">From “{entry.videoTitle}”</p>}
        <Preview entry={entry} large />
        {status ||
          (profile && (
            <div className="px-5 pt-4">
              <LookProfilePanel profile={profile} onChange={setEdited} />
            </div>
          ))}
        <StyleVideos style={entry.id} />
        <p className="whitespace-pre-wrap break-words p-5 text-sm leading-relaxed">{entry.description}</p>
        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-card p-4">
          {!onPick && entry.saved && (
            <button
              type="button"
              className="btn mr-auto"
              onClick={() => {
                dialog.current?.close();
                onEdit();
              }}
            >
              <Pencil size={14} />
              Edit
            </button>
          )}
          {onPick ? (
            <button
              type="button"
              disabled={!ready}
              className="btn btn-primary"
              onClick={() => {
                dialog.current?.close();
                onPick(entry, edited);
              }}
            >
              Select this style
            </button>
          ) : (
            <a
              className="btn btn-primary"
              aria-disabled={!ready}
              onClick={(e) => {
                if (!ready) e.preventDefault();
                else if (edited) writeDraft("style-profile:" + entry.id, edited);
              }}
              href={`/create?style=${encodeURIComponent(entry.id)}${edited ? "&edited=1" : ""}`}
            >
              <Wand2 size={15} />
              Create a video in this style
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function StyleGallery({
  value,
  currentProfile,
  onPick,
  initialGroup = "All",
  source = "",
}: PickerProps & { initialGroup?: string; source?: "builtin" | "saved" | "" }) {
  const [q, setQ] = useState(""),
    [group, setGroup] = useState(initialGroup),
    [page, setPage] = useState(1);
  const [data, setData] = useState<GalleryPage | null>(null),
    [selected, setSelected] = useState<Entry | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0),
    [form, setForm] = useState<StyleFields | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({ gallery: "1", source, q, group, page: String(page) });
          const response = await fetch(`/api/styles?${params}`, { signal: controller.signal });
          if (!response.ok) throw new Error();
          const result: GalleryPage = await response.json();
          if (!controller.signal.aborted) {
            setData(result);
            setStatus("ready");
          }
        } catch {
          if (!controller.signal.aborted) setStatus("error");
        }
      },
      q ? 200 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, group, page, retry, source]);

  const saved = source === "saved";
  // Groups describe the full collection, even when the current search has no hits.
  const empty = saved && status === "ready" && data?.groups.length === 1 && !data.total;
  if (empty)
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-5 py-10 text-center">
        <BookmarkPlus size={28} className="text-primary" />
        <h3 className="font-semibold">No saved styles yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Go to Animations and choose <strong>Save as style</strong> on a finished video. Its look will appear here for
          your next script.
        </p>
        <a className="btn btn-primary" href="/animations">
          Go to Animations
        </a>
      </div>
    );

  return (
    <div className={onPick ? "space-y-3" : "mx-auto max-w-7xl space-y-5 p-6"}>
      {!onPick && (
        <div className="flex justify-end">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setForm({ id: "", name: "", base: "", prompt: "" })}
          >
            <Plus size={15} />
            New style
          </button>
        </div>
      )}
      {(!saved || data) && (
        <div className={onPick ? "space-y-2" : "panel gap-3 p-4"}>
          <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary">
            <Search size={16} className="text-muted-foreground" />
            <input
              ref={search}
              type="search"
              aria-label="Search styles and source videos"
              placeholder={source === "builtin" ? "Search styles…" : "Search styles and source videos…"}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </label>
          {data && data.groups.length > 1 && (
            <div role="group" aria-label="Style groups" className="flex flex-wrap gap-1.5">
              {data.groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={group === g}
                  className={`btn ${onPick ? "!h-7 !rounded-full" : ""} ${group === g ? "btn-on" : ""}`}
                  onClick={() => {
                    setGroup(g);
                    setPage(1);
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div role="status" className="text-xs text-muted-foreground">
        {status === "error" ? (
          <>
            Couldn’t load styles.{" "}
            <button type="button" className="btn" onClick={() => setRetry(retry + 1)}>
              Retry
            </button>
          </>
        ) : status === "loading" ? (
          "Loading styles…"
        ) : data?.total ? (
          `${data.total} ${data.total === 1 ? "style" : "styles"} · Page ${data.page} of ${data.pages}`
        ) : (
          "No styles match your search."
        )}
      </div>
      {data && status === "ready" && (
        <>
          <div
            className={
              onPick
                ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
                : "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            }
          >
            {data.items.map((entry) => {
              const chosen = !!onPick && value === entry.id;
              return (
                <article
                  key={entry.id}
                  className={`panel min-w-0 transition-colors hover:border-primary ${chosen ? "!border-primary ring-1 ring-primary" : ""}`}
                >
                  {entry.preview && <VideoPreview video={entry.preview} />}
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-pressed={onPick ? chosen : undefined}
                    className="flex w-full flex-1 flex-col text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    onClick={() => setSelected(entry)}
                  >
                    {!entry.preview && <Preview entry={entry} />}
                    <span className="flex w-full flex-1 flex-col gap-1.5 p-3">
                      <span className="flex items-center gap-1 text-sm font-semibold">
                        {chosen && <Check size={14} className="shrink-0 text-primary" />}
                        <span className="min-w-0 break-words">{entry.name}</span>
                      </span>
                      {entry.videoTitle && (
                        <span className="truncate text-xs text-muted-foreground" title={entry.videoTitle}>
                          From “{entry.videoTitle}”
                        </span>
                      )}
                      {entry.preview && (
                        <span className="text-xs text-muted-foreground">Preview plays the current source video.</span>
                      )}
                      <span className="truncate text-xs text-muted-foreground">{entry.summary}</span>
                      {entry.preview && <span className="text-xs font-medium text-primary">View saved look</span>}
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
          <Pager
            page={data.page}
            pages={data.pages}
            onPage={(n) => {
              setPage(n);
              search.current?.focus({ preventScroll: true });
              search.current?.scrollIntoView({ block: "center" });
            }}
          />
        </>
      )}
      {selected && (
        <Details
          entry={selected}
          currentProfile={selected.id === value ? currentProfile : undefined}
          onPick={onPick}
          onClose={() => setSelected(null)}
          onEdit={() => setForm({ id: selected.id, name: selected.name, base: "", prompt: "", ...selected.saved })}
        />
      )}
      {form && <StyleForm style={form} onSaved={() => setRetry((n) => n + 1)} onClose={() => setForm(null)} />}
    </div>
  );
}
