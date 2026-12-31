"use client";
// The Files tab: what the pipeline produced for this video, grouped by step. Click a file to see it in a popup.
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, ExternalLink, FolderOpen, Loader2, RefreshCw, X } from "lucide-react";

type Entry = { path: string; bytes: number; mtime: string; count?: number };
type Listing = { folder: string; groups: { name: string; files: Entry[] }[] };
const size = (b: number) =>
  b < 1e3 ? `${b} B` : b < 1e6 ? `${(b / 1e3).toFixed(0)} KB` : `${(b / 1e6).toFixed(1)} MB`;
const kind = (p: string) => {
  const e = p.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "webp"].includes(e)) return "image";
  if (["wav", "mp3"].includes(e)) return "audio";
  if (e === "mp4") return "video";
  if (["js", "mjs", "json", "md", "txt", "html", "log", "py", "csv"].includes(e)) return "text";
  return "other";
};
const TEXT_LIMIT = 400_000; // bigger text files are shown cut, with a note (the full file opens in a new tab)

export function FilesPanel({ id, refreshKey }: { id: string; refreshKey: unknown }) {
  const [l, setL] = useState<Listing | null>(null);
  const [open, setOpen] = useState<Entry | null>(null);
  const load = useCallback(
    () =>
      fetch(`/api/projects/${id}/files`)
        .then((r) => r.json())
        .then(setL),
    [id],
  );
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  if (!l) return <div className="p-3 text-xs text-muted-foreground">Loading…</div>;
  return (
    <div className="space-y-3 p-3 text-xs">
      <div className="flex items-start gap-2 rounded-md bg-muted/50 p-2">
        <FolderOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="font-medium">This video's folder</div>
          <div className="break-all font-mono text-[10px] text-muted-foreground">{l.folder}</div>
        </div>
        <button
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground"
          title="Refresh"
          aria-label="Refresh the file list"
          onClick={load}
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
      {l.groups.map((g) => (
        <details key={g.name} open={g.name !== "Project"}>
          <summary className="cursor-pointer select-none font-semibold uppercase tracking-wide text-muted-foreground">
            {g.name} <span className="font-normal">({g.files.length})</span>
          </summary>
          <ul className="mt-1 space-y-0.5">
            {g.files.map((f) => (
              <li key={f.path}>
                {f.count != null ? (
                  <div className="flex justify-between gap-2 px-1 py-0.5">
                    <span className="truncate font-mono">
                      {f.path} · {f.count} frames
                    </span>
                    <span className="shrink-0 text-muted-foreground">{size(f.bytes)}</span>
                  </div>
                ) : (
                  <button
                    onClick={() => setOpen(f)}
                    className="flex w-full justify-between gap-2 rounded px-1 py-0.5 text-left hover:bg-accent"
                    title={new Date(f.mtime).toLocaleString()}
                  >
                    <span className="truncate font-mono">{f.path}</span>
                    <span className="shrink-0 text-muted-foreground">{size(f.bytes)}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
      {open && <FileViewer id={id} f={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function FileViewer({ id, f, onClose }: { id: string; f: Entry; onClose: () => void }) {
  const url = `/files/p/${id}/${f.path}`,
    k = kind(f.path);
  const [text, setText] = useState<string | null>(null),
    [err, setErr] = useState(""),
    [copied, setCopied] = useState(false);
  useEffect(() => {
    if (k !== "text") return;
    fetch(url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(
        (t) => {
          // JSON reads better indented
          if (f.path.endsWith(".json")) {
            try {
              t = JSON.stringify(JSON.parse(t), null, 2);
            } catch {
              /* keep as is */
            }
          }
          setText(t);
        },
        (e) => setErr(String(e.message)),
      );
  }, [url, k, f.path]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);
  const shown = text && text.length > TEXT_LIMIT ? text.slice(0, TEXT_LIMIT) : text;
  const lines = shown?.split("\n") ?? [];
  // rendered on <body>: above the timeline's sticky ruler and track labels, which have their own high z-order
  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={f.path}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="truncate font-mono text-sm font-semibold">{f.path}</div>
            <div className="text-[11px] text-muted-foreground">
              {size(f.bytes)} · changed {new Date(f.mtime).toLocaleString()}
              {k === "text" && text ? ` · ${text.split("\n").length} lines` : ""}
            </div>
          </div>
          {k === "text" && text && (
            <button
              className="btn"
              onClick={() => {
                void navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
          <a className="btn" href={url} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
            Open in new tab
          </a>
          <button className="btn w-8 justify-center px-0" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-background">
          {k === "text" &&
            (err ? (
              <p className="p-4 text-sm text-destructive">Could not open the file: {err}</p>
            ) : text == null ? (
              <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading…
              </div>
            ) : (
              <>
                {text.length > TEXT_LIMIT && (
                  <p className="border-b border-border bg-attention/10 px-4 py-1.5 text-[11px] text-attention">
                    Large file: showing the first {size(TEXT_LIMIT)}. Open it in a new tab for all of it.
                  </p>
                )}
                <pre className="font-mono text-[12px] leading-5">
                  <code>
                    {lines.map((ln, i) => (
                      <div key={i} className="flex hover:bg-muted/40">
                        <span className="w-12 shrink-0 select-none border-r border-border pr-2 text-right text-muted-foreground/60">
                          {i + 1}
                        </span>
                        <span className="whitespace-pre-wrap break-all pl-3 pr-4">{ln || " "}</span>
                      </div>
                    ))}
                  </code>
                </pre>
              </>
            ))}
          {k === "image" && (
            <div className="flex justify-center p-4">
              <img src={url} alt={f.path} className="max-h-[75vh] max-w-full rounded" />
            </div>
          )}
          {k === "audio" && (
            <div className="p-6">
              <audio src={url} controls className="w-full" />
            </div>
          )}
          {k === "video" && (
            <div className="flex justify-center bg-black p-2">
              <video src={url} controls className="max-h-[75vh] max-w-full" />
            </div>
          )}
          {k === "other" && (
            <p className="p-4 text-sm text-muted-foreground">
              This file type cannot be shown here. Use “Open in new tab”.
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
