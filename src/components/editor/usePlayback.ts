// Plays the scene with its sound: the voice is the clock, music and effects follow the same mix as the render.
import { musicEnvelope } from "@/lib/sound/soundSync";
import { useEffect, useRef, useState } from "react";
import { fxSpan } from "@/components/editor/timelineLayout";
import type { EditorState } from "@/components/editor/editorState";

export function usePlayback({
  id,
  s,
  t,
  duration,
  setT,
  toScene,
}: {
  id: string;
  s: EditorState | null;
  t: number;
  duration: number;
  setT: (t: number) => void;
  toScene: (message: object) => void;
}) {
  const [playback, setPlayback] = useState<{ from: number } | null>(null);
  const audio = useRef<HTMLAudioElement>(null),
    musicEl = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (!playback) return;
    let raf = 0;
    const t0 = performance.now(),
      s0 = playback.from;
    if (s0 !== t) {
      setT(s0);
      toScene({ op: "seek", t: s0 });
    }
    // starting past the voice's end: no voice (play() on an ended element would start it from 0)
    const a = audio.current,
      hasVoice = !!(a && s?.has.voice && s0 < (a.duration || Infinity) - 0.05);
    // HTML audio volume stops at unity. Use a common trim for a fitted mix
    // so a quiet recording still has the same voice/music balance as export.
    const trim = s?.music.fit ? Math.max(1, s.gains.music, hasVoice ? s.gains.voice : 0) : 1;
    const previewGain = (gain: number) => Math.min(1, gain / trim);
    if (a && hasVoice) {
      a.volume = previewGain(s.gains.voice);
      a.currentTime = s0;
      a.play().catch(() => {});
    }
    const mu = musicEl.current;
    if (mu && s?.has.music) {
      mu.volume = previewGain(s.gains.music * musicEnvelope(s.music.silences, s0));
      mu.currentTime = !s.music.fit && Number.isFinite(mu.duration) && mu.duration > 0 ? s0 % mu.duration : s0;
      if (!s.music.fit || !Number.isFinite(mu.duration) || s0 < mu.duration) mu.play().catch(() => {});
    }
    // each effect plays only its trimmed part (off .. off+len), like the render
    const fx = (s?.sfx ?? [])
      .filter((f) => f.t >= s0 || (f.eventId && f.t + fxSpan(f).len > s0))
      .map((f) => ({
        f,
        ...fxSpan(f),
        el: Object.assign(new Audio(`/files/p/${id}/audio/sfx/${f.file}`), {
          volume: previewGain(s?.gains.sfx[f.id] ?? 1),
          preload: "auto",
        }),
        done: false,
        over: false,
      }));
    // the voice is the clock while it plays; past its end (the picture runs ~1 s longer) the wall clock carries on from there
    let last = s0,
      endAt = 0;
    const tick = () => {
      const voice = a && hasVoice;
      if (voice && a.ended && !endAt) endAt = performance.now();
      const now = !voice
        ? s0 + (performance.now() - t0) / 1000
        : endAt
          ? last + (performance.now() - endAt) / 1000
          : a.currentTime;
      if (!endAt) last = now;
      if (now >= duration) {
        setPlayback(null);
        return;
      }
      setT(now);
      toScene({ op: "seek", t: now });
      raf = requestAnimationFrame(tick);
      for (const x of fx) {
        if (!x.done && now >= x.f.t) {
          x.done = true;
          x.el.currentTime = x.off + Math.max(0, s0 - x.f.t);
          x.el.play().catch(() => {});
        }
        if (x.done && !x.over && now >= x.f.t + x.len) {
          x.over = true;
          x.el.pause();
        }
      }
      if (a && hasVoice)
        a.volume = previewGain(s.gains.sentences.find((x) => now >= x.start && now <= x.end)?.gain ?? s.gains.voice);
      if (mu && s?.has.music) {
        // preview of the mix: music at its level, lower while a word is spoken (the render ducks the same way)
        const speaking = s.music.duck && s.words.some((w) => now >= w.start - 0.05 && now <= w.end + 0.15);
        mu.volume = previewGain(s.gains.music * (speaking ? 0.35 : 1) * musicEnvelope(s.music.silences, now));
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      a?.pause();
      mu?.pause();
      fx.forEach((x) => x.el.pause());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per press of Play; it reads the sound as it was then
  }, [playback]);

  const seek = (x: number) => {
    const v = Math.max(0, Math.min(duration, x));
    setT(v);
    // Restart every active clock at the seek, including music-only scenes
    // where the next tick would otherwise overwrite v with wall time.
    setPlayback((p) => (p && v < duration ? { from: v } : null));
    toScene({ op: "seek", t: v, clearFree: true });
  };
  return {
    playing: !!playback,
    audio,
    musicEl,
    seek,
    pause: () => setPlayback(null),
    toggle: () => setPlayback((p) => (p ? null : { from: t >= duration - 0.05 ? 0 : t })),
  };
}
export type Player = ReturnType<typeof usePlayback>;
