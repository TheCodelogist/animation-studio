"use client";
import { checkedJson, withSave } from "@/lib/browser/saveNotice";

import { useEffect, useRef, useState } from "react";
import { BookmarkCheck, Loader2, Wand2, X } from "lucide-react";
import { MY_STYLES } from "@/lib/styles/styleGallery";
import { VideoPreview, type PreviewVideo } from "@/components/projects/VideoPreview";

export function SaveStyleDialog({ video, onClose }: { video: PreviewVideo; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(`${video.title.slice(0, 50)} look`),
    [notes, setNotes] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setErr("");
    try {
      const result = await withSave(async () => {
        const response = await fetch("/api/styles", {
          method: "POST",
          body: JSON.stringify({ name, video: video.id, prompt: notes }),
        });
        const style = await checkedJson(response, "Could not save the style.");
        if (!style.id) throw new Error("Could not save the style.");
        return style;
      });
      setSaved(result.id);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save the style. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="save-style-title"
      onClose={onClose}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) dialog.current?.close();
      }}
      className="m-auto max-h-[90vh] w-[92vw] max-w-lg rounded-xl border border-border bg-card text-sm text-foreground shadow-2xl backdrop:bg-black/60"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id="save-style-title" className="text-base font-semibold">
            {saved ? "Style saved" : "Save as style"}
          </h2>
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {saved ? (
          <>
            <p role="status" className="flex items-start gap-2 break-words">
              <BookmarkCheck className="shrink-0 text-ready" size={20} />
              <span className="min-w-0">“{name.trim()}” is in your saved styles.</span>
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <a className="btn" href={`/styles?group=${encodeURIComponent(MY_STYLES)}`}>
                View my styles
              </a>
              <a className="btn btn-primary" href={`/create?style=${encodeURIComponent(saved)}`}>
                <Wand2 size={15} />
                Create with this style
              </a>
            </div>
          </>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="shrink-0 sm:w-1/2">
                <VideoPreview video={video} />
              </div>
              <div className="min-w-0">
                <p className="break-words font-medium">{video.title}</p>
                <p className="text-xs text-muted-foreground">A snapshot of this look</p>
              </div>
            </div>
            <fieldset disabled={busy} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Style name</span>
                <input
                  className="field h-9"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Look notes (optional)</span>
                <textarea
                  rows={3}
                  maxLength={4000}
                  className="field resize-y"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keep the rounded characters and soft sky…"
                />
                <span className="text-xs text-muted-foreground">Leave blank to use the video's look notes.</span>
              </label>
            </fieldset>
            <p className="text-xs text-muted-foreground">Later edits to this video won't change it.</p>
            {err && (
              <p role="alert" className="text-xs text-destructive">
                {err}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" disabled={busy} onClick={() => dialog.current?.close()}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy || !name.trim()}>
                {busy && <Loader2 size={16} className="animate-spin" />}Save style
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
