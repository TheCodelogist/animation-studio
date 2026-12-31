"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { previewSource } from "@/lib/projects/createFlow";
import { LivePreview } from "@/components/projects/LivePreview";
import type { PreviewVideo } from "@/lib/projects/videoPreview";
export type { PreviewVideo } from "@/lib/projects/videoPreview";

// The gallery can open over another picker. Release its player too, including paused WebGL scenes.
let stopActive: (() => void) | undefined;

export function VideoPreview({ video, compact = false }: { video: PreviewVideo; compact?: boolean }) {
  const source = previewSource(video);
  const play = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const stop = useCallback(() => setActive(false), []);
  useEffect(
    () => () => {
      if (stopActive === stop) stopActive = undefined;
    },
    [stop],
  );
  const start = () => {
    stopActive?.();
    stopActive = stop;
    setPaused(false);
    setActive(true);
  };
  const id = encodeURIComponent(video.id);
  return (
    <div
      className={`relative flex aspect-video shrink-0 items-center justify-center overflow-hidden rounded-lg bg-recessed text-xs text-muted-foreground
      ${compact ? (active ? "mx-auto w-full max-w-lg basis-full" : "w-24 sm:w-28") : "w-full"}`}
    >
      {source === "none" || failed ? (
        <span>No preview available</span>
      ) : !active ? (
        <button
          ref={play}
          type="button"
          className="group grid h-full w-full place-items-center"
          aria-label={`Play ${video.title}`}
          onClick={start}
        >
          <img
            src={`/api/projects/${id}/poster`}
            alt=""
            loading="lazy"
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
            className="absolute inset-0 h-full w-full object-contain"
          />
          <span className="relative rounded-full bg-black/70 p-2 text-white group-hover:bg-black/90">
            <Play size={18} />
          </span>
        </button>
      ) : source !== "live" ? (
        <video
          autoFocus={compact}
          src={`/files/p/${id}/${source}`}
          aria-label={video.title}
          controls
          playsInline
          autoPlay
          className="h-full w-full object-contain"
          onError={() => {
            setFailed(true);
            stop();
          }}
        />
      ) : (
        <>
          <div className={`relative h-full ${video.format === "long" ? "w-full" : "aspect-[9/16]"}`}>
            <LivePreview id={id} paused={paused} />
          </div>
          <button
            type="button"
            autoFocus={compact}
            className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-black/70 px-2 py-1 text-white"
            aria-label={`${paused ? "Play" : "Pause"} ${video.title}`}
            onClick={() => setPaused(!paused)}
          >
            {paused ? (
              <>
                <Play size={14} />
                Play
              </>
            ) : (
              <>
                <Pause size={14} />
                Pause
              </>
            )}
          </button>
        </>
      )}
      {active && compact && (
        <button
          type="button"
          className="absolute right-2 top-2 rounded-full bg-black/70 p-2 text-white"
          aria-label="Close video preview"
          onClick={() => {
            stop();
            requestAnimationFrame(() => play.current?.focus());
          }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
