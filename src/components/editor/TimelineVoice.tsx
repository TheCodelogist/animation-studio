// The recorded voice: one block with its waveform for each take, and one click area for each sentence's volume.
import { Mic } from "lucide-react";
import { Lane, type LaneFrame, type LaneVolume } from "./TimelineLane";
import { clipBox, sentences, type SoundLevels, type Word } from "./timelineLayout";

export type Voice = {
  rate: number;
  peaks: number[];
  takes: { a: number; b: number; model: string; at: string }[];
};

export function VoiceLane({
  lane,
  voice,
  words,
  duration,
  pps,
  levels,
  volume,
  selected,
  onPick,
}: {
  lane: LaneFrame;
  voice: Voice;
  words: Word[];
  duration: number;
  pps: number;
  levels?: SoundLevels;
  volume?: LaneVolume;
  selected: number | null;
  onPick: (e: React.PointerEvent, sentence: number, at: number) => void;
}) {
  const spoken = sentences(words),
    { takes, peaks, rate } = voice;
  const oneTake = takes.length === 1 && takes[0].a === 0 && takes[0].b >= spoken.length - 1;
  const nameOf = (a: number, b: number) =>
    oneTake
      ? `One take · all ${spoken.length} sentences`
      : a === b
        ? `Sentence ${a + 1}`
        : `Sentences ${a + 1}–${b + 1}`;
  return (
    <Lane {...lane} label="Voice" icon={Mic} bar="bg-teal-500" volume={volume}>
      {takes.map((take, i) => {
        const start = spoken[take.a]?.start ?? 0,
          end = spoken[Math.min(take.b, spoken.length - 1)]?.end ?? duration,
          wave = peaks.slice(Math.floor(start * rate), Math.ceil(end * rate)),
          name = nameOf(take.a, take.b) + (take.model ? ` · ${take.model}` : "");
        return (
          <div
            key={i}
            title={name + (take.at ? ` · ${new Date(take.at).toLocaleString()}` : "")}
            className="absolute overflow-hidden rounded-lg border border-teal-500/40 bg-teal-500/15 text-[11px]"
            style={clipBox(start * pps, Math.max(8, (end - start) * pps))}
          >
            <svg
              className="absolute inset-0 h-full w-full text-teal-600/50"
              viewBox={`0 0 ${Math.max(1, wave.length)} 2`}
              preserveAspectRatio="none"
              aria-hidden
            >
              <path fill="currentColor" d={wave.map((v, x) => `M${x} ${1 - v}h0.8v${2 * v}h-0.8z`).join("")} />
            </svg>
            <span className="absolute inset-y-0 left-0 w-[3px] bg-teal-500" />
            <span className="relative ml-2.5 rounded bg-card/80 px-1 font-medium">{name}</span>
          </div>
        );
      })}
      {spoken.map((s, i) => {
        const own = levels?.sentences[i];
        return (
          <div
            key={`s${i}`}
            title={`Sentence ${i + 1} volume${own != null ? `: ${own}%` : ""} - ${s.text}`}
            onPointerDown={(e) => onPick(e, i, s.start)}
            className={`absolute cursor-pointer rounded-lg hover:bg-teal-500/20 ${selected === i ? "ring-2 ring-ring" : ""}`}
            style={clipBox(s.start * pps, Math.max(8, (s.end - s.start) * pps))}
          >
            {own != null && (
              <span className="absolute bottom-0.5 right-1 rounded bg-card/80 px-0.5 font-mono text-[9px]">{own}%</span>
            )}
          </div>
        );
      })}
    </Lane>
  );
}
