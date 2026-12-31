"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { previewSource, stylePickerView } from "@/lib/projects/createFlow";
import { lookName, videoDuration } from "@/lib/styles/lookChoices";
import { legacyFields, refreshRemix, sourceChanged, type Look, type Remix } from "@/lib/styles/look";
import type { Swatch } from "@/lib/styles/lookProfile";
import { VideoPreview, type PreviewVideo } from "@/components/projects/VideoPreview";
import { Pager } from "@/components/ui/Pager";

export type Video = PreviewVideo & { sourceVersion: number; styleName: string; duration?: number; seconds: number };
type Results = { brandColors?: Swatch[]; page: number; pages: number; list: Video[] };
type Style = { id: string; name: string; group: string };

export function videoLook(video: Video): Remix {
  return { source: "remix", baseVideo: video.id, sourceVersion: video.sourceVersion };
}

// A lookup can update the *available* version, never the reviewed one.
export function useLookDetails(look: Look, exclude = "") {
  const { style, baseVideo, manual } = legacyFields(look);
  const preset = "style" in look ? style : "";
  const [result, setResult] = useState<{ key: string; video?: Video; brandColors?: Swatch[]; style?: Style }>();
  const key = baseVideo ? `video:${baseVideo}` : preset ? `style:${preset}` : "";
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch(
          baseVideo ? `/api/videos?${new URLSearchParams({ id: baseVideo, exclude })}` : "/api/styles",
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted)
          setResult(
            baseVideo
              ? { key, brandColors: data.brandColors, video: (data as Results).list.find((v) => v.id === baseVideo) }
              : { key, style: (data as Style[]).find((s) => s.id === preset) },
          );
      } catch {
        if (!controller.signal.aborted) setResult({ key });
      }
    };
    void refresh();
    const timer = baseVideo ? setInterval(refresh, 15000) : undefined;
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [key, baseVideo, preset, exclude]);
  const match = result?.key === key ? result : undefined;
  const checking = !!key && !match;
  const unavailable = !!match && !match.style && !match.video;
  const view = stylePickerView(manual ? "manual" : "style", style, match?.style);
  const name = lookName(look, match?.video?.title ?? match?.style?.name);
  return { view, brandColors: match?.brandColors, video: match?.video, checking, unavailable, name };
}

type RemixSelection = { look: Remix; video: Video; onRefresh: (look: Remix) => void };

export function SourceChangedNotice({ look, video, onRefresh }: RemixSelection) {
  if (!sourceChanged(look, video.sourceVersion)) return null;
  return (
    <div role="status" className="space-y-2 rounded-lg border border-attention/40 bg-card p-3 text-sm">
      <strong>Source changed – refresh?</strong>
      <p>
        The preview shows the latest video. Your selection stays on version {look.sourceVersion} unless you refresh.
      </p>
      <button type="button" className="btn" onClick={() => onRefresh(refreshRemix(look, video.sourceVersion))}>
        Refresh to version {video.sourceVersion}
      </button>
    </div>
  );
}

export function RemixSummary({
  look,
  video,
  onRefresh,
  onChangeVideo,
}: RemixSelection & { onChangeVideo: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-primary/40 bg-primary/5 p-3">
      <div className="w-full sm:w-56">
        <VideoPreview key={video.id + ":" + video.sourceVersion} video={video} />
      </div>
      <div className="min-w-[10rem] flex-1 space-y-1.5">
        <p className="text-xs text-muted-foreground">Version {look.sourceVersion ?? video.sourceVersion}</p>
        <h3 className="break-words font-semibold">{lookName(look, video.title)}</h3>
        <button type="button" className="btn" aria-haspopup="dialog" onClick={onChangeVideo}>
          Change video
        </button>
        <SourceChangedNotice look={look} video={video} onRefresh={onRefresh} />
      </div>
    </div>
  );
}

export function VideoSearch({
  exclude,
  selected,
  onPick,
}: {
  exclude: string;
  selected?: Remix;
  onPick: (value: Remix) => void;
}) {
  const search = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(""),
    [page, setPage] = useState(1);
  const [results, setResults] = useState<Results | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setResults(null);
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({ exclude, q, page: String(page) });
          const response = await fetch(`/api/videos?${params}`, { signal: controller.signal });
          if (!response.ok) throw new Error();
          const data = await response.json();
          if (!controller.signal.aborted) setResults(data);
        } catch {
          if (!controller.signal.aborted) setFailed(true);
        }
      },
      q ? 200 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, page, exclude]);

  return (
    <div className="space-y-3 text-sm">
      <label className="flex items-center gap-2 rounded-lg border border-border px-2.5 focus-within:border-primary">
        <Search size={15} className="text-muted-foreground" />
        <input
          ref={search}
          type="search"
          className="h-9 min-w-0 flex-1 bg-transparent outline-none"
          aria-label="Search videos by title"
          placeholder="Search videos by title…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
      </label>
      {failed ? (
        <p role="alert">Couldn’t load videos.</p>
      ) : !results ? (
        <p>Loading videos…</p>
      ) : (
        <div key={results.page}>
          <ul className="space-y-2">
            {results.list.map((video) => {
              const chosen = selected?.baseVideo === video.id && selected.sourceVersion !== undefined;
              return (
                <li
                  key={video.id}
                  className={`flex flex-wrap items-center gap-3 rounded-xl border p-2.5 ${chosen ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  <VideoPreview video={video} compact />
                  <div className="min-w-0 flex-[1_1_8rem] space-y-1">
                    <p className="break-words font-medium">{video.title}</p>
                    <p className="break-words text-xs text-muted-foreground">
                      {video.styleName} · {videoDuration(video.duration, video.seconds)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`btn ml-auto ${chosen ? "btn-on" : ""}`}
                    aria-pressed={chosen}
                    disabled={previewSource(video) === "none"}
                    onClick={() => {
                      if (!chosen) onPick(videoLook(video));
                    }}
                  >
                    {chosen ? (
                      <>
                        <Check size={14} />
                        Selected · v{selected.sourceVersion}
                      </>
                    ) : (
                      "Use this video"
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {!results.list.length && <p>No finished video matches.</p>}
          <Pager
            page={results.page}
            pages={results.pages}
            onPage={(n) => {
              setPage(n);
              search.current?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}
