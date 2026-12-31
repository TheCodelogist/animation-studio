"use client";
// The editor's step buttons and Render open this popup instead of running at once:
// 1. confirm: what will happen, what changes, how long, what it costs, options;  2. progress (steps, time, what the agent is doing);
// 3. done or error (with Try again). Script rewrites go to the creation flow instead (writing -> review -> build).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { soundDefaults } from "@/lib/sound/soundSources";
import type { LookDraft } from "@/lib/styles/saveLook";
import { LookPicker, type LookProject } from "@/components/styles/LookPicker";
import { sentencesOf } from "@/lib/script/sentences";
import { jobInfo, type Job, type JobKind, type JobOptions, type Quality, type StartOpts } from "./jobInfo";
import { EffectOptions, MusicOptions, RenderOptions, ScriptOptions, VoiceOptions } from "./JobOptions";
import { JobDone, JobRunning } from "./JobPhases";
import { buildsScene, estimate, jobProgress } from "./jobProgress";

export function JobDialog({
  voiceStale,
  canUseCinema,
  defaults,
  hasKey,
  agent,
  kind,
  job,
  narration,
  seconds,
  hasScene,
  hasVoice = true,
  id,
  project,
  refs,
  onStart,
  onClose,
  onOpenVideo,
  follow = false,
  startQuality = "1080p",
}: {
  voiceStale?: boolean;
  defaults: ReturnType<typeof soundDefaults>;
  hasKey: boolean;
  agent: string;
  kind: JobKind;
  job: Job | null;
  narration: string;
  seconds: number;
  hasScene: boolean;
  hasVoice?: boolean;
  id: string;
  project: LookProject & { title: string; cinematic?: boolean };
  canUseCinema: boolean;
  refs: string[];
  /** open straight on the progress of a job that is already running (started elsewhere, or before a page reload) */
  follow?: boolean;
  /** the render size chosen when the popup opens */
  startQuality?: Quality;
  onStart: (o: StartOpts) => Promise<string | null>;
  onClose: () => void;
  onOpenVideo: (q: Quality) => void;
}) {
  const [phase, setPhase] = useState<"confirm" | "running" | "done" | "error">(follow ? "running" : "confirm");
  const [o, setOptions] = useState<JobOptions>({
    depth: "lite",
    method: "auto",
    // a new voice is fitted to the scene that exists (cheap); rebuilding the scene is the costly option
    voiceMode: follow && job?.kind === "build" ? "rebuild" : hasScene ? "tight" : "plain",
    only: [],
    tones: {},
    musicPrompt: project.music?.prompt ?? "",
    musicSource: defaults.music,
    bed: "warm",
    sfxSource: defaults.effects,
    quality: startQuality,
    cinematic: project.cinematic === true,
  });
  const set = (change: Partial<JobOptions>) => setOptions((old) => ({ ...old, ...change }));
  const [look, setLook] = useState<LookDraft | null>(null);
  const sents = sentencesOf(narration.trim());
  const chars =
    o.voiceMode === "part" && hasVoice ? o.only.reduce((n, i) => n + (sents[i]?.length ?? 0), 0) : narration.length;
  const alsoScene = buildsScene(kind, o),
    showLook = kind === "scene" || alsoScene;
  const freeMusic = kind === "music" && o.musicSource === "free",
    offlineMusic = kind === "music" && o.musicSource === "procedural",
    offlineEffects = kind === "sfx" && o.sfxSource === "procedural";
  const [suggesting, setSuggesting] = useState(false);
  const suggestMusic = async () => {
    setSuggesting(true);
    setErr("");
    try {
      const response = await fetch(`/api/projects/${id}/music-suggest`, { method: "POST", body: "{}" });
      const result = await response.json();
      if (result.prompt) set({ musicPrompt: result.prompt });
      else setErr(result.error || "No suggestion received. Try again.");
    } catch {
      setErr("Could not get a suggestion. Try again.");
    } finally {
      setSuggesting(false);
    }
  };
  const [err, setErr] = useState(""),
    [now, setNow] = useState(Date.now()),
    [ran, setRan] = useState<string | null>(follow ? (job?.kind ?? null) : null);
  const info = jobInfo(agent)[kind];
  // follow the job this popup started (its kind may be "build" for voice + scene)
  useEffect(() => {
    if (phase !== "running" || !job || job.kind !== ran) return;
    if (job.status === "done") setPhase("done");
    else if (job.status === "error") {
      setErr(job.error ?? "Failed.");
      setPhase("error");
    }
  }, [job, phase, ran]);
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && phase !== "running" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [phase, onClose]);

  const [starting, setStarting] = useState(false);
  const start = async () => {
    setStarting(true);
    setErr("");
    const started = alsoScene ? "build" : kind;
    try {
      const e = await onStart({
        ...o,
        cinematic: canUseCinema ? o.cinematic : undefined,
        look: showLook && look ? look : undefined,
      });
      if (e) {
        setErr(e);
        setPhase("error");
        return;
      }
      setRan(started);
      setPhase("running");
    } catch (error) {
      // Keep the confirmation form mounted so a failed save can be corrected and retried.
      setErr(error instanceof Error ? error.message : "Could not start the job.");
    } finally {
      setStarting(false);
    }
  };

  const live = job && phase === "running" && job.kind === ran ? job : null;
  const input = { kind, options: o, live, seconds, chars, agent, canUseCinema };
  const expected = estimate(input);

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-6"
      role="dialog"
      aria-modal="true"
      aria-label={info.title}
      onClick={() => phase !== "running" && onClose()}
    >
      <div
        className={`max-h-[90vh] w-full space-y-4 overflow-auto rounded-xl border border-border bg-card p-5 shadow-2xl ${phase === "confirm" && showLook ? "max-w-3xl" : "max-w-lg"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-semibold">{info.title}</div>
            {phase === "confirm" && <p className="mt-1 text-sm text-muted-foreground">{info.what}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label={phase === "running" ? "Hide (it keeps running)" : "Close"}
            title={
              phase === "running" ? "Hide: the job keeps running; click the status at the top to see it again" : "Close"
            }
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {phase === "confirm" && (
          <>
            <ul className="space-y-1 text-xs">
              {info.changes.map((c) => (
                <li key={c} className="flex gap-1.5">
                  <span className="text-muted-foreground">•</span>
                  {c}
                </li>
              ))}
            </ul>
            {kind === "script" && <ScriptOptions o={o} set={set} />}
            {kind === "voice" && hasScene && (
              <VoiceOptions
                o={o}
                set={set}
                agent={agent}
                seconds={seconds}
                hasVoice={hasVoice}
                voiceStale={voiceStale}
                sentences={sents}
              />
            )}
            {kind === "music" && (
              <MusicOptions
                o={o}
                set={set}
                agent={agent}
                suggesting={suggesting}
                busy={suggesting || starting}
                onSuggest={() => void suggestMusic()}
              />
            )}
            {kind === "sfx" && <EffectOptions o={o} set={set} standard={defaults.effects} />}
            {kind === "render" && <RenderOptions o={o} set={set} canUseCinema={canUseCinema} />}
            {showLook && (
              <div className="rounded-xl border border-border p-4">
                <LookPicker agent={agent} id={id} project={project} existingRefs={refs} onChange={setLook} compact />
              </div>
            )}
            <div className="rounded-lg bg-muted/50 p-2.5 text-xs text-muted-foreground">
              {freeMusic ? (
                `Timing varies with the search and downloads · up to two calls on your ${agent} plan · no ElevenLabs credit`
              ) : offlineMusic ? (
                "Generated locally in seconds"
              ) : offlineEffects ? (
                "Generated locally once the timing is ready"
              ) : (
                <>
                  Takes about <b className="text-foreground">{Math.max(1, Math.round(expected / 60))} min</b>
                </>
              )}
              {kind === "voice" && !hasKey && " · no ElevenLabs key: estimated word timing, no voice"}
              {kind === "voice" && hasKey && (
                <>
                  {" "}
                  · uses about <b className="text-foreground">{chars.toLocaleString()} characters</b> of ElevenLabs
                  credit
                </>
              )}
              {kind === "sfx" && o.sfxSource === "elevenlabs" && <> · uses ElevenLabs sound-effect credit</>}
              {kind === "music" && o.musicSource === "elevenlabs" && (
                <>
                  {" "}
                  · uses ElevenLabs credit for about{" "}
                  <b className="text-foreground">{Math.min(300, Math.round(seconds + 10))} s</b> per take. If the note
                  density misses the target, the app makes one more paid take
                </>
              )}
              .{["script", "scene", "improve", "sfx"].includes(kind) && ` This may use your ${agent} plan.`}
              {kind === "script" && " Then you go to the review screen."}
            </div>
            {err && (
              <p role="alert" className="text-sm text-destructive">
                {err}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button className="btn" onClick={onClose}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={
                  starting ||
                  suggesting ||
                  (showLook && !look) ||
                  (kind === "voice" && o.voiceMode === "part" && !o.only.length)
                }
                onClick={start}
              >
                {kind === "voice"
                  ? o.voiceMode === "part"
                    ? `Make ${o.only.length || ""} sentence${o.only.length === 1 ? "" : "s"} again`
                    : "Make the voice again"
                  : "Start"}
              </button>
            </div>
          </>
        )}

        {phase === "running" && (
          <JobRunning
            id={id}
            progress={jobProgress({ ...input, now })}
            step={live?.step ?? ""}
            last={live?.log.findLast((l) => !l.startsWith("=="))}
            drawing={kind === "render" || kind === "export"}
            showTime={!freeMusic}
          />
        )}
        {phase === "done" && (
          <JobDone id={id} kind={kind} onOpenVideo={onOpenVideo} onClose={onClose} title={project.title} options={o} />
        )}
        {phase === "error" && (
          <>
            {!job?.stopped && <p className="text-sm font-medium text-destructive">This did not finish.</p>}
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-background p-2 text-[11px] text-muted-foreground">
              {err}
            </pre>
            <div className="flex justify-end gap-2">
              <button className="btn" onClick={onClose}>
                Close
              </button>
              <button className="btn btn-primary" disabled={starting} onClick={start}>
                Try again
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
