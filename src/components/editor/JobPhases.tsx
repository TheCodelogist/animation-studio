// The job window after the start: the progress, and the result.
import { Check, Loader2 } from "lucide-react";
import { StopJob } from "@/components/ui/StopJob";
import { friendly, mmss } from "@/lib/browser/client";
import type { JobKind, JobOptions, Quality } from "./jobInfo";
import type { jobProgress } from "./jobProgress";

export function JobRunning({
  id,
  progress: { steps, at, elapsed, percent, minutesLeft },
  step,
  last,
  drawing,
  showTime,
}: {
  id: string;
  progress: ReturnType<typeof jobProgress>;
  step: string;
  /** the newest line of the log */
  last?: string;
  drawing: boolean;
  showTime: boolean;
}) {
  return (
    <>
      <div className="flex items-end justify-between text-xs text-muted-foreground">
        <span className="font-mono text-base font-semibold text-foreground">{mmss(elapsed)}</span>
        {minutesLeft && showTime ? `about ${minutesLeft} min left` : ""}
      </div>
      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-1000"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>{drawing ? step.replace(/^Render: /, "") : "Times are estimates"}</span>
          <span>{percent}%</span>
        </div>
      </div>
      <ol className="space-y-0.5">
        {steps.map((t, i) => (
          <li
            key={t}
            className={`flex gap-3 rounded-lg px-3 py-2 ${i === at ? "bg-primary/5 ring-1 ring-primary/30" : ""}`}
          >
            <span className="mt-0.5">
              {i < at ? (
                <Check className="h-4 w-4 text-ready" />
              ) : i === at ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <span className="block h-4 w-4 rounded-full border border-border" />
              )}
            </span>
            <div className="min-w-0">
              <div className={`text-sm ${i === at ? "font-medium" : "text-muted-foreground"}`}>{t}</div>
              {i === at && last && !drawing && (
                <div className="mt-1 truncate text-[11px] text-primary">{friendly(last)}</div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex items-center justify-between gap-4">
        <p className="text-[11px] text-muted-foreground">
          You can hide this (×); it keeps running. Click the status at the top of the editor to see it again.
        </p>
        <StopJob id={id} />
      </div>
    </>
  );
}

function doneText(kind: JobKind, { voiceMode, quality }: JobOptions, id: string) {
  if (kind === "export") return `${id}-source.zip is ready.`;
  if (kind === "render") return `${quality === "4k" ? "output-4k.mp4" : "output.mp4"} is ready.`;
  if (kind === "sfx")
    return "The sound effects are on the timeline. Drag one to move it, × removes it; they are mixed in when you render.";
  if (kind === "music") return "The music is in. Set its volume in the Music step; it is mixed in when you render.";
  if (kind === "voice" && voiceMode !== "rebuild")
    return {
      part: "The chosen sentences are read again; the rest of the voice is unchanged.",
      tight: "The new voice is in at its natural pace; the scene follows it.",
      fit: "The new voice is in, fitted to the scene's timing.",
      plain: "The new voice is in.",
    }[voiceMode];
  return "The editor shows the new version. Undo brings the previous one back.";
}

export function JobDone({
  id,
  kind,
  title,
  options,
  onOpenVideo,
  onClose,
}: {
  id: string;
  kind: JobKind;
  title: string;
  options: JobOptions;
  onOpenVideo: (q: Quality) => void;
  onClose: () => void;
}) {
  const { quality } = options;
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-medium text-ready">
        <Check className="h-4 w-4" />
        Done.
      </p>
      <p className="text-xs text-muted-foreground">{doneText(kind, options, id)}</p>
      <div className="flex justify-end gap-2">
        {kind === "export" && (
          <a className="btn btn-primary" download href={`/api/projects/${id}/export`}>
            Download ZIP
          </a>
        )}
        {kind === "render" && (
          <button className="btn" onClick={() => onOpenVideo(quality)}>
            Open video
          </button>
        )}
        {kind === "render" && (
          <a
            className="btn"
            download={`${title} ${quality === "4k" ? "4K" : "1080p"}.mp4`}
            href={`/files/p/${id}/${quality === "4k" ? "output-4k.mp4" : "output.mp4"}`}
          >
            Download video
          </a>
        )}
        <button className="btn btn-primary" onClick={onClose}>
          Close
        </button>
      </div>
    </>
  );
}
