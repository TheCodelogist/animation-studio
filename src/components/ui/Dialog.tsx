"use client";
// The app's own confirm / message popup (instead of the browser's alert / confirm). Call it from any click handler:
//   if (!(await ask({ title: "Remove the music?", ok: "Remove", danger: true }))) return;
//   await tell("Could not upload the file.");
import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, Info } from "lucide-react";

type Opts = { title: string; body?: React.ReactNode; ok?: string; cancel?: string | null; danger?: boolean };

function Box({ o, done }: { o: Opts; done: (v: boolean) => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    okRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") done(false);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [done]);
  const Icon = o.danger ? AlertTriangle : Info;
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-6" onClick={() => done(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        className="w-full max-w-md space-y-3 rounded-xl border border-border bg-card p-5 text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${o.danger ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"}`}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 space-y-2">
            <div id="dlg-title" className="font-semibold">
              {o.title}
            </div>
            {o.body && <div className="whitespace-pre-line text-sm text-muted-foreground">{o.body}</div>}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          {o.cancel !== null && (
            <button className="btn" onClick={() => done(false)}>
              {o.cancel ?? "Cancel"}
            </button>
          )}
          <button ref={okRef} className={`btn ${o.danger ? "btn-danger" : "btn-primary"}`} onClick={() => done(true)}>
            {o.ok ?? "OK"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** a yes / no question; resolves true on OK */
export function ask(o: Opts): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.body.appendChild(document.createElement("div")),
      root = createRoot(host);
    const done = (v: boolean) => {
      root.unmount();
      host.remove();
      resolve(v);
    };
    root.render(<Box o={o} done={done} />);
  });
}
/** a message with one button */
export const tell = (title: string, body?: React.ReactNode) => ask({ title, body, cancel: null }).then(() => undefined);
