"use client";
// The steps of the scene build.
import { useEffect, useState } from "react";
import { StopJob } from "@/components/ui/StopJob";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { agents } from "@/lib/agents/chat";
import { friendly, mmss } from "@/lib/browser/client";
import { currentActivity, soundStep } from "@/lib/projects/createFlow";
import { Frame } from "./Frame";
import { type State } from "./state";

export function Building({ s, retry }: { s: State; retry: () => void }) {
  const agent = agents[s.job?.agent ?? s.chatDefaults.defaultAgent];
  const manual = s.project.manual;
  const steps = manual
    ? ["Voice", "Prepare the empty scene"]
    : ["Voice", `${agent} writes the scenes`, "Browser check", `${agent} checks the pictures`];
  const router = useRouter(),
    job = s.job!,
    failed = job.status === "error";
  const addingSound = job.step === soundStep;
  if (addingSound) steps.push(soundStep);
  const at = addingSound
    ? steps.length - 1
    : job.step.startsWith("Making the voice")
      ? 0
      : job.log.some((l) => l.startsWith("== Visual review"))
        ? 3
        : job.log.some((l) => l.startsWith("scene error") || l.includes("opened in the browser"))
          ? 2
          : 1;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  const last =
    currentActivity(job.log) ??
    (!manual && at === 1 ? "Building the scenes to match the narration and chosen look." : undefined);
  // rough estimate (measured on the first runs): voice ~1 min, then the scene ~5 min plus ~6 s per second of video
  const video = s.duration || s.project.seconds,
    elapsed = Math.max(0, (now - new Date(job.started).getTime()) / 1000);
  const total = 60 + 300 + 6 * video + 240,
    left = Math.max(60, total - elapsed),
    pct = Math.min(95, Math.round((elapsed / (elapsed + left)) * 100));
  return (
    <Frame>
      <div className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold">
              {manual ? "Preparing your editor" : "Making your animation"}
            </p>
            <h2 className="mt-1 break-words text-lg font-semibold">{s.project.title}</h2>
          </div>
          {!failed && (
            <div className="text-right">
              <div className="font-mono text-base font-semibold">{mmss(elapsed)}</div>
              {!manual && <div className="text-xs text-muted-foreground">about {Math.ceil(left / 60)} min left</div>}
            </div>
          )}
        </div>
        {!failed && !manual && (
          <div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-1000"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between gap-2 text-[11px] text-muted-foreground">
              <span>
                Estimated total: about {Math.round(total / 60)} min for a {mmss(video)} video
              </span>
              <span>{pct}%</span>
            </div>
          </div>
        )}
        <ol className="space-y-0.5">
          {steps.map((t, i) => (
            <li
              key={t}
              className={`flex gap-3 rounded-lg px-3 py-2 ${i === at ? "bg-primary/5 ring-1 ring-primary/30" : ""}`}
            >
              <span className="mt-0.5">
                {i < at ? (
                  <Check className="h-4 w-4 text-ready" />
                ) : i === at ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <span className="block h-4 w-4 rounded-full border border-border" />
                )}
              </span>
              <div className="min-w-0">
                <div className={`text-sm ${i === at ? "font-medium" : "text-muted-foreground"}`}>{t}</div>
                {i === at && last && (
                  <div className="mt-1 flex items-start gap-1.5 break-words text-[11px] text-primary">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-primary" />
                    {friendly(last)}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
        {failed ? (
          <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
            {!job.stopped && <p className="text-sm font-medium text-destructive">This step did not finish.</p>}
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-[11px] text-muted-foreground">
              {job.error}
            </pre>
            <button className="btn btn-primary" onClick={retry}>
              Try again
            </button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            The editor opens automatically when {manual ? "the empty scene" : "the animation"} is ready. You can leave
            this page meanwhile.
          </p>
        )}
        <div className="flex gap-2">
          <button className="btn" onClick={() => router.push("/animations")}>
            Go to Animations
          </button>
          {!failed && <StopJob id={s.project.id} />}
        </div>
      </div>
    </Frame>
  );
}
