"use client";
import { videoFile } from "@/lib/projects/createFlow";
import { mmss } from "@/lib/browser/client";
import { remixHref } from "@/lib/styles/look";
// One project in the Animations grid / Continue creating strip.
import { useState } from "react";
import { BookmarkPlus, MonitorPlay, Play } from "lucide-react";
import { LivePreview } from "@/components/projects/LivePreview";

export type Card = {
  id: string;
  title: string;
  style: string;
  format: "shorts" | "long";
  stage?: string;
  lines: number;
  duration: number;
  updated: string;
  video: boolean;
  video4k: boolean;
  scene: boolean;
  sourceVersion: number;
  running: string | null;
  narration: string;
  created: string;
  seconds: number;
};

export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
function status(c: Card): [string, string] {
  if (c.running) return ["Working", "text-attention bg-attention/10 border-attention/30"];
  if (videoFile(c)) return ["Exported", "text-ready bg-ready/10 border-ready/30"];
  const m: Record<string, string> = {
    scene: "Scene ready",
    voice: "Voice ready",
    script: "Script ready",
    done: "Scene ready",
  };
  return [m[c.stage ?? ""] ?? "Draft", "text-muted-foreground bg-muted border-border"];
}

// where a card opens: the creation flow (writing, review, building) until the scene is ready, then the editor
export const openHref = (c: Pick<Card, "id" | "stage">) =>
  c.stage === "scene" || c.stage === "done" ? `/p/${c.id}` : `/create?project=${c.id}`;

export function ProjectCard({
  c,
  styleName,
  onSaveStyle,
}: {
  c: Card;
  styleName?: string;
  onSaveStyle?: (video: Card) => void;
}) {
  const [label, tone] = status(c);
  const [live, setLive] = useState(false),
    [poster, setPoster] = useState(true); // no render: a still, and the scene plays live on hover
  const file = videoFile(c),
    still = !file && c.scene;
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border bg-card transition hover:border-primary/50 hover:shadow-lg">
      <a
        href={openHref(c)}
        onMouseEnter={() => still && setLive(true)}
        onMouseLeave={() => setLive(false)}
        className="group flex flex-1 flex-col"
      >
        <div className="relative aspect-video overflow-hidden bg-[repeating-linear-gradient(135deg,hsl(var(--recessed))_0_10px,hsl(var(--muted))_10px_20px)]">
          {file ? (
            <video
              src={`/files/p/${c.id}/${file}#t=1`}
              muted
              preload="metadata"
              playsInline
              className="h-full w-full bg-[#0b0d17] object-contain"
              onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
              onMouseLeave={(e) => {
                e.currentTarget.pause();
              }}
            />
          ) : still && poster ? (
            <div className="h-full w-full bg-[#0b0d17]">
              <img
                src={`/api/projects/${c.id}/poster`}
                alt=""
                loading="lazy"
                onError={() => setPoster(false)}
                className="h-full w-full object-contain"
              />
              {live && (
                <div className="absolute inset-0 flex justify-center">
                  <div className={`relative h-full ${c.format === "long" ? "w-full" : "aspect-[9/16]"}`}>
                    <LivePreview id={c.id} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-lg bg-background/70 p-2">
                <MonitorPlay className="h-5 w-5" />
              </span>
              {c.running ? c.running : "No preview yet"}
            </div>
          )}
          {(file || (still && poster)) && (
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-black opacity-90 group-hover:opacity-0">
              <Play className="h-4 w-4 fill-current" />
            </span>
          )}
          <span className="absolute left-3 right-3 top-3 flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-1.5 truncate whitespace-nowrap rounded-md bg-black/70 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Animation · {c.format === "long" ? "16:9" : "9:16"}
            {styleName ? ` · ${styleName}` : ""}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="line-clamp-2 text-sm font-semibold">{c.title}</div>
          <span
            className={`w-fit rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${tone}`}
          >
            ● {label}
          </span>
          <div className="mt-auto border-t border-border pt-3 text-xs text-muted-foreground">
            {c.lines} {c.lines === 1 ? "line" : "lines"} · {c.duration ? mmss(c.duration) : `~${mmss(c.seconds)}`} ·
            Updated {ago(c.updated)}
          </div>
        </div>
      </a>
      {onSaveStyle && c.scene && !c.running && (
        <a className="btn mx-4 mb-2 justify-center" href={remixHref(c.id, c.sourceVersion)}>
          Remix this video
        </a>
      )}
      {onSaveStyle && (
        <button
          type="button"
          className="btn mx-4 mb-4 justify-center"
          aria-haspopup="dialog"
          disabled={!c.scene || !!c.running}
          onClick={() => onSaveStyle(c)}
        >
          <BookmarkPlus size={15} />
          Save as style
        </button>
      )}
    </article>
  );
}
