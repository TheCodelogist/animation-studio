"use client";
// File cleanup: what every video could free (largest first), and per video the choice: the 1080p video, the 4K video,
// left-over frames of a stopped render, or the whole animation. A finished render leaves no frames behind, so there is nothing to free in bulk.
import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, HardDrive, Loader2, Search, Trash2 } from "lucide-react";
import { Shell } from "@/components/ui/Shell";
import { ask } from "@/components/ui/Dialog";

type Item = { key: string; bytes: number };
type Video = {
  id: string;
  title: string;
  format: string;
  running: boolean;
  freeable: number;
  items: Item[];
};
type Overview = {
  videos: Video[];
  freeable: number;
  page: number;
  pages: number;
  matches: number;
  count: number;
  max: number;
};
type Plan = { items: { key: string; label: string; files: number; bytes: number; regen: string }[]; kept: string[] };

const size = (b: number) =>
  b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : b > 0 ? "< 1 MB" : "0 MB";
const SHORT: Record<string, string> = {
  frames: "Left-over frames",
  video: "1080p video",
  frames4k: "Left-over 4K frames",
  video4k: "4K video",
  snaps: "Screenshots",
};

export default function Page() {
  const [o, setO] = useState<Overview | null>(null),
    [q, setQ] = useState(""),
    [pg, setPg] = useState(1),
    [open, setOpen] = useState<string | null>(null);
  // the server pages and searches; the search waits for a short pause in typing
  const load = useCallback(
    () =>
      fetch(`/api/cleanup?page=${pg}&q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then(setO),
    [pg, q],
  );
  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  const shown = o?.videos ?? [],
    max = Math.max(1, o?.max ?? 1);

  return (
    <Shell title="File cleanup" subtitle="Free disk space. Everything needed to make a video again is always kept.">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        {!o ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Measuring your videos…
          </p>
        ) : (
          <>
            {/* summary */}
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <HardDrive className="h-3.5 w-3.5" />
                Can be freed
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{size(o.freeable)}</div>
              <div className="text-[11px] text-muted-foreground">
                across {o.count} videos. Open one to choose what to delete.
              </div>
            </div>

            {/* list */}
            <div className="panel overflow-hidden">
              <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Videos · largest first
                </span>
                <label className="relative ml-auto w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className="field h-8 text-sm"
                    style={{ paddingLeft: "2rem" }}
                    placeholder="Search videos…"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPg(1);
                      setOpen(null);
                    }}
                  />
                </label>
              </div>
              <ul className="divide-y divide-border">
                {shown.map((v) => (
                  <li key={v.id}>
                    <button
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/40 ${open === v.id ? "bg-muted/40" : ""}`}
                      onClick={() => setOpen(open === v.id ? null : v.id)}
                      aria-expanded={open === v.id}
                    >
                      <span className="flex h-12 w-16 shrink-0 items-center justify-center">
                        <img
                          src={`/api/projects/${v.id}/poster`}
                          alt=""
                          loading="lazy"
                          className={`rounded bg-black object-cover ${v.format === "long" ? "h-9 w-16" : "h-12 w-7"}`}
                          onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {v.title}
                          {v.running && (
                            <span className="ml-2 rounded bg-attention/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-attention">
                              busy
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {v.items
                            .filter((i) => i.bytes)
                            .map((i) => (
                              <span
                                key={i.key}
                                className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                              >
                                {SHORT[i.key] ?? i.key} {size(i.bytes)}
                              </span>
                            ))}
                          {!v.freeable && <span className="text-[11px] text-muted-foreground">Nothing to free</span>}
                        </div>
                      </div>
                      <div className="hidden w-32 sm:block">
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary/70"
                            style={{ width: `${(v.freeable / max) * 100}%` }}
                          />
                        </div>
                      </div>
                      <span className="w-16 text-right font-mono text-xs tabular-nums">{size(v.freeable)}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open === v.id ? "rotate-180" : ""}`}
                      />
                    </button>
                    {open === v.id && (
                      <Detail
                        v={v}
                        onChanged={load}
                        onDeleted={() => {
                          setOpen(null);
                          void load();
                        }}
                      />
                    )}
                  </li>
                ))}
                {!shown.length && (
                  <li className="px-4 py-6 text-center text-sm text-muted-foreground">No video matches “{q}”.</li>
                )}
              </ul>
              {o.pages > 1 && (
                <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
                  <span>
                    {(o.page - 1) * 10 + 1}-{Math.min(o.page * 10, o.matches)} of {o.matches}
                    {q ? ` matching “${q}”` : ""}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      className="btn h-7 w-7 justify-center px-0"
                      aria-label="Previous page"
                      disabled={o.page <= 1}
                      onClick={() => {
                        setPg(o.page - 1);
                        setOpen(null);
                      }}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    {Array.from({ length: o.pages }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        className={`btn h-7 min-w-7 justify-center px-2 ${n === o.page ? "btn-primary" : ""}`}
                        aria-current={n === o.page ? "page" : undefined}
                        onClick={() => {
                          setPg(n);
                          setOpen(null);
                        }}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      className="btn h-7 w-7 justify-center px-0"
                      aria-label="Next page"
                      disabled={o.page >= o.pages}
                      onClick={() => {
                        setPg(o.page + 1);
                        setOpen(null);
                      }}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}

// one video, opened: pick what to delete (only what exists), what is kept, and the whole-video delete
function Detail({ v, onChanged, onDeleted }: { v: Video; onChanged: () => void; onDeleted: () => void }) {
  const [plan, setPlan] = useState<Plan | null>(null),
    [pick, setPick] = useState<string[]>([]),
    [danger, setDanger] = useState(false);
  const loadPlan = useCallback(
    () =>
      fetch(`/api/projects/${v.id}/cleanup`)
        .then((r) => r.json())
        .then((p: Plan) => {
          setPlan(p);
          setPick([]);
        }),
    [v.id],
  );
  useEffect(() => {
    void loadPlan();
  }, [loadPlan]);
  if (!plan)
    return (
      <div className="px-4 py-3">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  const items = plan.items.filter((i) => i.bytes),
    chosen = items.filter((i) => pick.includes(i.key)),
    total = chosen.reduce((s, i) => s + i.bytes, 0);
  const go = async () => {
    if (
      !(await ask({
        title: `Delete ${size(total)} from “${v.title}”?`,
        ok: "Delete",
        danger: true,
        body: (
          <>
            <ul className="mb-2 list-disc space-y-0.5 pl-5 text-foreground">
              {chosen.map((i) => (
                <li key={i.key}>
                  {i.label} <span className="text-muted-foreground">({size(i.bytes)})</span>
                </li>
              ))}
            </ul>
            <p>Script, voice, scenes and camera edits stay, so you can render the video again.</p>
          </>
        ),
      }))
    )
      return;
    await fetch(`/api/projects/${v.id}/cleanup`, { method: "POST", body: JSON.stringify({ keys: pick }) });
    void loadPlan();
    onChanged();
  };
  return (
    <div className="space-y-3 bg-muted/20 px-4 pb-4 pt-2">
      {items.length ? (
        <div className="divide-y divide-border rounded-lg border border-border bg-card">
          {items.map((i) => (
            <label key={i.key} className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={pick.includes(i.key)}
                onChange={(e) => setPick(e.target.checked ? [...pick, i.key] : pick.filter((k) => k !== i.key))}
              />
              <div className="flex-1">
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{i.label}</span>
                  <span className="font-mono text-xs tabular-nums">{size(i.bytes)}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {i.files} file{i.files === 1 ? "" : "s"} · {i.regen}
                </div>
              </div>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing to free here: no rendered video.</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          <b className="text-foreground">Always kept:</b> script, voice and sound, scenes and versions, camera edits.
        </p>
        {!!items.length && (
          <button
            className="btn btn-danger"
            disabled={!total || v.running}
            onClick={go}
            title={v.running ? "This video is busy" : ""}
          >
            <Trash2 className="h-4 w-4" />
            Delete selected ({size(total)})
          </button>
        )}
      </div>
      <div className="rounded-lg border border-destructive/30">
        <button
          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-destructive"
          onClick={() => setDanger(!danger)}
          aria-expanded={danger}
        >
          Delete the whole animation…
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${danger ? "rotate-180" : ""}`} />
        </button>
        {danger && <DeleteVideo v={v} onDone={onDeleted} />}
      </div>
    </div>
  );
}

function DeleteVideo({ v, onDone }: { v: Video; onDone: () => void }) {
  const [typed, setTyped] = useState(""),
    [err, setErr] = useState("");
  const go = async () => {
    const r = await fetch(`/api/projects/${v.id}/delete`, {
      method: "POST",
      body: JSON.stringify({ confirm: typed }),
    }).then((r) => r.json());
    if (r.error) setErr(r.error);
    else onDone();
  };
  return (
    <div className="space-y-2 border-t border-destructive/20 px-3 py-3 text-sm">
      <p className="text-xs text-muted-foreground">
        Removes <code>projects/{v.id}/</code> with everything in it: script, voice, scenes, versions, camera edits and
        the rendered videos. This cannot be undone.
      </p>
      <div className="flex gap-2">
        <input
          className="field h-8 text-sm"
          placeholder={`Type “${v.title}” to confirm`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button className="btn btn-danger shrink-0" disabled={typed !== v.title || v.running} onClick={go}>
          <Trash2 className="h-4 w-4" />
          Delete animation
        </button>
      </div>
      {err && <p className="text-destructive">{err}</p>}
    </div>
  );
}
