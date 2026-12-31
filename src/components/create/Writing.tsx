"use client";
// The steps of the script process, with what each one has produced so far.
import { useEffect, useState } from "react";
import { StopJob } from "@/components/ui/StopJob";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { agents } from "@/lib/agents/chat";
import { friendly, mmss } from "@/lib/browser/client";
import { currentActivity } from "@/lib/projects/createFlow";
import { Frame } from "./Frame";
import { type State } from "./state";

// Progress key, label, description and estimated seconds.
type WritingStep = [string, string, string, number];

const gateStep = (key: string): WritingStep => [key, "Gate", "Checks length, structure, plain English and sources", 5];

const factStep = (key: string): WritingStep => [
  key,
  "Fact check",
  "Checks uncertain or approximate facts and gate warnings when needed",
  15,
];

const LITE: WritingStep[] = [
  ["1 ·", "Facts", "Finds sourced facts for the story", 150],
  ["2 ·", "Script", "Writes the whole script and chooses an opening", 90],
  gateStep("3 ·"),
  factStep("4 ·"),
];

const STEPS: WritingStep[] = [
  ["1-3", "Facts, story frames, hooks", "Finds sourced facts and drafts story frames and hooks", 170],
  ["4 ·", "Persona check", "Four simulated viewers flag misleading, boring or unfilmable ideas", 30],
  ["5 · Blind", "Blind tournaments", "Compares up to six hooks and four frames in both orders", 10],
];

const FAST: WritingStep[] = [
  ...STEPS,
  ["5 · Full", "Full script", "Writes the script from the winning hook and frame", 45],
  gateStep("7 ·"),
  factStep("8 ·"),
  ["9 ·", "Delivery", "Applies any fixes and writes the final script", 10],
];

const THOROUGH: WritingStep[] = [
  ...STEPS,
  ["5 · First", "First 10 seconds", "Tests up to four openings", 35],
  ["5 · Full", "Full script", "Writes the script from the winning opening", 45],
  ["6 ·", "Variants round", "Compares two or three full versions", 600],
  gateStep("7 ·"),
  ["8 ·", "Fresh eyes and fact check", "A fresh reader reviews the script. Facts are checked when needed.", 20],
  ["9 ·", "Fixes and delivery", "Applies review feedback and writes the final script", 80],
];

export function Writing({ s }: { s: State }) {
  const router = useRouter(),
    job = s.job!,
    st = s.story;
  const thorough = s.project.depth === "thorough";
  const flow = thorough ? THOROUGH : s.project.depth === "fast" ? FAST : LITE;
  const at = Math.max(
    0,
    flow.findIndex(([key]) => job.step.startsWith(key)),
  );
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  const elapsed = Math.max(0, (now - new Date(job.started).getTime()) / 1000);
  const W = flow.map((step) => step[3]),
    total = W.reduce((x, y) => x + y, 0);
  const before = W.slice(0, at).reduce((x, y) => x + y, 0);
  // Start at zero and leave room for the current step to finish.
  const done = before + Math.min(W[at] * 0.9, Math.max(0, elapsed - before));
  const pct = Math.min(97, Math.round((done / total) * 100));
  // planned time left, stretched by how this run compares with the plan so far
  const pace = before > 0 ? Math.max(0.5, Math.min(3, elapsed / before)) : 1;
  const left = Math.max(1, Math.round(((total - done) * pace) / 60));
  const lastUseful = currentActivity(job.log);
  const so = [
    st?.facts ? `${st.facts} sourced facts` : "",
    st?.frames ? `${st.frames} story frames` : "",
    st?.hooks ? `${st.hooks} hooks` : "",
    st?.hooksKept ? `${st.hooksKept} hooks and ${st.framesKept} frames passed the viewer check` : "",
    thorough && st?.openings ? `${Math.min(4, st.openings)} openings tested` : "",
    thorough && st?.variants ? `${st.variants} full versions` : "",
  ].filter(Boolean);
  return (
    <Frame>
      <div className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {agents[s.job?.agent ?? s.chatDefaults.defaultAgent]} is writing your script
            </p>
            <h2 className="mt-1 break-words text-lg font-semibold leading-snug">{s.project.title}</h2>
            <div className="mt-1 flex gap-1.5 text-[11px] text-muted-foreground">
              <span className="rounded border border-border px-1.5 py-0.5">
                {s.project.format === "long" ? "16:9 · Long video" : "9:16 · Shorts"}
              </span>
              <span className="rounded border border-border px-1.5 py-0.5">
                {s.project.seconds < 60 ? `${s.project.seconds} s` : `${Math.round(s.project.seconds / 60)} min`}
              </span>
            </div>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <div className="font-mono text-base font-semibold text-foreground">{mmss(elapsed)}</div>
            {left ? `about ${left} min left` : "estimating…"}
          </div>
        </div>
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 flex justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{flow[at][1]}</span>
            <span>{pct}%</span>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <ol className="space-y-0.5">
            {flow.map(([, t, info], i) => (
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
                  <div
                    className={`text-sm ${i < at ? "text-muted-foreground" : i === at ? "font-medium" : "text-muted-foreground"}`}
                  >
                    {t}
                  </div>
                  {i === at && <div className="text-xs text-muted-foreground">{info}</div>}
                  {i === at && lastUseful && (
                    <div className="mt-1 flex items-start gap-1.5 break-words text-[11px] text-primary">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-primary" />
                      {friendly(lastUseful)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <div className="space-y-3">
            <div className="rounded-lg border border-border bg-background p-3">
              <div className="pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                So far
              </div>
              {so.length ? (
                <ul className="space-y-1 text-xs">
                  {so.map((x) => (
                    <li key={x} className="flex gap-1.5">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-ready" />
                      {x}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Results appear here as each step finishes.</p>
              )}
              {st?.leadHook && (
                <div className="mt-3 rounded-md bg-primary/5 p-2 text-xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">Leading hook</div>“
                  {st.leadHook}”
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              You can leave this page — it keeps going. You'll review and edit the script before anything is voiced or
              animated.
            </p>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => router.push("/animations")}>
                Go to Animations
              </button>
              <button className="btn" onClick={() => router.push("/create")}>
                Start another
              </button>
              <StopJob id={s.project.id} />
            </div>
          </div>
        </div>
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">Details</summary>
          <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-md bg-background p-2 font-mono text-[10.5px] text-muted-foreground">
            {job.log.slice(-40).join("\n")}
          </pre>
        </details>
      </div>
    </Frame>
  );
}
