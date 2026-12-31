"use client";
// Marks on the picture: the list above the stage, with what should change at each one.
import { Loader2, Send, X, Pencil } from "lucide-react";
import { type Mark } from "@/components/editor/MarkLayer";
import { clock } from "@/lib/browser/client";

export function MarksBar({
  marks,
  setMarks,
  editing,
  onEdit,
  onOpen,
  onDone,
  onSend,
  sending,
  disabled,
  recipient,
}: {
  marks: Mark[];
  setMarks: (marks: Mark[]) => void;
  editing: string | null;
  onEdit: (id: string | null) => void;
  onOpen: (mark: Mark) => void;
  onDone: () => void;
  onSend: () => void;
  sending: boolean;
  disabled: boolean;
  recipient: string;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-[200px] flex-1 text-xs text-muted-foreground">
          <b className="text-foreground">Draw</b> on the picture to mark anything (circle, underline, arrow; a click
          marks a spot), write what should change and press <b className="text-foreground">OK</b>. Marks stay on their
          frame.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {!!marks.length && (
            <button
              className="btn"
              onClick={() => {
                setMarks([]);
                onEdit(null);
              }}
            >
              Clear all
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              setMarks(marks.filter((m) => m.text.trim()));
              onEdit(null);
              onDone();
            }}
          >
            Done
          </button>
          <button className="btn btn-primary" disabled={!marks.length || disabled} onClick={onSend}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send all to {recipient}
          </button>
        </div>
      </div>
      {!!marks.length && (
        <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-auto">
          {marks.map((m, i) => (
            <li
              key={m.id}
              className={`flex max-w-[260px] items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-1 text-xs ${m.id === editing ? "border-red-500 bg-red-500/10" : "border-border bg-card"}`}
            >
              <button
                className="flex min-w-0 items-center gap-1.5"
                onClick={() => onOpen(m)}
                title={m.text || "No text yet"}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                  {i + 1}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{clock(m.t)}</span>
                <span className={`truncate ${m.text ? "" : "italic text-muted-foreground"}`}>
                  {m.text || "no text yet"}
                </span>
              </button>
              <button
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Edit mark ${i + 1}`}
                title="Edit"
                onClick={() => onOpen(m)}
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Remove mark ${i + 1}`}
                title="Remove"
                onClick={() => {
                  setMarks(marks.filter((x) => x.id !== m.id));
                  if (editing === m.id) onEdit(null);
                }}
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
