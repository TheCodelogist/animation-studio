"use client";
// Plays a scene live (no render needed): the sandboxed scene page is driven frame by frame through the same messages
// the editor uses, with the saved camera holds. Muted, loops.
import { useEffect, useRef, useState } from "react";

export function LivePreview({ id, onReady, paused = false }: { id: string; onReady?: () => void; paused?: boolean }) {
  const ifr = useRef<HTMLIFrameElement>(null),
    [ok, setOk] = useState(false);
  const elapsed = useRef(0);
  const [frames, setFrames] = useState(0);
  useEffect(() => {
    if (!frames || paused) return;
    let raf = 0,
      last = performance.now();
    const loop = (now: number) => {
      elapsed.current = (elapsed.current + (now - last) / 1000) % (frames / 30);
      last = now;
      ifr.current?.contentWindow?.postMessage({ __editor: true, op: "seek", t: elapsed.current }, "*");
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [frames, paused]);
  useEffect(() => {
    const to = (m: object) => ifr.current?.contentWindow?.postMessage({ __editor: true, ...m }, "*");
    const on = async (e: MessageEvent) => {
      if (e.source !== ifr.current?.contentWindow || !e.data?.__scene || e.data.event !== "ready") return;
      const cam = await fetch(`/files/p/${id}/edit/camera.json`)
        .then((r) => r.json())
        .catch(() => ({ shots: [] }));
      to({ op: "shots", shots: cam.shots ?? [] });
      setFrames(Number(e.data.frames) || 0);
      setOk(true);
      onReady?.();
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [id, onReady]);
  return (
    <iframe
      ref={ifr}
      sandbox="allow-scripts"
      tabIndex={-1}
      aria-hidden
      src={`/files/p/${id}/scene/index.html`}
      className={`pointer-events-none absolute inset-0 h-full w-full border-0 transition-opacity duration-300 ${ok ? "opacity-100" : "opacity-0"}`}
    />
  );
}
