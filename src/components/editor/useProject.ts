// The video as the server knows it, read again after every change.
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EditorState } from "./editorState";

export function useProject(id: string) {
  const router = useRouter();
  const [s, setS] = useState<EditorState | null>(null);
  const [missing, setMissing] = useState(false); // no such video: a message instead of the editor
  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${id}/state`),
      r = await res.json();
    if (!res.ok) {
      setMissing(res.status === 404);
      throw new Error(r.error ?? "could not load the video");
    }
    setS(r as EditorState);
    return r as EditorState;
  }, [id]);
  // not ready yet (script, review or build still going): the editor is not the place, the creation flow is
  useEffect(() => {
    if (!s) return;
    const stage = s.project.stage,
      busy = s.job?.status === "running" && (s.job.kind === "script" || s.job.kind === "build");
    if (busy || (stage !== "scene" && stage !== "done" && !s.has.scene)) router.replace(`/create?project=${id}`);
  }, [s, id, router]);
  return { s, setS, missing, load, running: s?.job?.status === "running" };
}
