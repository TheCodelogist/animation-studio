// The read-only lanes of the scene's own plan: movement, light, camera and sound cues.
import { useMemo } from "react";
import { Diamond, Move, Sun, Video } from "lucide-react";
import type { DirectionTracks } from "@/lib/scene/directionTimeline";
import { Lane, type LaneFrame } from "./TimelineLane";
import { clipBox, LABEL, stack } from "./timelineLayout";

const directionLanes = [
  {
    key: "movement",
    label: "Movement",
    icon: Move,
    bar: "bg-emerald-500",
    tint: "border-emerald-500/50 bg-emerald-500/15",
  },
  {
    key: "lighting",
    label: "Lighting and focus",
    icon: Sun,
    bar: "bg-amber-500",
    tint: "border-amber-500/50 bg-amber-500/15",
  },
  {
    key: "camera",
    label: "Camera events",
    icon: Video,
    bar: "bg-indigo-400",
    tint: "border-indigo-400/60 bg-indigo-500/15",
  },
  {
    key: "sound",
    label: "Sound sync markers",
    icon: Diamond,
    bar: "bg-rose-500",
    tint: "border-rose-500/50 bg-rose-500/15",
  },
] as const;

function layoutDirection(tracks: DirectionTracks, pps: number) {
  return directionLanes.map((lane) => {
    const clips = tracks[lane.key].map((item) => {
      const { start, end, label } = item;
      const left = start * pps,
        a = end == null ? Math.max(0, left - 12) : left;
      // A one-frame event gets a full hit area while the bar shows its actual duration.
      const width = end == null ? 0 : Math.max(3, (end - start) * pps);
      const b = a + Math.max(24, width);
      const time = end == null ? `${start.toFixed(3)}s` : `${start.toFixed(3)}–${end.toFixed(3)}s`;
      return { ...item, a, b, left, width, title: `${lane.label} · ${label} · ${time}` };
    });
    return { ...lane, clips, ...stack(clips) };
  });
}

export function DirectionLanes({
  lane,
  tracks,
  pps,
  onPick,
}: {
  lane: LaneFrame;
  tracks: DirectionTracks;
  pps: number;
  onPick: (t: number) => void;
}) {
  const lanes = useMemo(() => layoutDirection(tracks, pps), [tracks, pps]);
  return lanes.map((track) => (
    <Lane {...lane} key={track.key} label={track.label} icon={track.icon} bar={track.bar} rows={track.rows}>
      {track.clips.length ? (
        track.clips.map((clip, i) => (
          <button
            key={i}
            type="button"
            title={clip.title}
            aria-label={`Seek to ${clip.title}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onPick(clip.start)}
            style={clipBox(clip.a, clip.b - clip.a, track.row[i])}
            className="group absolute flex scroll-ml-[154px] scroll-mt-11 items-center rounded-md text-left text-[11px] font-medium text-foreground hover:bg-foreground/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {clip.end == null ? (
              <Diamond
                aria-hidden
                className="absolute h-3.5 w-3.5 fill-rose-500 stroke-foreground"
                style={{ left: Math.max(0, clip.left - clip.a - 7) }}
              />
            ) : (
              <span
                className={`h-6 truncate rounded border leading-[22px] ${track.tint}`}
                style={{ width: clip.width }}
              >
                {clip.width >= 24 && <span className="pl-1.5">{clip.label}</span>}
              </span>
            )}
            <span
              aria-hidden
              className="pointer-events-none absolute left-0 top-full z-50 hidden w-max max-w-72 break-words rounded border bg-card px-2 py-1 shadow-md group-focus-visible:block"
            >
              {clip.title}
            </span>
          </button>
        ))
      ) : (
        <span
          className="sticky ml-3 inline-block pt-2.5 text-[11px] text-muted-foreground"
          style={{ left: LABEL + 12 }}
        >
          None planned
        </span>
      )}
    </Lane>
  ));
}
