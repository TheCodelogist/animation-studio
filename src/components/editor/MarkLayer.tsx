"use client";
// "Mark for Claude": free-hand strokes drawn on the picture, each with what should change there. A mark belongs to the
// frame it was drawn on (only that frame shows it). annotate() burns the strokes and their numbers into a screenshot.
import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";

export type Mark = { id: string; t: number; pts: [number, number][]; text: string; done?: boolean }; // points: share of width / height; done: OK pressed
export const sameFrame = (a: number, b: number) => Math.round(a * 30) === Math.round(b * 30);
const RED = "#ef4444";

// a click (or a tiny scribble) becomes a small ring around the spot
const ring = (x: number, y: number, aspect: number): [number, number][] =>
  Array.from({ length: 25 }, (_, i) => [
    x + 0.035 * Math.cos((i / 24) * 2 * Math.PI),
    y + 0.035 * aspect * Math.sin((i / 24) * 2 * Math.PI),
  ]);
const box = (pts: [number, number][]) => ({
  x0: Math.min(...pts.map((p) => p[0])),
  x1: Math.max(...pts.map((p) => p[0])),
  y0: Math.min(...pts.map((p) => p[1])),
  y1: Math.max(...pts.map((p) => p[1])),
});
/** marks saved before strokes existed were circles {x, y, r} */
export const upgradeMarks = (l: unknown[]): Mark[] =>
  l.map((m) => {
    const o = m as Mark & { x?: number; y?: number; r?: number };
    return o.pts
      ? o
      : {
          id: o.id,
          t: o.t,
          text: o.text,
          pts: Array.from(
            { length: 25 },
            (_, i) =>
              [
                o.x! + o.r! * Math.cos((i / 24) * 2 * Math.PI),
                o.y! + o.r! * (16 / 9) * Math.sin((i / 24) * 2 * Math.PI),
              ] as [number, number],
          ),
        };
  });

// Only the mark being edited has its text box open (OK saves it and closes it); saved marks show their stroke and number,
// and a click on the number opens it again. The list of all marks with Edit / remove lives in the editor's mark bar.
export function MarkLayer({
  marks,
  t,
  onChange,
  editing,
  onEdit,
}: {
  marks: Mark[];
  t: number;
  onChange: (m: Mark[]) => void;
  editing: string | null;
  onEdit: (id: string | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null),
    [size, setSize] = useState({ w: 1, h: 1 });
  const [draft, setDraft] = useState<[number, number][] | null>(null);
  useEffect(() => {
    const d = el.current;
    if (!d) return;
    const ro = new ResizeObserver(() => setSize({ w: d.clientWidth || 1, h: d.clientHeight || 1 }));
    ro.observe(d);
    return () => ro.disconnect();
  }, []);
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = el.current!.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  };
  const down = (e: React.PointerEvent) => {
    if (e.target !== el.current && !(e.target as Element).closest("svg")) return; // on a text box: not a new stroke
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft([at(e)]);
  };
  const move = (e: React.PointerEvent) => {
    if (draft) setDraft([...draft, at(e)]);
  };
  const up = () => {
    if (!draft) return;
    const b = box(draft),
      tiny = (b.x1 - b.x0) * size.w < 8 && (b.y1 - b.y0) * size.h < 8;
    const m: Mark = {
      id: Math.random().toString(36).slice(2, 9),
      t,
      pts: tiny ? ring(draft[0][0], draft[0][1], size.w / size.h) : draft,
      text: "",
    };
    // a new mark closes the open one: kept as saved when it has words, dropped when it is still empty
    setDraft(null);
    onChange([
      ...marks
        .filter((x) => x.id !== editing || x.text.trim())
        .map((x) => (x.id === editing ? { ...x, done: true } : x)),
      m,
    ]);
    onEdit(m.id);
  };
  const shown = marks.map((m, i) => ({ m, n: i + 1 })).filter(({ m }) => sameFrame(m.t, t));
  const path = (pts: [number, number][]) =>
    pts.map((p, i) => `${i ? "L" : "M"}${p[0] * size.w},${p[1] * size.h}`).join("");
  return (
    <div
      ref={el}
      className="absolute inset-0 cursor-crosshair touch-none overflow-hidden rounded-md"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
    >
      <svg className="absolute inset-0 h-full w-full" width={size.w} height={size.h}>
        {shown.map(({ m }) => (
          <path
            key={m.id}
            d={path(m.pts)}
            fill="none"
            stroke={RED}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ filter: "drop-shadow(0 0 1px rgba(0,0,0,.5))" }}
          />
        ))}
        {draft && (
          <path
            d={path(draft)}
            fill="none"
            stroke={RED}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.8}
          />
        )}
      </svg>
      {shown.map(({ m, n }) => {
        const b0 = box(m.pts);
        return (
          <button
            key={`n${m.id}`}
            className={`absolute flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white shadow ${m.id === editing ? "ring-2 ring-white" : ""}`}
            style={{ left: b0.x1 * size.w - 12, top: b0.y0 * size.h - 12, background: RED }}
            title={m.text || "No text yet"}
            aria-label={`Edit mark ${n}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onEdit(m.id)}
          >
            {n}
          </button>
        );
      })}
      {shown
        .filter(({ m }) => m.id === editing)
        .map(({ m, n }) => {
          const save = () => {
            if (m.text.trim()) {
              onChange(marks.map((x) => (x.id === m.id ? { ...x, text: x.text.trim(), done: true } : x)));
              onEdit(null);
            }
          };
          // the text box goes beside the mark where there is room, else under it (or over it near the bottom); never on the stroke
          const b = box(m.pts),
            bw = Math.min(224, size.w - 8),
            L = b.x0 * size.w,
            R = b.x1 * size.w,
            T = b.y0 * size.h,
            B = b.y1 * size.h;
          const pos =
            size.w - R >= bw + 14
              ? { left: R + 14, top: Math.min(size.h - 70, Math.max(4, T)) }
              : L >= bw + 14
                ? { left: L - bw - 14, top: Math.min(size.h - 70, Math.max(4, T)) }
                : {
                    left: Math.min(size.w - bw - 4, Math.max(4, (L + R) / 2 - bw / 2)),
                    top: B + 76 < size.h ? B + 10 : Math.max(4, T - 70),
                  };
          return (
            <div key={m.id}>
              <div
                className="absolute grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1 rounded-md border border-border bg-card/95 p-1 shadow-lg"
                style={{ ...pos, width: bw }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span
                  className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ background: RED }}
                >
                  {n}
                </span>
                <textarea
                  rows={2}
                  autoFocus
                  className="min-w-0 flex-1 resize-none bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                  placeholder="What should change here?"
                  value={m.text}
                  onChange={(e) => onChange(marks.map((x) => (x.id === m.id ? { ...x, text: e.target.value } : x)))}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      save();
                    }
                    if (e.key === "Escape") onEdit(null);
                  }}
                />
                <button
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`Remove mark ${n}`}
                  onClick={() => {
                    onChange(marks.filter((x) => x.id !== m.id));
                    onEdit(null);
                  }}
                >
                  <X className="h-3 w-3" />
                </button>
                <button
                  className="btn col-span-3 h-6 justify-center gap-1 px-2 text-[11px]"
                  disabled={!m.text.trim()}
                  onClick={save}
                  title="Save this note (Enter)"
                >
                  <Check className="h-3 w-3" />
                  OK
                </button>
              </div>
            </div>
          );
        })}
    </div>
  );
}

/** the screenshot with the marks of its frame drawn in (red strokes + their numbers), as a JPEG data URL */
export async function annotate(image: string, marks: { m: Mark; n: number }[]) {
  const img = new Image();
  img.src = image;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d")!,
    W = c.width,
    H = c.height,
    k = Math.max(14, W * 0.022);
  g.drawImage(img, 0, 0);
  for (const { m, n } of marks) {
    g.lineWidth = Math.max(3, W * 0.005);
    g.strokeStyle = RED;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    m.pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
    g.stroke();
    const b = box(m.pts),
      bx = b.x1 * W,
      by = b.y0 * H;
    g.fillStyle = RED;
    g.beginPath();
    g.arc(bx, by, k, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff";
    g.font = `bold ${Math.round(k * 1.2)}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(n), bx, by + 1);
  }
  return c.toDataURL("image/jpeg", 0.9);
}
