"use client";
// Ends the running job of a video. The page notices it with its next look at the job.
import { useState } from "react";
import { Loader2, Square } from "lucide-react";

export function StopJob({ id }: { id: string }) {
  const [state, setState] = useState<"ready" | "stopping" | "failed">("ready");
  const stop = async () => {
    setState("stopping");
    const ok = await fetch(`/api/projects/${id}/stop`, { method: "POST", body: "{}" }).then(
      (r) => r.ok,
      () => false,
    );
    if (!ok) setState("failed");
  };
  return (
    <button type="button" className="btn" disabled={state === "stopping"} onClick={stop}>
      {state === "stopping" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />}
      {state === "stopping" ? "Stopping…" : state === "failed" ? "Could not stop. Try again" : "Stop"}
    </button>
  );
}
