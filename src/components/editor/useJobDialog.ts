// The confirm and progress popup of a step button or Render, and the request each step sends.
import { useEffect, useRef, useState } from "react";
import { kindOf } from "./EditorTopBar";
import type { JobKind, Quality, StartOpts } from "./jobInfo";
import type { EditorState } from "./editorState";

export function useJobDialog(job: EditorState["job"] | undefined) {
  const [kind, setKind] = useState<JobKind | null>(null);
  const [following, setFollowing] = useState(false); // the popup shows a job that was already running
  const [quality, setQuality] = useState<Quality>("1080p");
  const open = (kind: JobKind, follow = false, quality: Quality = "1080p") => {
    setQuality(quality);
    setFollowing(follow);
    setKind(kind);
  };
  const close = () => {
    setKind(null);
    setFollowing(false);
  };
  // a long job is running when the editor opens (started elsewhere or before a reload): show its progress at once
  const shownFor = useRef<string | null>(null);
  useEffect(() => {
    if (job?.status !== "running" || job.kind === "chat" || job.kind === "script") return;
    if (kind || shownFor.current === job.started) return;
    shownFor.current = job.started;
    open(kindOf(job.kind), true);
  }, [job, kind]);
  return { kind, following, quality: following && job?.quality ? job.quality : quality, open, close };
}

/** the API action of a step and its request body */
export function stepRequest(kind: JobKind, o: StartOpts): [action: string, body: object] {
  switch (kind) {
    case "sfx":
      return ["sfx", { source: o.sfxSource }];
    case "music":
      return ["music", { source: o.musicSource, bed: o.bed, prompt: o.musicPrompt }];
    case "script":
      return ["script", { depth: o.depth, method: o.method }];
    case "render":
      return ["render", { quality: o.quality, cinematic: o.cinematic }];
    case "voice":
      if (o.voiceMode === "rebuild") return ["build", { forceVoice: true }];
      if (o.voiceMode === "part") return ["voice", { only: o.only, tones: o.tones }];
      return ["voice", { fit: o.voiceMode === "fit", tight: o.voiceMode === "tight" }];
    default:
      return [kind, {}];
  }
}
