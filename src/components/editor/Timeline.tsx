"use client";
// Playback, editable audio and camera holds, and optional read-only direction tracks.
import { useEffect, useRef, useState } from "react";
import { CircleDot, Clapperboard, FileText, Music } from "lucide-react";
import type { DirectionTracks } from "@/lib/scene/directionTimeline";
import { clock } from "@/lib/browser/client";
import { CameraLane } from "./TimelineCamera";
import { DirectionLanes } from "./TimelineDirection";
import { EffectsLane, type FxChange } from "./TimelineEffects";
import { Lane } from "./TimelineLane";
import { VoiceLane, type Voice } from "./TimelineVoice";
import { VolumePanel } from "./VolumePanel";
import {
  clipBox,
  drag,
  LABEL,
  sentences,
  stack,
  ticks,
  type Fx,
  type Shot,
  type SoundLane,
  type SoundLevels,
  type SoundTarget,
  type Word,
} from "./timelineLayout";

export function Timeline({
  duration,
  t,
  words,
  voice,
  scene,
  direction,
  music,
  sfx = [],
  onSfx,
  marks = [],
  onMark,
  levels,
  onLevel,
  shots,
  sel,
  onSel,
  onSeek,
  onDrag,
  onDragEnd,
  onFxSel,
}: {
  duration: number;
  t: number;
  words: Word[];
  direction?: DirectionTracks;
  voice?: Voice | null;
  scene: { captions: { text: string; start: number; end: number }[]; shots: { start: number; end: number }[] };
  music: { name: string; volume: number } | null;
  sfx?: Fx[];
  onSfx?: (change: FxChange) => void;
  marks?: { id: string; t: number; text: string }[];
  onMark?: (id: string) => void; // "Mark for Claude" notes, only while marking is on
  levels?: SoundLevels;
  onLevel?: (target: SoundTarget, volume: number | null) => void;
  shots: Shot[];
  sel: string | null;
  onSel: (id: string | null) => void;
  onSeek: (t: number) => void;
  onDrag: (s: Shot[]) => void;
  onDragEnd: (before: Shot[]) => void;
  onFxSel?: (id: string | null) => void; // the clicked effect (for copy / paste)
}) {
  const [pps, setPps] = useState(40);
  const ref = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null);
  // fit the whole video into the visible width when it opens (and when its length changes)
  const fit = () => {
    const w = box.current?.clientWidth ?? 0;
    if (w && duration > 0) setPps(Math.max(4, Math.min(220, (w - LABEL - 24) / duration)));
  };
  useEffect(fit, [duration]);
  const width = Math.max(duration * pps + 80, 400);
  const dot = (t: number) => Math.min(Math.max(12, t * pps), duration * pps - 12); // a 24 px marker at 0 s or at the end stays whole
  const timeAt = (e: { clientX: number }) => (e.clientX - ref.current!.getBoundingClientRect().left) / pps;
  const scrub = (e: React.PointerEvent) => {
    onSel(null);
    onSeek(timeAt(e));
    drag(e, (_, m) => onSeek(timeAt(m)));
  };
  const [snd, setSnd] = useState<SoundTarget | null>(null); // the lane or clip whose volume is being set
  const pick = (e: React.PointerEvent, target: SoundTarget, at: number) => {
    e.stopPropagation();
    onSel(null);
    setSnd(target);
    onSeek(at);
  };
  useEffect(() => {
    onFxSel?.(snd && "fx" in snd ? snd.fx : null);
  }, [snd, onFxSel]);
  const volumeOf = (lane: SoundLane) =>
    levels && {
      percent: levels[lane],
      selected: !!snd && "lane" in snd && snd.lane === lane,
      onClick: () => {
        onSel(null);
        setSnd({ lane });
      },
    };
  const lane = { width, onScrub: scrub };
  const lines = words.length ? sentences(words) : scene.captions;
  // clips in px as drawn, so a short clip's smallest width counts too when they are put into rows
  const shotClips = scene.shots.map((s) => ({ a: s.start * pps, w: Math.max(8, (s.end - s.start) * pps - 2) })),
    lineClips = lines.map((s) => ({ a: s.start * pps, w: Math.max(8, (s.end - s.start) * pps) }));
  const rowsOf = (clips: { a: number; w: number }[]) => stack(clips.map(({ a, w }) => ({ a, b: a + w })));
  const shotRows = rowsOf(shotClips),
    lineRows = rowsOf(lineClips);
  return (
    <div
      ref={box}
      className="relative min-h-0 flex-1 overflow-auto rounded-md border border-border bg-card"
      onWheel={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setPps((p) => Math.max(4, Math.min(220, p * (e.deltaY < 0 ? 1.15 : 0.87))));
        }
      }}
    >
      <div
        className="sticky top-0 z-[86] grid border-b border-border bg-card"
        style={{ gridTemplateColumns: `${LABEL}px 1fr` }}
      >
        <div className="sticky left-0 z-50 flex items-center gap-1 border-r border-border bg-card px-2">
          <button
            className="h-6 shrink-0 rounded border border-border bg-background/60 px-1.5 text-[11px] font-medium"
            onClick={fit}
            title="Fit the whole video in view"
          >
            Fit
          </button>
          <input
            type="range"
            min={4}
            max={220}
            value={pps}
            onChange={(e) => setPps(+e.target.value)}
            className="min-w-0 flex-1 accent-primary"
            title="Zoom (Ctrl/⌘ + scroll)"
          />
        </div>
        <div ref={ref} className="relative h-9 cursor-crosshair" style={{ width }} onPointerDown={scrub}>
          {ticks(duration, pps).map((s) => (
            <div key={s} className="absolute top-0 h-full border-l border-border/60" style={{ left: s * pps }}>
              <span className="absolute left-1 top-1 whitespace-nowrap font-mono text-[9px] text-muted-foreground">
                {clock(s).replace(/\.\d$/, "")}
              </span>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-y-0 z-[48]" style={{ left: t * pps }}>
            <div className="h-full w-[2px] -translate-x-1/2 bg-destructive" />
            <span
              style={{ transform: `translateX(calc(-1 * min(50%, ${t * pps}px)))` }}
              className="absolute top-1 rounded-md bg-destructive px-2 py-0.5 font-mono text-[11px] font-semibold text-white"
            >
              {clock(t)}
            </span>
          </div>
        </div>
      </div>
      <div className="relative">
        <Lane {...lane} label="Shots" icon={Clapperboard} bar="bg-violet-400" rows={shotRows.rows}>
          {scene.shots.map((s, i) => (
            <div
              key={i}
              title={`Shot ${i + 1}: ${s.start.toFixed(1)}s – ${s.end.toFixed(1)}s`}
              className="absolute flex items-center overflow-hidden rounded-lg border border-violet-400/40 bg-violet-500/25 pl-3 pr-2 text-[11px]"
              style={clipBox(shotClips[i].a, shotClips[i].w, shotRows.row[i])}
            >
              <span className="absolute inset-y-0 left-0 w-[3px] bg-violet-400" />
              <span className="truncate font-semibold">Shot {i + 1}</span>
            </div>
          ))}
        </Lane>
        <Lane {...lane} label="Script" icon={FileText} bar="bg-ready" rows={lineRows.rows}>
          {lines.map((s, i) => {
            const own = levels?.sentences[i];
            return (
              <div
                key={i}
                title={s.text}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSeek(s.start);
                }}
                className="absolute flex cursor-pointer items-center gap-1 overflow-hidden rounded-lg border border-ready/30 bg-ready/20 pl-3 pr-2 text-[11px] hover:bg-ready/30"
                style={clipBox(lineClips[i].a, lineClips[i].w, lineRows.row[i])}
              >
                <span className="absolute inset-y-0 left-0 w-[3px] bg-ready" />
                <span className="min-w-0 flex-1 truncate">{s.text}</span>
                {own != null && <span className="shrink-0 font-mono text-[9px] opacity-70">{own}%</span>}
              </div>
            );
          })}
        </Lane>
        {direction && (
          <DirectionLanes
            lane={lane}
            tracks={direction}
            pps={pps}
            onPick={(at) => {
              onSel(null);
              onSeek(at);
            }}
          />
        )}
        {voice && words.length > 0 && (
          <VoiceLane
            lane={lane}
            voice={voice}
            words={words}
            duration={duration}
            pps={pps}
            levels={levels}
            volume={volumeOf("narration")}
            selected={snd && "sentence" in snd ? snd.sentence : null}
            onPick={(e, sentence, at) => pick(e, { sentence }, at)}
          />
        )}
        {music && (
          <Lane {...lane} label="Music" icon={Music} bar="bg-attention" volume={volumeOf("music")}>
            <div
              title={music.name}
              onPointerDown={(e) => pick(e, { music: true }, timeAt(e))}
              className={`absolute flex cursor-pointer items-center overflow-hidden rounded-lg border border-attention/30 bg-attention/20 pl-3 pr-2 text-[11px] hover:bg-attention/30 ${snd && "music" in snd ? "ring-2 ring-ring" : ""}`}
              style={clipBox(0, Math.max(8, duration * pps - 2))}
            >
              <span className="absolute inset-y-0 left-0 w-[3px] bg-attention" />
              <span className="truncate font-medium">
                ♪ {music.name}
                {levels?.musicOwn != null ? ` · own volume ${levels.musicOwn}%` : ""}
              </span>
            </div>
          </Lane>
        )}
        {marks.length > 0 && (
          <Lane {...lane} label="Marked for chat" icon={CircleDot} bar="bg-red-500">
            {marks.map((m, i) => (
              <button
                key={m.id}
                title={`${clock(m.t)} · ${m.text || "no text yet"}`}
                aria-label={`Mark ${i + 1} at ${clock(m.t)}: ${m.text || "no text yet"}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onMark?.(m.id)}
                className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-card hover:scale-110"
                style={{ left: dot(m.t) }}
              >
                {i + 1}
              </button>
            ))}
          </Lane>
        )}
        {sfx.length > 0 && (
          <EffectsLane
            lane={lane}
            sfx={sfx}
            t={t}
            duration={duration}
            pps={pps}
            volume={volumeOf("effects")}
            selected={snd && "fx" in snd ? snd.fx : null}
            onSelect={(f) => {
              onSeek(f.t);
              setSnd({ fx: f.id });
            }}
            onChange={(change) => onSfx?.(change)}
          />
        )}
        <CameraLane
          lane={lane}
          shots={shots}
          duration={duration}
          pps={pps}
          onDrag={onDrag}
          onDragEnd={onDragEnd}
          selected={sel}
          onSelect={onSel}
        />
        <div className="pointer-events-none absolute inset-y-0 z-40" style={{ left: LABEL + t * pps }}>
          <div className="h-full w-[2px] -translate-x-1/2 bg-destructive" />
        </div>
      </div>
      {snd && levels && onLevel && (
        <VolumePanel
          target={snd}
          levels={levels}
          sfx={sfx}
          sentenceText={"sentence" in snd ? lines[snd.sentence]?.text : undefined}
          onLevel={onLevel}
          onClose={() => setSnd(null)}
        />
      )}
    </div>
  );
}
