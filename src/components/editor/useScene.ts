// The live scene in the middle of the editor. Its page is sandboxed (another origin): the editor only talks to it with messages.
import { useEffect, useRef, useState } from "react";
import { directionTracks, type DirectionTracks } from "@/lib/scene/directionTimeline";
import type { Shot } from "./timelineLayout";
import type { Cam } from "./editorState";

type Answer = { image?: string; camera?: Cam } | null;

export function useScene({
  frameKey,
  reloadScene,
  shots,
  mode,
  t,
  voiceAt,
  onError,
}: {
  frameKey: number;
  reloadScene: () => void;
  shots: Shot[];
  mode: "view" | "camera";
  t: number;
  voiceAt?: number;
  onError: (message: string) => void;
}) {
  const ifr = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false),
    [frames, setFrames] = useState(0);
  // what the scene itself reports once loaded: its captions (narration without a voice file) and its shots (cuts)
  const [info, setInfo] = useState<{
    captions: { text: string; start: number; end: number }[];
    shots: { start: number; end: number }[];
  }>({ captions: [], shots: [] });
  const [direction, setDirection] = useState<DirectionTracks>();
  const now = useRef({ shots, mode, t });
  now.current = { shots, mode, t };

  const toScene = (m: object) => ifr.current?.contentWindow?.postMessage({ __editor: true, ...m }, "*");
  const pending = useRef(new Map<number, (v: Answer) => void>());
  const ask = (op: "shot" | "camera") =>
    new Promise<Answer>((res) => {
      const rid = Math.random();
      pending.current.set(rid, res);
      toScene({ op, id: rid });
      setTimeout(() => {
        if (pending.current.delete(rid)) res(null);
      }, 8000);
    });

  // wait for READY, then push the unsaved shots and the current time into the scene
  useEffect(() => {
    setReady(false);
    setDirection(undefined);
  }, [frameKey]);
  const seenVoice = useRef(voiceAt);
  useEffect(() => {
    if (seenVoice.current && voiceAt !== seenVoice.current) reloadScene();
    seenVoice.current = voiceAt;
  }, [voiceAt, reloadScene]); // a new take (from any job, also the chat): new words.js in the scene
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ifr.current?.contentWindow || !e.data?.__scene) return;
      const m = e.data;
      if (m.event === "ready") {
        toScene({ op: "shots", shots: now.current.shots });
        toScene({ op: "mode", mode: now.current.mode });
        toScene({ op: "seek", t: now.current.t });
        setFrames(m.frames ?? 0);
        setReady(true);
        setDirection(directionTracks(m.direction, m.frames));
        const n = (m.frames ?? 0) / 30,
          cuts = [0, ...(m.dissolves ?? []).map((f: number) => f / 30), n];
        setInfo({
          captions: (m.captions ?? []).map((c: { text: string; from: number; to: number }) => ({
            text: c.text,
            start: c.from / 30,
            end: (c.to + 1) / 30,
          })),
          shots: cuts.slice(0, -1).map((a: number, i: number) => ({ start: a, end: cuts[i + 1] })),
        });
      } else if (m.event === "error") onError("The scene did not open: " + m.error);
      else if (m.id != null) {
        const r = pending.current.get(m.id);
        if (r) {
          pending.current.delete(m.id);
          r(m);
        }
      }
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [onError]);
  useEffect(() => {
    if (ready) toScene({ op: "shots", shots });
  }, [shots, ready]);
  useEffect(() => {
    if (ready) toScene({ op: "mode", mode });
  }, [mode, ready]);

  return { ifr, frameKey, ready, frames, info, direction, toScene, ask };
}
export type Scene = ReturnType<typeof useScene>;
