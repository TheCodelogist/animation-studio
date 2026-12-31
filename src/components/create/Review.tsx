"use client";
// The finished script and the look, before the scenes are built.
import { checkedJson, withSave } from "@/lib/browser/saveNotice";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { agents } from "@/lib/agents/chat";
import { mmss } from "@/lib/browser/client";
import { saveLook, type LookDraft } from "@/lib/styles/saveLook";
import { LookPicker, ReviewNumber } from "@/components/styles/LookPicker";
import { Frame } from "./Frame";
import { type State } from "./state";

export function Review({ s }: { s: State }) {
  const router = useRouter(),
    id = s.project.id;
  const [text, setText] = useState(s.narration);
  const [ask, setAsk] = useState(""),
    [asking, setAsking] = useState(false),
    [proposal, setProposal] = useState<{ narration: string; note: string } | null>(null);
  const [look, setLook] = useState<LookDraft | null>(null);
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const lines = text.split("\n").filter((l) => l.trim()),
    words = text.trim().split(/\s+/).filter(Boolean).length;
  const savedText = useRef(s.narration);
  const writeScript = async (value: string) => {
    await checkedJson(
      await fetch(`/api/projects/${id}/narration`, { method: "PUT", body: JSON.stringify({ text: value }) }),
      "Could not save the script.",
    );
    savedText.current = value;
  };
  const save = (value: string) => {
    if (value === savedText.current) return;
    setErr("");
    withSave(() => writeScript(value), true).catch((error) => setErr(error.message));
  };

  const askChange = async () => {
    setAsking(true);
    setErr("");
    const r = await fetch(`/api/projects/${id}/edit-script`, {
      method: "POST",
      body: JSON.stringify({ instruction: ask, text }),
    }).then((r) => r.json());
    setAsking(false);
    if (r.error) setErr(r.error);
    else setProposal(r);
  };
  const generate = async () => {
    if (!look) return;
    setBusy(true);
    setErr("");
    try {
      await withSave(async () => {
        await writeScript(text);
        await saveLook(id, look);
      });
      const response = await fetch(`/api/projects/${id}/build`, {
        method: "POST",
        body: JSON.stringify({ confirmed: true }),
      });
      await checkedJson(response, "Could not start generation.");
      router.push(`/p/${id}`);
    } catch (error) {
      setBusy(false);
      setErr(error instanceof Error ? error.message : "Could not start generation.");
    }
  };
  return (
    <Frame>
      <section className="space-y-3 border-b border-border px-4 py-5 sm:px-6">
        <h1 className="pb-1 text-xl font-semibold">Review your script</h1>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <ReviewNumber number={1} />
            Script
          </h2>
          <p className="text-xs tabular-nums text-muted-foreground">
            {lines.length} {lines.length === 1 ? "sentence" : "sentences"} · about {mmss(words / 2.9)} narration
          </p>
        </div>
        {!!s.beats.length && (
          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs text-muted-foreground">
            <span className="mr-1 font-medium">Blueprint</span>
            {s.beats.map((b, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <span className="rounded-full border border-primary/25 bg-primary/5 px-2 py-0.5 text-[11px] capitalize text-primary">
                  {b.role}
                </span>
                {i < s.beats.length - 1 && <span aria-hidden="true">→</span>}
              </span>
            ))}
          </div>
        )}
        <label className="block space-y-1.5 text-xs text-muted-foreground">
          <span>Edit what the narrator will say, one sentence per line.</span>
          <textarea
            className="block w-full resize-y rounded-lg border border-input bg-background p-3 text-sm leading-6 text-foreground outline-none focus:ring-1 focus:ring-ring"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => save(text)}
            aria-label="Script — one spoken sentence per line"
          />
        </label>
        <div className="flex gap-2">
          <input
            className="field min-w-0"
            aria-label="Ask for a script change"
            placeholder="Ask for a change…"
            value={ask}
            onChange={(e) => setAsk(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !asking && ask.trim() && askChange()}
          />
          <button className="btn shrink-0" disabled={!ask.trim() || asking} onClick={askChange}>
            {asking && <Loader2 size={14} className="animate-spin" />}Ask
          </button>
        </div>
        {proposal && (
          <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
            <p className="font-medium" role="status">
              {proposal.note}
            </p>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{proposal.narration}</pre>
            <div className="flex gap-2">
              <button
                className="btn"
                onClick={() => {
                  setText(proposal.narration);
                  save(proposal.narration);
                  setProposal(null);
                  setAsk("");
                }}
              >
                Apply
              </button>
              <button className="btn" onClick={() => setProposal(null)}>
                Discard
              </button>
            </div>
          </div>
        )}
      </section>

      {s.script?.split("\n")[2]?.includes("· gate CLOSED") && (
        <p role="alert" className="px-4 py-2 text-sm text-attention sm:px-6">
          The script still needs review. Check the flagged lines in the gate report before generating.
          <details className="mt-1">
            <summary className="cursor-pointer">Gate report</summary>
            <pre className="whitespace-pre-wrap break-words text-xs">
              {s.job?.log
                .filter((line) => line.includes("GATE CLOSED"))
                .at(-1)
                ?.split("\n")
                .filter((line) => line.startsWith("FAIL"))
                .join("\n") || "Check the script report for details."}
            </pre>
          </details>
        </p>
      )}
      <LookPicker
        agent={agents[s.chatDefaults.defaultAgent]}
        id={id}
        project={s.project}
        existingRefs={s.refs}
        narration={text}
        onChange={setLook}
      />

      <footer className="sticky bottom-0 z-10 space-y-2 border-t border-border bg-card px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] sm:px-6 sm:py-4">
        {err && (
          <p role="alert" className="text-xs text-destructive">
            {err}
          </p>
        )}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4">
          <button className="btn" disabled={busy} onClick={() => router.push("/create")}>
            New idea
          </button>
          <p
            className="col-span-2 row-start-1 flex min-w-0 items-center justify-end gap-1.5 text-xs text-muted-foreground md:col-span-1 md:col-start-2"
            aria-live="polite"
          >
            <span className="truncate font-medium text-foreground">Look: {look?.styleName ?? "…"}</span>
            <span className="shrink-0">· {s.project.format === "long" ? "16:9 · Long video" : "9:16 · Shorts"}</span>
          </p>
          <button
            className="btn btn-primary justify-self-end !h-10 !rounded-full sm:!px-5"
            disabled={busy || !look || !lines.length}
            onClick={generate}
          >
            {busy ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Starting…
              </>
            ) : (
              <>
                {look?.look.source === "manual" ? "Start with an empty scene" : "Generate animation"}{" "}
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </footer>
    </Frame>
  );
}
