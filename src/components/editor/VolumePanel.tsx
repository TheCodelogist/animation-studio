import { useEffect, useState } from "react";
import { Volume2, X } from "lucide-react";
import type { Fx, SoundLane, SoundLevels, SoundTarget } from "./timelineLayout";

// the volume of one lane or one clip. 100 % = standard level (each file is measured and matched to its lane's loudness).
export function VolumePanel({
  target,
  levels,
  sfx,
  sentenceText,
  onLevel,
  onClose,
}: {
  target: SoundTarget;
  levels: SoundLevels;
  sfx: Fx[];
  sentenceText?: string;
  onLevel: (t: SoundTarget, v: number | null) => void;
  onClose: () => void;
}) {
  const laneOf: SoundLane =
    "lane" in target ? target.lane : "sentence" in target ? "narration" : "music" in target ? "music" : "effects";
  const own =
    "lane" in target
      ? levels[target.lane]
      : "sentence" in target
        ? levels.sentences[target.sentence]
        : "music" in target
          ? levels.musicOwn
          : sfx.find((f) => f.id === target.fx)?.volume;
  const isLane = "lane" in target,
    eff = own ?? levels[laneOf];
  const [v, setV] = useState(eff);
  useEffect(() => setV(eff), [eff]);
  const name = isLane
    ? `${laneOf[0].toUpperCase()}${laneOf.slice(1)} lane (all clips without their own volume)`
    : "sentence" in target
      ? `Sentence: “${sentenceText ?? ""}”`
      : "music" in target
        ? "Background music"
        : `Effect: ${sfx.find((f) => f.id === target.fx)?.name ?? ""}`;
  return (
    <div
      className="sticky bottom-0 left-0 z-[90] flex flex-wrap items-center gap-2 border-t border-border bg-card/95 px-3 py-2 text-xs backdrop-blur"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Volume2 className="h-4 w-4 text-primary" />
      <span className="max-w-[340px] truncate font-medium" title={name}>
        {name}
      </span>
      {!isLane && (
        <span className="text-muted-foreground">
          {own == null ? `follows the lane (${levels[laneOf]}%)` : "own volume (overrides the lane)"}
        </span>
      )}
      <input
        type="range"
        min={0}
        max={200}
        step={5}
        value={v}
        aria-label="Volume"
        className="w-40 accent-primary"
        onChange={(e) => setV(+e.target.value)}
        onPointerUp={() => onLevel(target, v)}
        onKeyUp={() => onLevel(target, v)}
      />
      <span className="w-10 text-right font-mono">{v}%</span>
      <button
        className="btn h-7 text-xs"
        title="100 % = the measured standard loudness for this kind of sound"
        onClick={() => onLevel(target, 100)}
      >
        Standard level
      </button>
      {!isLane && own != null && (
        <button className="btn h-7 text-xs" onClick={() => onLevel(target, null)}>
          Follow the lane
        </button>
      )}
      <button className="ml-auto rounded p-1 hover:bg-foreground/10" aria-label="Close" onClick={onClose}>
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
