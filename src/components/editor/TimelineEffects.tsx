// The sound effects: drag a clip to move it, drag its edges to cut it, copy or remove it from the bar above it.
import { Fragment, useState } from "react";
import { AudioLines, Copy, X } from "lucide-react";
import { Lane, type LaneFrame, type LaneVolume } from "./TimelineLane";
import { clipBox, drag, fxSpan, stack, type Fx } from "./timelineLayout";

export type FxChange = { id: string; t?: number; off?: number; len?: number; remove?: boolean; copy?: boolean };

export function EffectsLane({
  lane,
  sfx,
  t,
  duration,
  pps,
  volume,
  selected,
  onSelect,
  onChange,
}: {
  lane: LaneFrame;
  sfx: Fx[];
  t: number;
  duration: number;
  pps: number;
  volume?: LaneVolume;
  selected: string | null;
  onSelect: (f: Fx) => void;
  onChange: (change: FxChange) => void;
}) {
  const [askDel, setAskDel] = useState<string | null>(null); // the effect whose Remove waits for a Yes
  const [dragged, setDragged] = useState<{ id: string; t: number; off: number; len: number; trim: boolean } | null>(
    null,
  );

  const move = (e: React.PointerEvent, f: Fx) => {
    e.stopPropagation();
    const { off, len } = fxSpan(f);
    let to = f.t;
    drag(
      e,
      (dx) => {
        to = Math.max(0, Math.min(duration - 0.1, f.t + dx / pps));
        setDragged({ id: f.id, t: to, off, len, trim: false });
      },
      () => {
        setDragged(null);
        if (to !== f.t) onChange({ id: f.id, t: to });
        else onSelect(f);
      },
    );
  };
  // like a video clip: the left edge cuts the start (the sound stays where it was in time), the right edge the end
  const trim = (e: React.PointerEvent, f: Fx, edge: "start" | "end") => {
    e.stopPropagation();
    const { off, len, full } = fxSpan(f);
    let cut = { t: f.t, off, len };
    drag(
      e,
      (dx) => {
        const d = dx / pps;
        if (edge === "end") cut = { t: f.t, off, len: Math.max(0.05, Math.min(full - off, len + d)) };
        else {
          const by = Math.max(-off, -f.t, Math.min(len - 0.05, d));
          cut = { t: f.t + by, off: off + by, len: len - by };
        }
        setDragged({ id: f.id, ...cut, trim: true });
      },
      () => {
        setDragged(null);
        if (cut.len !== len || cut.off !== off) onChange({ id: f.id, ...cut });
      },
    );
  };

  const { row, rows } = stack(
    sfx.map((f) => {
      const d = dragged?.id === f.id ? dragged : null,
        a = (d?.t ?? f.t) * pps;
      return { a, b: a + Math.max(6, (d?.len ?? fxSpan(f).len) * pps) };
    }),
  );
  return (
    <Lane {...lane} label="Effects" icon={AudioLines} bar="bg-rose-400" rows={rows} volume={volume}>
      {sfx.map((f, k) => {
        const dr = dragged?.id === f.id ? dragged : null,
          sp = fxSpan(f),
          at = dr?.t ?? f.t,
          off = dr?.off ?? sp.off,
          len = dr?.len ?? sp.len;
        return (
          <Fragment key={f.id}>
            {/* while trimming: the whole sound file, faint, so you see which part of it plays */}
            {dr?.trim && (
              <div
                className="pointer-events-none absolute rounded-lg border border-dashed border-rose-400/60 bg-rose-500/10"
                style={clipBox((at - off) * pps, sp.full * pps, row[k])}
              />
            )}
            {/* the clip and, on hover, its Copy / Remove buttons in a small bar ABOVE it (not on it: no click lands there by mistake) */}
            <div
              className={`group absolute hover:z-30 ${askDel === f.id ? "z-30" : ""}`}
              onMouseLeave={() => askDel === f.id && setAskDel(null)}
              style={clipBox(at * pps, Math.max(6, len * pps), row[k])}
            >
              {!dr && (
                <div
                  className={`absolute bottom-full left-0 pb-1 ${askDel === f.id ? "flex" : "hidden group-hover:flex"}`}
                >
                  {askDel === f.id ? (
                    <div
                      role="alertdialog"
                      aria-label={`Remove ${f.name}?`}
                      className="flex items-center gap-1 whitespace-nowrap rounded-md border border-destructive/40 bg-card p-0.5 pl-2 text-[11px] shadow-md"
                    >
                      Remove “{f.name}”?
                      <button
                        className="rounded bg-destructive px-2 py-0.5 font-medium text-white hover:opacity-90"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          setAskDel(null);
                          onChange({ id: f.id, remove: true });
                        }}
                      >
                        Remove
                      </button>
                      <button
                        className="rounded px-2 py-0.5 hover:bg-foreground/10"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setAskDel(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 shadow-md">
                      <button
                        aria-label={`Copy ${f.name} to the playhead`}
                        title="Copy this sound to the playhead (red line)"
                        className="rounded p-1 hover:bg-foreground/10"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onChange({ id: f.id, copy: true, t: Math.abs(t - f.t) > 0.3 ? t : f.t + 1 })}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        aria-label={`Remove ${f.name}`}
                        title="Remove this sound"
                        className="rounded p-1 hover:bg-foreground/10"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setAskDel(f.id)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div
                onPointerDown={(e) => move(e, f)}
                title={`${at.toFixed(1)}s · ${f.name} · plays ${off.toFixed(2)}–${(off + len).toFixed(2)} s of ${sp.full.toFixed(2)} s${f.credit ? ` · ${f.credit}` : f.source === "elevenlabs" ? " · ElevenLabs" : f.source === "procedural" ? " · Offline library" : ""}`}
                className={`absolute inset-0 flex cursor-grab items-center gap-1 overflow-hidden rounded-lg border border-rose-400/40 bg-rose-500/25 pl-2.5 pr-1 text-[11px] hover:bg-rose-500/35 ${selected === f.id ? "ring-2 ring-ring" : ""}`}
              >
                <div
                  aria-label={`Trim the start of ${f.name}`}
                  title="Drag to cut the start of the sound"
                  onPointerDown={(e) => trim(e, f, "start")}
                  className="absolute left-0 top-0 z-10 h-full w-2 cursor-ew-resize hover:bg-foreground/20"
                />
                <div
                  aria-label={`Trim the end of ${f.name}`}
                  title="Drag to set how long it plays"
                  onPointerDown={(e) => trim(e, f, "end")}
                  className="absolute right-0 top-0 z-10 h-full w-2 cursor-ew-resize hover:bg-foreground/20"
                />
                <span className="absolute inset-y-0 left-0 w-[3px] bg-rose-400" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                {f.volume != null && <span className="shrink-0 font-mono text-[9px] opacity-70">{f.volume}%</span>}
              </div>
            </div>
          </Fragment>
        );
      })}
    </Lane>
  );
}
