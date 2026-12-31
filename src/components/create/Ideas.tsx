"use client";
// Topic ideas for a niche, from the default agent.
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { findIdeas } from "@/lib/browser/client";

export function Ideas({ onClose, onPick }: { onClose: () => void; onPick: (t: string) => void }) {
  const [theme, setTheme] = useState(""),
    [ideas, setIdeas] = useState<string[]>([]),
    [seen, setSeen] = useState<string[]>([]);
  const [pick, setPick] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []); // top layer: the backdrop covers the whole window, header included
  const find = async () => {
    if (busy || !theme.trim()) return;
    setBusy(true);
    setErr("");
    setPick(null);
    const r = await findIdeas(theme, seen);
    setBusy(false);
    if ("error" in r) return setErr(r.error);
    setIdeas(r.ideas);
    setSeen([...seen, ...r.ideas].slice(-30));
  };
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={onClose}
      className="fixed inset-0 !m-auto max-h-[90dvh] w-[92vw] max-w-lg overflow-y-auto bg-transparent p-0 text-foreground backdrop:bg-black/50"
    >
      <div
        className="w-full max-w-lg space-y-3 rounded-xl border border-border bg-card p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="font-semibold">Ideas</div>
            <p className="text-xs text-muted-foreground">
              Type your niche — ten animation ideas within it, a fresh set on every press.
            </p>
          </div>
          <button onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex gap-2">
          <input
            className="field"
            placeholder="Type your niche…"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && theme.trim() && find()}
          />
          <button className="btn btn-primary shrink-0" disabled={!theme.trim() || busy} onClick={find}>
            {busy ? "Finding ideas…" : "Find niche ideas"}
          </button>
        </div>
        {err && <p className="text-xs text-destructive">{err}</p>}
        <div className="flex flex-wrap gap-2">
          {ideas.map((i) => (
            <button
              key={i}
              onClick={() => setPick(i)}
              className={`rounded-full border px-3 py-1 text-left text-xs ${pick === i ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
            >
              {i}
            </button>
          ))}
        </div>
        <div className="flex justify-end">
          <button className="btn btn-primary" disabled={!pick} onClick={() => pick && onPick(pick)}>
            Use this idea
          </button>
        </div>
      </div>
    </dialog>
  );
}
