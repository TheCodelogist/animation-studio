// The camera angles the user saved: drag one to move it, drag its edges to change how long it holds.
import { Camera } from "lucide-react";
import { Lane, type LaneFrame } from "./TimelineLane";
import { clipBox, drag, driftOf, stack, type Shot } from "./timelineLayout";

export function CameraLane({
  lane,
  shots,
  duration,
  pps,
  selected,
  onSelect,
  onDrag,
  onDragEnd,
}: {
  lane: LaneFrame;
  shots: Shot[];
  duration: number;
  pps: number;
  selected: string | null;
  onSelect: (id: string) => void;
  onDrag: (s: Shot[]) => void;
  onDragEnd: (before: Shot[]) => void;
}) {
  const grab = (e: React.PointerEvent, s: Shot, edge: "move" | "from" | "to") => {
    e.stopPropagation();
    onSelect(s.id);
    const last = Math.round(duration * 30);
    let moved = false;
    drag(
      e,
      (dx) => {
        moved = true;
        const by = Math.round((dx / pps) * 30);
        let { from, to } = s;
        if (edge === "move") {
          const d = Math.max(-from, Math.min(last - to, by));
          from += d;
          to += d;
        } else if (edge === "from") from = Math.max(0, Math.min(to - 15, from + by));
        else to = Math.min(last, Math.max(from + 15, to + by));
        onDrag(shots.map((x) => (x.id === s.id ? { ...x, from, to } : x)));
      },
      () => moved && onDragEnd(shots),
    );
  };
  const widthOf = (s: Shot) => Math.max(24, ((s.to - s.from) / 30) * pps);
  const { row, rows } = stack(shots.map((s) => ({ a: (s.from / 30) * pps, b: (s.from / 30) * pps + widthOf(s) })));
  return (
    <Lane {...lane} label="Camera" icon={Camera} bar="bg-sky-400" rows={rows}>
      {shots.map((s, i) => (
        <div
          key={s.id}
          onPointerDown={(e) => grab(e, s, "move")}
          className={`group absolute flex cursor-grab flex-col justify-center overflow-hidden rounded-lg border border-sky-400/40 bg-sky-500/35 pl-3 pr-2 text-[11px] hover:bg-sky-500/45 ${selected === s.id ? "shadow-lg ring-2 ring-ring" : ""}`}
          style={clipBox((s.from / 30) * pps, widthOf(s), row[i])}
        >
          <span className="absolute inset-y-0 left-0 w-[3px] bg-sky-400" />
          <span className="truncate font-semibold">
            {driftOf(s) ? `Drifting angle · ${driftOf(s)}%` : "Fixed angle"}
          </span>
          {selected === s.id && (
            <span className="text-[9px] text-foreground/60">
              {(s.from / 30).toFixed(1)}s – {(s.to / 30).toFixed(1)}s
            </span>
          )}
          <div
            onPointerDown={(e) => grab(e, s, "from")}
            className="absolute left-0 top-0 h-full w-2 cursor-ew-resize hover:bg-foreground/15"
          />
          <div
            onPointerDown={(e) => grab(e, s, "to")}
            className="absolute right-0 top-0 h-full w-2 cursor-ew-resize hover:bg-foreground/15"
          />
        </div>
      ))}
    </Lane>
  );
}
