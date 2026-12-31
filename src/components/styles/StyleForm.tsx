"use client";
// Write a style by hand, or change a saved one: a name, an optional general style it builds on, and the look in words.
import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { saveJson } from "@/lib/browser/saveNotice";
import { isSavedStyle } from "@/lib/styles/look";

export type StyleFields = { id: string; name: string; base: string; prompt: string };
type General = { id: string; name: string; group: string };

export function StyleForm({
  style,
  onSaved,
  onClose,
}: {
  style: StyleFields;
  onSaved: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState(style),
    [general, setGeneral] = useState<General[]>([]),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    fetch("/api/styles")
      .then((r) => r.json())
      .then((l: General[]) => setGeneral(l.filter((x) => !isSavedStyle(x.id))))
      .catch(() => setErr("Could not load the general styles."));
  }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await saveJson("/api/styles", { method: "POST", body: JSON.stringify(edit) });
    setBusy(false);
    if (r.error) return setErr(r.error);
    onSaved();
    dialog.current?.close();
  };
  return (
    <dialog
      ref={dialog}
      aria-labelledby="style-form-title"
      onClose={onClose}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      className="m-auto max-h-[90vh] w-[92vw] max-w-2xl rounded-xl border border-border bg-card text-sm text-foreground shadow-2xl backdrop:bg-black/60"
    >
      <form onSubmit={save} className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id="style-form-title" className="text-base font-semibold">
            {style.id ? `Edit “${style.name}”` : "New style"}
          </h2>
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-medium">Name</span>
            <input
              className="field h-9"
              required
              maxLength={60}
              placeholder="e.g. Soft paper world"
              value={edit.name}
              onChange={(e) => setEdit({ ...edit, name: e.target.value })}
              autoFocus
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium">
              Builds on <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <select
              className="field h-9 py-0"
              value={edit.base}
              onChange={(e) => setEdit({ ...edit, base: e.target.value })}
            >
              <option value="">No general style: only the description</option>
              {edit.base && !general.some((x) => x.id === edit.base) && <option value={edit.base}>{edit.base}</option>}
              {[...new Set(general.map((g) => g.group))].map((g) => (
                <optgroup key={g} label={g}>
                  {general
                    .filter((x) => x.group === g)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-medium">
            The look{" "}
            <span className="font-normal text-muted-foreground">
              — added on top of the general style; where they differ, this wins
            </span>
          </span>
          <textarea
            rows={8}
            maxLength={4000}
            className="field resize-y"
            value={edit.prompt}
            onChange={(e) => setEdit({ ...edit, prompt: e.target.value })}
            placeholder={
              "e.g. Rounded, friendly shapes cut from thick paper; soft shadows.\nCalm, optimistic mood; no dark or scary scenes."
            }
          />
        </label>
        <p className="text-xs text-muted-foreground">Your own colours and logo stay in the Brand kit.</p>
        {err && (
          <p role="alert" className="text-xs text-destructive">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" disabled={busy} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy || !edit.name.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {style.id ? "Save" : "Add style"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
