// One row of the timeline: its name (and volume) on the left, its clips on the right.
import { Volume2, type LucideIcon } from "lucide-react";
import { LABEL, laneHeight } from "./timelineLayout";

export type LaneFrame = { width: number; onScrub: (e: React.PointerEvent) => void };
export type LaneVolume = { percent: number; selected: boolean; onClick: () => void };

export function Lane({
  label,
  icon: Icon,
  bar,
  rows = 1,
  volume,
  width,
  onScrub,
  children,
}: LaneFrame & {
  label: string;
  icon: LucideIcon;
  bar: string;
  rows?: number;
  volume?: LaneVolume;
  children: React.ReactNode;
}) {
  return (
    <div className="grid border-b border-border/60" style={{ gridTemplateColumns: `${LABEL}px 1fr` }}>
      <div className="sticky left-0 z-[84] border-r border-border bg-card" style={{ height: laneHeight(rows) }}>
        <div className="relative flex h-full items-start gap-1 bg-muted/40 pt-[11px] px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span className={`absolute inset-y-0 left-0 w-[3px] ${bar}`} />
          <Icon className="h-3 w-3 opacity-70" />
          <span className={`font-mono text-[10px] ${label.length > 16 ? "tracking-normal" : ""}`}>{label}</span>
          {volume && (
            <button
              title={`${label} lane volume (100 % = standard level)`}
              onClick={volume.onClick}
              className={`ml-auto flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[10px] normal-case hover:bg-foreground/10 ${volume.selected ? "bg-primary/15 text-primary ring-1 ring-primary" : ""}`}
            >
              <Volume2 className="h-3 w-3" />
              {volume.percent}%
            </button>
          )}
        </div>
      </div>
      <div className="relative bg-muted/20" style={{ width, height: laneHeight(rows) }} onPointerDown={onScrub}>
        {children}
      </div>
    </div>
  );
}
