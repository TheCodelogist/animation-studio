"use client";
// A video that is being made: writing, review, then building. The editor takes over when the scene is ready.
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { NoVideo } from "@/components/ui/NoVideo";
import { Stepper } from "@/components/ui/Stepper";
import { projectDoor } from "@/lib/projects/createFlow";
import { Frame } from "./Frame";
import { type State } from "./state";
import { Writing } from "./Writing";
import { Building } from "./Building";
import { Review } from "./Review";

export function Flow({ id }: { id: string }) {
  const router = useRouter();
  const [s, setS] = useState<State | null>(null),
    [missing, setMissing] = useState(false);
  const load = useCallback(
    () =>
      fetch(`/api/projects/${id}/state`).then(async (r) => {
        const x = await r.json();
        if (!r.ok) {
          setMissing(r.status === 404);
          return null;
        }
        setS(x as State);
        return x as State;
      }),
    [id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const writing = s?.job?.kind === "script" && s.job.status === "running";
  const building = s?.job?.kind === "build" && s.job.status === "running";
  // fast while a job runs; slowly otherwise, so a build started elsewhere (another tab) still shows up here
  useEffect(() => {
    const iv = setInterval(load, writing || building ? 2000 : 6000);
    return () => clearInterval(iv);
  }, [writing, building, load]);
  // past the review (voice or scene exists, or the build finished): this page is done, the editor takes over
  // the editor opens only when the animation is ready: the scene exists and passed the browser check
  const stage = (s?.project as { stage?: string } | undefined)?.stage;
  const buildFailed = s?.job?.kind === "build" && s.job.status === "error";
  const done = !!s && !writing && !building && !buildFailed && (stage === "scene" || stage === "done");
  useEffect(() => {
    if (done) router.replace(`/p/${id}?created=1`);
  }, [done, id, router]);
  if (missing) return <NoVideo />;
  if (s && (building || buildFailed))
    return (
      <>
        <Stepper door={projectDoor(s)} phase="building" />
        <Building
          s={s}
          retry={() =>
            fetch(`/api/projects/${id}/build`, { method: "POST", body: JSON.stringify({ confirmed: true }) }).then(load)
          }
        />
      </>
    );
  if (!s || done)
    return (
      <Frame>
        <div className="p-10 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto h-5 w-5 animate-spin" />
        </div>
      </Frame>
    );
  if (writing)
    return (
      <>
        <Stepper door="idea" phase="writing" />
        <Writing s={s} />
      </>
    );
  if (s.job?.kind === "script" && s.job.status === "error" && !s.narration)
    return (
      <Frame>
        <div className="space-y-3 p-6">
          {!s.job.stopped && <p className="font-semibold text-destructive">The script could not be written.</p>}
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap text-xs">{s.job.error}</pre>
          <div className="flex gap-2">
            <button className="btn" onClick={() => router.push("/create")}>
              ← New idea
            </button>
            <button
              className="btn btn-primary"
              onClick={() => fetch(`/api/projects/${id}/script`, { method: "POST", body: "{}" }).then(load)}
            >
              Try again
            </button>
          </div>
        </div>
      </Frame>
    );
  return (
    <>
      <Stepper door={projectDoor(s)} phase="review" />
      <Review s={s} />
    </>
  );
}
