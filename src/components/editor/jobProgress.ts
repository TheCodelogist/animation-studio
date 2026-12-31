// How far a job is, read from its log. Times are rough: measured on the first runs.
import type { Job, JobKind, JobOptions } from "./jobInfo";

type Input = {
  kind: JobKind;
  options: JobOptions;
  /** the running job, null before it starts */
  live: Job | null;
  seconds: number;
  /** characters the narrator reads */
  chars: number;
  agent: string;
  canUseCinema: boolean;
};

const sceneTime = (seconds: number) => 540 + 6 * seconds;
export const buildsScene = (kind: JobKind, o: JobOptions) => kind === "voice" && o.voiceMode === "rebuild";

export function estimate({ kind, options: o, live, seconds, chars, canUseCinema }: Omit<Input, "agent">) {
  switch (kind) {
    case "export":
      return 40 + seconds * (o.cinematic ? 4 : 2);
    case "music":
      return o.musicSource === "procedural" ? 1 : 60;
    case "sfx":
      return 120;
    case "script":
      return { lite: 260, fast: 285, thorough: 995 }[o.depth];
    case "voice":
      return 20 + chars / 60 + (buildsScene(kind, o) ? sceneTime(seconds) : 0);
    case "lines":
      return live?.log.some((l) => l.endsWith("is editing the scene")) ? 330 : 30;
    case "scene":
      return sceneTime(seconds);
    case "improve":
      return 300;
    case "render":
      return (30 + seconds * 2) * (o.quality === "4k" ? 3.5 : 1) * (canUseCinema && o.cinematic ? 2 : 1);
  }
}

function stepsOf({ kind, options, live, agent }: Input) {
  const scene = [`${agent} writes the scenes`, "Browser check", "Visual review"];
  switch (kind) {
    case "export":
      return ["Scene and audio inputs", "Clean video and stills", "Audio tracks and player", "ZIP download"];
    case "render":
      return ["Drawing the frames", "Joining the video"];
    case "improve":
      return ["Stills across the video", `${agent} adds detail`, "Browser check"];
    case "scene":
      return scene;
    case "voice":
      return buildsScene(kind, options) ? ["Voice", ...scene] : ["Voice"];
    case "script":
      return [live?.step || "Writing the script"];
    case "lines":
      return [live?.step || "Recording the changed sentences"];
    case "music":
    case "sfx":
      return [live?.step || "Making audio"];
  }
}

/** an export after its frames are drawn: percent and step */
const packing = [
  ["Packaging", 99, 3],
  ["Mixing", 97, 2],
  ["Joining", 95, 1],
] as const;

function currentStep(kind: JobKind, { step, log }: Job, steps: string[], agent: string) {
  const logged = (test: (line: string) => boolean) => log.some(test);
  const checked = () => logged((l) => l.startsWith("scene error") || l.includes("opened in the browser"));
  if (kind === "export")
    return packing.find(([name]) => step.startsWith(name))?.[2] ?? (/frame \d+\/\d+|^Rendering/.test(step) ? 1 : 0);
  if (kind === "render") return step.startsWith("Joining") ? 1 : 0;
  if (kind === "improve") return checked() ? 2 : logged((l) => l.startsWith("[improve]")) ? 1 : 0;
  if (logged((l) => l.startsWith("== Visual review"))) return steps.indexOf("Visual review");
  if (checked()) return steps.indexOf("Browser check");
  return step.startsWith("Writing the scene") ? steps.indexOf(`${agent} writes the scenes`) : 0;
}

export function jobProgress(input: Input & { now: number }) {
  const { kind, live, agent, now } = input;
  const steps = stepsOf(input);
  if (!live) return { steps, at: 0, elapsed: 0, percent: 0, minutesLeft: null };
  const expected = estimate(input),
    elapsed = Math.max(0, (now - new Date(live.started).getTime()) / 1000),
    draws = kind === "render" || kind === "export",
    frame = draws ? /frame (\d+)\/(\d+)/.exec(live.step) : null,
    packed = kind === "export" ? packing.find(([name]) => live.step.startsWith(name))?.[1] : undefined;
  return {
    steps,
    at: currentStep(kind, live, steps, agent),
    elapsed,
    percent:
      packed ??
      (frame
        ? Math.round((+frame[1] / +frame[2]) * 95)
        : Math.min(95, Math.round((elapsed / Math.max(expected, elapsed + 30)) * 100))),
    minutesLeft: frame
      ? Number(/~(\d+) min left/.exec(live.step)?.[1]) || null
      : Math.max(1, Math.ceil((expected - elapsed) / 60)),
  };
}
