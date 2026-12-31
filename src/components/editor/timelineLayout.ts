// What the timeline's lanes share: their data, sizes and the place of a clip.
export type Shot = {
  id: string;
  from: number;
  to: number;
  pos: number[];
  yaw: number;
  pitch: number;
  fov: number;
  drift?: number | boolean;
}; // drift: gentle sway strength 0-100 % (true = 50, from older saves)
export type Word = { word: string; start: number; end: number };
export type Fx = {
  id: string;
  t: number;
  len?: number;
  off?: number;
  full?: number;
  name: string;
  source: string;
  credit?: string;
  volume?: number;
}; // plays off .. off+len of a file full s long
export type SoundLane = "narration" | "music" | "effects";
/** what a volume change is for: a whole lane, or one clip (a clip's own volume overrides its lane; null = follow the lane) */
export type SoundTarget = { lane: SoundLane } | { sentence: number } | { music: true } | { fx: string };
export type SoundLevels = {
  narration: number;
  music: number;
  effects: number;
  sentences: Record<string, number>;
  musicOwn?: number;
};

/** px: the column with the lane names, a lane, a clip, and the way down to the next row of clips */
export const LABEL = 148;
const ROW = 36,
  CLIP = 30,
  STEP = CLIP + 3;
export const laneHeight = (rows: number) => ROW + (rows - 1) * STEP;
export const clipBox = (left: number, width: number, row = 0) => ({ left, width, top: 3 + row * STEP, height: CLIP });

/** overlapping clips go one under another: each gets the first row where the clip before it has ended (a..b in px) */
export function stack(spans: { a: number; b: number }[]) {
  const ends: number[] = [],
    row = new Array<number>(spans.length);
  spans
    .map((s, i) => ({ ...s, i }))
    .sort((x, y) => x.a - y.a)
    .forEach((s) => {
      let r = ends.findIndex((e) => e <= s.a + 0.5);
      if (r < 0) r = ends.length;
      ends[r] = s.b;
      row[s.i] = r;
    });
  return { row, rows: Math.max(1, ends.length) };
}

/** the part of an effect's file that plays (seconds); older effects without len played 4 s (src/lib/sound/music.ts) */
export const fxSpan = (f: { len?: number; off?: number; full?: number }) => {
  const off = f.off ?? 0,
    full = Math.max(f.full ?? f.len ?? 4, off + 0.05);
  return { off, full, len: Math.min(f.len ?? 4, full - off) };
};

/** 0-100 */
export const driftOf = (s: Shot) => (s.drift === true ? 50 : Math.max(0, Math.min(100, Number(s.drift) || 0)));
export function sentences(words: Word[]) {
  const out: { text: string; start: number; end: number }[] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    if (/[.!?]["')]*$/.test(w.word)) {
      out.push({ text: cur.map((x) => x.word).join(" "), start: cur[0].start, end: w.end });
      cur = [];
    }
  }
  if (cur.length) out.push({ text: cur.map((x) => x.word).join(" "), start: cur[0].start, end: cur.at(-1)!.end });
  return out;
}
export function ticks(duration: number, pps: number) {
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => s * pps >= 56) ?? 600;
  return [...Array(Math.floor(duration / step) + 1)].map((_, i) => i * step);
}

/** calls `move` with the way since the press until the button is let go, then `end` */
export function drag(e: { clientX: number }, move: (dx: number, m: PointerEvent) => void, end?: () => void) {
  const x0 = e.clientX,
    onMove = (m: PointerEvent) => move(m.clientX - x0, m),
    onUp = () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      end?.();
    };
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onUp);
}
