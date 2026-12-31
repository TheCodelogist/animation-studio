"use client";
// The bottom of the editor: play and time, the selected camera hold and the timeline. Drag its grip to make it taller.
import { useEffect, useRef, useState } from "react";
import { Camera, Eye, EyeOff, GripHorizontal, Pause, Play, Trash2 } from "lucide-react";
import { clock } from "@/lib/browser/client";
import { saveJson } from "@/lib/browser/saveNotice";
import { DriftSlider } from "./DriftSlider";
import { Timeline } from "./Timeline";
import type { Shot, SoundTarget } from "./timelineLayout";
import { DOCK, DOCK_MIN, type EditorState } from "./editorState";
import type { Edits } from "./useEdits";
import type { Holds } from "./useHolds";
import type { Marks } from "./useMarks";
import type { Player } from "./usePlayback";
import type { Scene } from "./useScene";

/** the selected camera hold: its time, how much the camera drifts, and Delete */
function HoldBar({ hold, edits, onRemove }: { hold: Shot; edits: Edits; onRemove: () => void }) {
  const withDrift = (drift: number) => edits.cur.shots.map((x) => (x.id === hold.id ? { ...x, drift } : x));
  return (
    <div className="flex items-center gap-3 rounded-lg border border-sky-400/40 bg-sky-500/10 px-2.5 py-1">
      <span className="flex items-center gap-1.5 text-xs font-medium">
        <Camera className="h-3.5 w-3.5 text-sky-500" />
        Camera hold{" "}
        <span className="font-mono text-[11px] text-muted-foreground">
          {(hold.from / 30).toFixed(1)}s – {(hold.to / 30).toFixed(1)}s
        </span>
      </span>
      <DriftSlider
        value={hold.drift === true ? 50 : Number(hold.drift) || 0}
        onChange={(v) => edits.setShots(withDrift(v))}
        onCommit={(before) => edits.remember({ ...edits.cur, shots: withDrift(before) })}
      />
      <button className="btn h-7 px-2 text-destructive" onClick={onRemove} title="Delete this camera hold (Delete key)">
        <Trash2 className="h-3.5 w-3.5" />
        Delete
      </button>
    </div>
  );
}

export function TimelineDock({
  id,
  s,
  load,
  t,
  duration,
  scene,
  player,
  edits,
  holds,
  marks,
  onFxSel,
}: {
  id: string;
  s: EditorState;
  load: () => Promise<EditorState>;
  t: number;
  duration: number;
  scene: Scene;
  player: Player;
  edits: Edits;
  holds: Holds;
  marks: Marks;
  onFxSel: (id: string | null) => void;
}) {
  const [dock, setDock] = useState(DOCK); // its height, remembered per browser
  const dragY = useRef<{ y0: number; h0: number } | null>(null);
  useEffect(() => {
    const v = Number(localStorage.getItem("timelineHeight"));
    if (v >= DOCK_MIN) setDock(v);
  }, []);
  const resize = (height: number) => {
    setDock(height);
    localStorage.setItem("timelineHeight", String(height));
  };
  const [showDirection, setShowDirection] = useState(false);
  useEffect(() => {
    try {
      setShowDirection(localStorage.getItem("showDirection") === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);
  // a lane's volume or one clip's (null = the clip follows its lane again)
  const setLevel = (tg: SoundTarget, volume: number | null) => {
    const [action, body] =
      "lane" in tg
        ? ["level", { lane: tg.lane, volume }]
        : "sentence" in tg
          ? ["level", { sentence: tg.sentence, volume }]
          : "music" in tg
            ? ["music-options", { volume }]
            : ["sfx-options", { id: tg.fx, volume }];
    void saveJson(`/api/projects/${id}/${action}`, { method: "POST", body: JSON.stringify(body) }, true).then(load);
  };
  return (
    <>
      {/* timeline dock: drag the grip to make it taller (double-click resets), remembered per browser */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize timeline"
        title="Drag to resize the timeline · double-click to reset"
        className="group mx-3 flex h-3 shrink-0 cursor-row-resize touch-none items-center justify-center rounded text-muted-foreground/60 hover:bg-muted/60"
        onDoubleClick={() => resize(DOCK)}
        // pointer capture: the drag keeps going when the pointer crosses the 3D stage (an iframe would swallow the events)
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          dragY.current = { y0: e.clientY, h0: dock };
        }}
        onPointerMove={(e) => {
          const d = dragY.current;
          if (d) resize(Math.max(DOCK_MIN, Math.min(innerHeight - 260, d.h0 + d.y0 - e.clientY)));
        }}
        onPointerUp={() => {
          dragY.current = null;
        }}
      >
        <GripHorizontal className="h-3 w-5" />
      </div>
      <div
        className="mx-3 mb-3 flex shrink-0 flex-col gap-2 overflow-hidden rounded-lg border border-border bg-recessed p-2"
        style={{ height: dock }}
      >
        {/* three columns: play and time in the middle (like a video player), the selected camera hold on the right */}
        <div className="grid sm:grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-border bg-card/80 p-2">
          <div>
            {scene.direction && (
              <button
                type="button"
                aria-pressed={showDirection}
                title="Show or hide read-only direction tracks"
                className={`btn ${showDirection ? "btn-on" : ""}`}
                onClick={() => {
                  setShowDirection(!showDirection);
                  try {
                    localStorage.setItem("showDirection", showDirection ? "0" : "1");
                  } catch {
                    /* session only */
                  }
                }}
              >
                {showDirection ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
                Direction tracks
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button className="btn btn-primary" disabled={!scene.ready} onClick={player.toggle}>
              {player.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {player.playing ? "Pause" : "Play"}
            </button>
            <span className="font-mono text-xs tabular-nums">
              {clock(t)} / {clock(duration)}
            </span>
          </div>
          <div className="flex min-w-0 justify-end">
            {holds.selected && <HoldBar hold={holds.selected} edits={edits} onRemove={holds.remove} />}
          </div>
        </div>
        <Timeline
          duration={duration}
          t={t}
          words={s.words}
          voice={s.voice}
          scene={scene.info}
          music={s.has.music ? { name: s.music.name ?? "Music", volume: s.music.volume ?? s.levels.music } : null}
          sfx={s.sfx}
          marks={marks.on ? marks.list : []}
          onMark={(id) => {
            const m = marks.list.find((x) => x.id === id);
            if (m) marks.open(m);
          }}
          direction={showDirection ? scene.direction : undefined}
          levels={{ ...s.levels, musicOwn: s.music.volume }}
          onLevel={setLevel}
          onSfx={edits.editFx}
          onFxSel={onFxSel}
          shots={edits.cur.shots}
          sel={holds.sel}
          onSel={holds.setSel}
          onSeek={player.seek}
          onDrag={edits.setShots}
          onDragEnd={(shots) => edits.remember({ shots, version: edits.cur.version })}
        />
      </div>
    </>
  );
}
