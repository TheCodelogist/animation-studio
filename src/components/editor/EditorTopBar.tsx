"use client";
// The bar above the editor: the look, undo and redo, export and render.
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  ChevronDown,
  Clapperboard,
  Loader2,
  Redo2,
  Undo2,
  Video,
  Palette,
  BookmarkPlus,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { type JobKind, type Quality } from "@/components/editor/jobInfo";
import { freshVideos, videoFile } from "@/lib/projects/createFlow";
import { remixHref } from "@/lib/styles/look";
import { SaveStyleDialog } from "@/components/styles/SaveStyleDialog";
import type { EditorState } from "@/components/editor/editorState";

function qualities(has: EditorState["has"]) {
  const list = [
    ["1080p", "1080p", "Full HD", "output.mp4", has.video, has.videoStale],
    ["4k", "4K", "Ultra HD, a bigger file", "output-4k.mp4", has.video4k, has.video4kStale],
  ] as const;
  const first = videoFile(has) ?? (has.video4kNewer ? "output-4k.mp4" : "output.mp4");
  return first === "output-4k.mp4" ? [list[1], list[0]] : list;
}

/** what to download: the video (a size that is not there yet opens Render with it chosen) or the project files as a ZIP */
function DownloadMenu({
  id,
  s,
  canMake,
  onRender,
  onExport,
}: {
  id: string;
  s: EditorState;
  canMake: boolean;
  onRender: (q: Quality) => void;
  onExport: () => void;
}) {
  const [open, setOpen] = useState(false),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("mousedown", away);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener("mousedown", away);
      removeEventListener("keydown", esc);
    };
  }, [open]);
  const item = "block w-full rounded-md px-2 py-1.5 text-left hover:bg-muted disabled:opacity-50";
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Download className="h-4 w-4" />
        Download
        <ChevronDown className="h-3 w-3" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-lg border border-border bg-background p-1 text-xs shadow-lg">
          {qualities(s.has).map(([q, name, about, file, ready, stale]) =>
            ready ? (
              <a
                key={q}
                className={item}
                href={`/files/p/${id}/${file}`}
                download={`${s.project.title} ${name}.mp4`}
                onClick={() => setOpen(false)}
              >
                <b className="text-sm">{name}</b>
                <br />
                <span className={stale ? "text-attention" : "text-muted-foreground"}>
                  {stale ? "Out of date" : about}
                </span>
              </a>
            ) : (
              <button
                key={q}
                type="button"
                className={item}
                disabled={!canMake}
                onClick={() => {
                  setOpen(false);
                  onRender(q);
                }}
              >
                <b className="text-sm">{name}</b>
                <br />
                <span className="text-muted-foreground">Not rendered yet. Render it first…</span>
              </button>
            ),
          )}
          <button
            type="button"
            className={item}
            disabled={!canMake}
            onClick={() => {
              setOpen(false);
              onExport();
            }}
          >
            <b className="text-sm">Project files (ZIP)</b>
            <br />
            <span className="text-muted-foreground">Clean video, separate audio, subtitles and scene code</span>
          </button>
          {s.has.source && (
            <a className={item} href={`/api/projects/${id}/export`} download onClick={() => setOpen(false)}>
              <b className="text-sm">Last ZIP</b>
              <br />
              <span className="text-muted-foreground">The project files you made before</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/** which popup shows a job of this kind */
export const kindOf = (k?: string): JobKind =>
  k === "render" || k === "export" || k === "music" || k === "sfx" || k === "improve" || k === "lines"
    ? k
    : k === "voice" || k === "build"
      ? "voice"
      : "scene";

export function EditorTopBar({
  id,
  s,
  styleName,
  version,
  dirty,
  running,
  editingText,
  undo,
  redo,
  onPause,
  onJob,
  onOpen,
}: {
  id: string;
  s: EditorState;
  styleName: string;
  version: number;
  dirty: boolean;
  running: boolean;
  editingText: boolean;
  undo?: () => void; // missing = nothing to undo now
  redo?: () => void;
  onPause: () => void;
  onJob: (kind: JobKind) => void; // show the running job
  onOpen: (kind: JobKind, quality?: Quality) => void; // ask before starting one
}) {
  const [saving, setSaving] = useState(false); // the "Save as style" popup
  const v = s.versions.list.find((x) => x.n === version);
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-recessed px-3 py-1.5 xl:flex-nowrap">
      <a
        href={s.project.sample ? "/samples" : "/animations"}
        className="btn w-8 justify-center px-0"
        title={s.project.sample ? "Samples" : "Animations"}
      >
        <ArrowLeft className="h-4 w-4" />
      </a>
      <div className="min-w-0 truncate text-sm font-semibold">{s.project.title}</div>
      <details className="relative shrink-0 text-xs">
        <summary
          className="flex cursor-pointer list-none items-center gap-1 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
          title="Show the look used for this animation"
        >
          <Palette className="h-3 w-3" />
          {s.project.baseVideo ? "Remix" : styleName} · {s.project.format === "long" ? "16:9" : "9:16"}
          <ChevronDown className="h-3 w-3" aria-hidden />
        </summary>
        <div className="absolute left-0 top-full z-30 mt-1 w-80 max-w-[85vw] space-y-2 rounded-lg border border-border bg-background p-3 text-xs shadow-lg">
          <div className="font-semibold text-foreground">Look used: {s.project.baseVideo ? "Remix" : styleName}</div>
          {!s.project.baseVideo && !s.project.style && (
            <p className="text-muted-foreground">
              Auto uses no preset. The agent designed the look from the brief below.
            </p>
          )}
          {s.project.styleNotes && (
            <div>
              <div className="font-medium text-foreground">Style notes</div>
              <p className="whitespace-pre-wrap text-muted-foreground">{s.project.styleNotes}</p>
            </div>
          )}
          {s.project.setting && (
            <div>
              <div className="font-medium text-foreground">Setting</div>
              <p className="whitespace-pre-wrap text-muted-foreground">{s.project.setting}</p>
            </div>
          )}
          {!s.project.styleNotes && !s.project.setting && (
            <p className="text-muted-foreground">No extra style notes were saved for this video.</p>
          )}
        </div>
      </details>
      <button
        className="btn shrink-0"
        disabled={!s.has.scene || running}
        aria-haspopup="dialog"
        onClick={() => {
          onPause();
          setSaving(true);
        }}
      >
        <BookmarkPlus size={15} />
        Save as style
      </button>
      {s.has.scene && !running && (
        <a className="btn shrink-0" href={remixHref(id, version)}>
          Remix this video
        </a>
      )}
      <div className="h-5 w-px bg-border" />
      <button className="btn w-8 justify-center px-0" title="Undo (⌘Z)" disabled={!undo} onClick={undo}>
        <Undo2 className="h-4 w-4" />
      </button>
      <button className="btn w-8 justify-center px-0" title="Redo (⇧⌘Z)" disabled={!redo} onClick={redo}>
        <Redo2 className="h-4 w-4" />
      </button>
      <span className="text-xs text-muted-foreground">
        {dirty ? "Saving…" : "Saved"}
        {v ? ` · scene version ${v.n}` : ""}
      </span>
      <div className="flex-1" />
      {running && (
        <button
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-attention hover:bg-attention/10"
          title="See progress"
          onClick={() => {
            if (s.job!.kind !== "chat") onJob(kindOf(s.job!.kind));
          }}
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {s.job!.step}
          {s.job!.kind !== "chat" ? (
            <span className="underline">see progress</span>
          ) : (
            <span className="text-xs opacity-80">(progress in the chat on the right)</span>
          )}
        </button>
      )}
      {qualities(s.has).map(
        ([q, name, , file, ready, stale], i) =>
          ready && (
            <a
              key={q}
              className="btn shrink-0"
              href={`/files/p/${id}/${file}`}
              target="_blank"
              title={`Open ${name}${stale ? " · Out of date" : ""}`}
            >
              {i === 0 && <Video className="h-4 w-4" />}
              {i === 0 ? "Open video" : name}
              {stale && <span className="text-attention">{i === 0 ? "Out of date" : "!"}</span>}
            </a>
          ),
      )}
      {(s.has.scene || s.has.video || s.has.video4k) && (
        <DownloadMenu
          id={id}
          s={s}
          canMake={s.has.scene && !running && !editingText && !s.has.voiceStale}
          onRender={(q) => onOpen("render", q)}
          onExport={() => onOpen("export")}
        />
      )}
      {saving && (
        <SaveStyleDialog
          onClose={() => setSaving(false)}
          video={{
            id,
            title: s.project.title,
            format: s.project.format === "long" ? "long" : "shorts",
            scene: s.has.scene,
            ...freshVideos(s.has),
          }}
        />
      )}
      <button
        className="btn btn-primary"
        disabled={!s.has.scene || running || editingText || s.has.voiceStale}
        onClick={() => onOpen("render")}
        title="Makes an MP4 from the saved version"
      >
        <Clapperboard className="h-4 w-4" />
        Render
      </button>
      <ThemeToggle />
    </div>
  );
}
