"use client";
// The grid of the pages Animations (what the user made) and Samples (what came with the app).
import { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Pager } from "@/components/ui/Pager";
import { Shell } from "@/components/ui/Shell";
import { SaveStyleDialog } from "@/components/styles/SaveStyleDialog";
import { ProjectCard, type Card } from "@/components/projects/ProjectCard";

const PAGE = 12;
const ORDERS = { updated: "Recently updated", created: "Newest first", oldest: "Oldest first", name: "Name" } as const;

type Page = {
  items: Card[];
  page: number;
  pages: number;
  matches: number;
  total: number;
  counts: { all: number; shorts: number; long: number };
};

export function AnimationsGrid({ samples = false }: { samples?: boolean }) {
  const saved = samples ? "samples:filters" : "animations:filters";
  const [data, setData] = useState<Page | null>(null),
    [loading, setLoading] = useState(false);
  const [source, setSource] = useState<Card | null>(null);
  const [styles, setStyles] = useState<Record<string, string>>({});
  const [q, setQ] = useState(""),
    [order, setOrder] = useState<keyof typeof ORDERS>("updated"),
    [fmt, setFmt] = useState<"all" | "shorts" | "long">("all"),
    [page, setPage] = useState(1);
  // the filters are kept in this browser: a reload (or coming back) shows the same list; nothing is fetched before they are read
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const f = JSON.parse(localStorage.getItem(saved) ?? "{}");
      if (typeof f.q === "string") setQ(f.q);
      if (f.order in ORDERS) setOrder(f.order);
      if (["all", "shorts", "long"].includes(f.fmt)) setFmt(f.fmt);
      if (Number.isInteger(f.page) && f.page > 0) setPage(f.page);
    } catch {
      /* a damaged entry: start without filters */
    }
    setReady(true);
  }, [saved]);
  useEffect(() => {
    if (ready) localStorage.setItem(saved, JSON.stringify({ q, order, fmt, page }));
  }, [ready, saved, q, order, fmt, page]);
  const filtered = q.trim() !== "" || fmt !== "all" || order !== "updated";
  const clear = () => {
    setQ("");
    setFmt("all");
    setOrder("updated");
    setPage(1);
  };
  useEffect(() => {
    void fetch("/api/styles")
      .then((r) => r.json())
      .then((l: { id: string; name: string }[]) => setStyles(Object.fromEntries(l.map((s) => [s.id, s.name]))));
  }, []);
  // the server searches, filters, sorts and pages; typing waits for a short pause
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(
      () => {
        setLoading(true);
        void fetch(
          `/api/projects?${new URLSearchParams({ page: String(page), per: String(PAGE), q: q.trim(), format: fmt, order, ...(samples && { samples: "1" }) })}`,
        )
          .then((r) => r.json())
          .then((d: Page) => {
            setData(d);
            if (d.page !== page) setPage(d.page);
          })
          .finally(() => setLoading(false));
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [ready, samples, q, fmt, order, page]);
  const go = (n: number) => {
    setPage(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const chip = (on: boolean) =>
    `inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs ${on ? "border-primary/40 bg-primary/10 font-medium text-primary" : "border-border text-muted-foreground hover:text-foreground"}`;
  const count = (f: "all" | "shorts" | "long") => data?.counts[f] ?? "";
  return (
    <Shell
      title={samples ? "Samples" : "Animations"}
      subtitle={
        samples
          ? "Finished animations that came with the app. Open one to see how it is made, change it or render it."
          : data
            ? `${data.total} animation${data.total === 1 ? "" : "s"}`
            : " "
      }
    >
      <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        <div className="space-y-4 rounded-xl border border-border bg-card p-4">
          <div className="flex gap-3">
            <label className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                className="h-10 flex-1 bg-transparent text-sm outline-none"
                placeholder="Search project names and narration scripts…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs text-muted-foreground">
              Order by
              <select
                className="h-10 bg-transparent text-sm font-medium text-foreground outline-none"
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as keyof typeof ORDERS);
                  setPage(1);
                }}
              >
                {Object.entries(ORDERS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-3">
            <span className="w-16 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Format</span>
            <button
              className={chip(fmt === "all")}
              onClick={() => {
                setFmt("all");
                setPage(1);
              }}
            >
              All formats <span className="opacity-60">{count("all")}</span>
            </button>
            <button
              className={chip(fmt === "long")}
              onClick={() => {
                setFmt("long");
                setPage(1);
              }}
            >
              <span className="inline-block h-2.5 w-4 rounded-sm border border-current" />
              16:9 Wide <span className="opacity-60">{count("long")}</span>
            </button>
            <button
              className={chip(fmt === "shorts")}
              onClick={() => {
                setFmt("shorts");
                setPage(1);
              }}
            >
              <span className="inline-block h-4 w-2.5 rounded-sm border border-current" />
              9:16 Vertical <span className="opacity-60">{count("shorts")}</span>
            </button>
            <div className="flex-1" />
            {filtered && (
              <button
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                onClick={clear}
              >
                <X className="h-3.5 w-3.5" />
                Clear filters
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          {data ? `${data.matches} ${samples ? "sample" : "animation"}${data.matches === 1 ? "" : "s"}` : ""}
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        </div>
        {data && !data.total && (
          <p className="text-sm text-muted-foreground">
            {samples ? (
              "No samples here: you deleted them."
            ) : (
              <>
                No animations yet.{" "}
                <a className="text-primary underline" href="/create">
                  Create an animation
                </a>{" "}
                or look at the{" "}
                <a className="text-primary underline" href="/samples">
                  samples
                </a>
                .
              </>
            )}
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {(data?.items ?? []).map((c) => (
            <ProjectCard key={c.id} c={c} styleName={styles[c.style]} onSaveStyle={setSource} />
          ))}
        </div>
        {source && <SaveStyleDialog video={source} onClose={() => setSource(null)} />}
        {data && <Pager page={data.page} pages={data.pages} onPage={go} />}
      </div>
    </Shell>
  );
}
