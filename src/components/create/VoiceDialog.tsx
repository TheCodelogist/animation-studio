"use client";
// The narrator picker behind the Create page's voice chip: the voices of the user's ElevenLabs account, with previews.
import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Play, Square, X } from "lucide-react";

type Voice = { id: string; name: string; preview: string; tags: string; category: string };

export function VoiceDialog({
  current,
  onClose,
  onPick,
}: {
  current: string;
  onClose: () => void;
  onPick: (v: { id: string; name: string }) => void;
}) {
  const [voices, setVoices] = useState<Voice[] | null>(null),
    [err, setErr] = useState(""),
    [q, setQ] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    void fetch("/api/settings/eleven?what=voices")
      .then((r) => r.json())
      .then((r) => (r.error ? setErr(r.error) : setVoices(r)));
    return () => audio.current?.pause();
  }, []);
  const play = (v: Voice) => {
    audio.current?.pause();
    if (playing === v.id) return setPlaying(null);
    setPlaying(v.id);
    audio.current = new Audio(v.preview);
    audio.current.onended = () => setPlaying(null);
    void audio.current.play();
  };
  const shown = (voices ?? []).filter((v) => !q || `${v.name} ${v.tags}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="flex max-h-[80vh] w-full max-w-lg flex-col gap-3 rounded-xl border border-border bg-card p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="font-semibold">Narrator</div>
            <p className="text-xs text-muted-foreground">
              The voices in your ElevenLabs account. Press play to listen.
            </p>
          </div>
          <button onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        {err ? (
          <p className="text-sm text-destructive">
            {err}{" "}
            <a className="underline" href="/settings">
              Open Settings
            </a>
          </p>
        ) : !voices ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            <input
              className="field h-8 text-sm"
              placeholder="Search voices…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <ul className="-mr-1 flex-1 space-y-1 overflow-auto pr-1">
              {shown.map((v) => (
                <li
                  key={v.id}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${v.id === current ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  <button
                    className="btn h-7 w-7 justify-center px-0"
                    disabled={!v.preview}
                    onClick={() => play(v)}
                    aria-label={`Preview ${v.name}`}
                  >
                    {playing === v.id ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{v.name}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{v.tags || v.category}</div>
                  </div>
                  <button
                    className={`btn ${v.id === current ? "btn-on" : ""}`}
                    onClick={() => onPick({ id: v.id, name: v.name })}
                  >
                    {v.id === current ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Selected
                      </>
                    ) : (
                      "Use"
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
