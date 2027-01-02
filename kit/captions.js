// Captions: ONE centred line (centre x 540, baseline y 1190 = 62 % on a 1080x1920 frame, above what Reels / Shorts cover),
// Default Arial Black, cap height 54 px, white fill, 4-5 px black stroke all round + soft black drop shadow (+2.5, +3, blur 4),
// 1-3 words, hard swap on exact frames, no animation, drawn on the 2D overlay over everything.
import { S } from './scale.js';
import { captionFontCSS } from './captionFonts.js';

// on a 16:9 frame (globalThis.FRAME) the line sits at the same share of the height, centred
const FW = globalThis.FRAME?.W ?? 1080, FH = globalThis.FRAME?.H ?? 1920;
// The app sets window.CAPTION_STYLE when serving the scene for preview or export.
const CS = globalThis.CAPTION_STYLE ?? {};
export const CAPTION = { x: FW / 2, baseline: Math.round(FH * (CS.y ?? 0.62)), font: captionFontCSS(CS.font, CS.size), fill: CS.color ?? '#fefdfc', hscale: 0.96, maxWidth: 1000, on: !globalThis.CLEAN_RENDER && CS.on !== false };

function style(g) { g.font = CAPTION.font; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.letterSpacing = '-1.5px'; g.wordSpacing = '-5px'; g.lineJoin = 'round'; }

// Normalised review bounds including the stroke, at the same scale as drawCaption.
export function captionBounds(g, text) {
  g.save(); style(g);
  const m = g.measureText(text);
  g.restore();
  const w = (m.width + 1.5) * CAPTION.hscale, k = Math.min(1, CAPTION.maxWidth / w);
  const half = (w / 2 + 5) * k;
  return [(CAPTION.x - half) / FW, (CAPTION.baseline - (m.actualBoundingBoxAscent + 5) * k) / FH,
    (CAPTION.x + half) / FW, (CAPTION.baseline + (m.actualBoundingBoxDescent + 5) * k) / FH];
}

// gold (a caption's `gold: true`): the emphasis style for a number - the fill stays near-white,
// a gold rim inside the black stroke and a soft gold glow outside it
// Optional highlight = { index, color } for a single word (zero-based, including its punctuation).
export function drawCaption(g, text, gold = false, highlight) {
  if (globalThis.CLEAN_RENDER) return;
  g.save(); style(g);
  const w = g.measureText(text).width + 1.5, k = Math.min(1, CAPTION.maxWidth / (w * CAPTION.hscale));
  g.translate(CAPTION.x, CAPTION.baseline); g.scale(CAPTION.hscale * k, k);
  const x = -w / 2;
  g.strokeStyle = '#000'; g.lineWidth = 9.5;
  g.shadowColor = '#000'; g.shadowBlur = 4 * S; g.shadowOffsetX = 2.5 * S; g.shadowOffsetY = 3 * S; g.strokeText(text, x, 0);   // shadow sizes ignore the canvas transform: device pixels
  if (gold) { g.shadowColor = '#ffb81c'; g.shadowBlur = 22 * S; g.shadowOffsetX = g.shadowOffsetY = 0; g.strokeText(text, x, 0); }
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.strokeText(text, x, 0);
  if (gold) { g.strokeStyle = '#f2b52a'; g.lineWidth = 2.0; g.strokeText(text, x, 0); }
  g.fillStyle = gold ? '#fff9ee' : CAPTION.fill; g.fillText(text, x, 0);
  if (highlight) {
    const word = [...text.matchAll(/\S+/g)][highlight.index];
    if (word) {
      g.fillStyle = highlight.color;
      g.fillText(word[0], x + g.measureText(text.slice(0, word.index)).width, 0);
    }
  }
  g.restore();
}

// words: [{ text, from, to }] (frames, inclusive). Returns a stage module.
export async function captions(words, overlay) {
  for (const [i, w] of words.entries()) {
    if (!(w.to >= w.from)) throw new Error(`caption ${i} "${w.text}": to < from`);
    if (i && w.from <= words[i - 1].to) throw new Error(`caption ${i} "${w.text}" overlaps the previous one`);
    if (w.text.trim().split(/\s+/).length > 3) console.warn(`caption "${w.text}" has more than 3 words`);
  }
  await document.fonts.load(CAPTION.font);
  const g = overlay.getContext('2d');
  return { update(t, frame) { if (!CAPTION.on) return; const F = Math.floor(frame + 1e-6), w = words.find((c) => F >= c.from && F <= c.to); if (w) drawCaption(g, w.text, !!w.gold, w.highlight); } };
}

// DRAFT ONLY, for a plan without a voice yet (final captions: captionsFromWords above).
// Narration string -> caption chunks of 1-3 words at ~wps words per second (a brisk voice: 3.33-3.81; pass wps: 3.5), longer words held longer,
// a chunk always ends at punctuation. Returns [{ text, from, to }]; result.frames = first frame after the last caption,
// result.rate = caption swaps per second (aim for 2.4-3.0).
//   text as an ARRAY = your own chunks, only timed: layoutNarration(['Why', 'does a', 'lighthouse', 'beam', 'spin?'])
//   frames: N = fit the whole narration into exactly N frames (the last caption ends on frame N - 1); wps is then derived, not used
export function layoutNarration(text, { start = 0, wps = 3, fps = 30, maxWords = 2, maxChars = 9, frames } = {}) {
  let chunks = [], cur = [];
  if (Array.isArray(text)) chunks = text.map((c) => c.trim().split(/\s+/));
  else {
    const flush = () => { if (cur.length) chunks.push(cur); cur = []; };
    for (const w of text.trim().split(/\s+/)) {
      if (cur.length && (cur.length >= maxWords || cur.join(' ').length + 1 + w.length > maxChars)) flush();
      cur.push(w); if (/[.,!?;:]$/.test(w)) flush();
    }
    flush();
  }
  const dur = (w) => (fps / wps) * (0.5 + 0.5 * Math.min(w.replace(/\W/g, '').length, 10) / 4.7) + (/[.!?]$/.test(w) ? 2 : 0);
  const durs = chunks.map((c) => Math.max(3, c.reduce((s, w) => s + dur(w), 0)));
  const k = frames != null ? (frames - start) / durs.reduce((a, b) => a + b, 0) : 1;      // frames given: stretch every caption by the same factor
  let tt = start; const out = [];
  chunks.forEach((c, i) => { const from = Math.round(tt); tt += durs[i] * k; out.push({ text: c.join(' '), from, to: Math.round(tt) - 1 }); });
  out.frames = Math.round(tt); out.rate = out.length / ((out.frames - start) / fps);
  const short = out.find((c) => c.to - c.from < 2); if (short) throw new Error(`layoutNarration: caption "${short.text}" would last under 3 frames - too much text for ${frames ?? out.frames} frames`);
  return out;
}

// REAL voice-over timings -> captions. words: [{ word, start, end }] in seconds, one per narration word (kit/tools/align.py writes
// words.js). Same chunking rules and same return shape as layoutNarration (so frameOf works on it), but every caption swaps in on
// the frame of its first word's onset: round(start * fps). The first caption is on from frame 0 and there is never a blank.
// result.frames = video length that ends `tail` seconds after the last word (0.05-0.3 s; default 0.3 = 9 frames, so the payoff on the last word is SEEN and its hit rings out) - use it as plan.frames.
// A chunk that would last under minFrames joins the next one (up to 3 words).
//   chunks: ['You see,', 'he waved', 'at a', ...] = your own grouping of the same words (to raise the swap rate or rescue a stranded "a")
/**
 * @param {{word: string, start: number, end: number}[]} words
 * @param {{fps?: number, maxWords?: number, maxChars?: number, minFrames?: number, tail?: number, frames?: number, chunks?: string[]}} [options]
 */
export function captionsFromWords(words, { fps = 30, maxWords = 2, maxChars = 9, minFrames = 3, tail = 0.3, frames, chunks: own } = {}) {
  const on = (w) => Math.round(w.start * fps), text = (c) => c.map((w) => w.word).join(' ');
  let chunks = [], cur = [], k = 0;
  const flush = () => { if (cur.length) chunks.push(cur); cur = []; };
  if (own) {
    chunks = own.map((c) => words.slice(k, k += c.trim().split(/\s+/).length));
    if (own.join(' ').replace(/\s+/g, ' ').trim() !== text(words)) throw new Error('captionsFromWords: chunks do not spell the narration of the word timings');
  } else for (const w of words) {
    if (cur.length && (cur.length >= maxWords || text(cur).length + 1 + w.word.length > maxChars)) flush();
    cur.push(w); if (/[.,!?;:]$/.test(w.word)) flush();
  }
  flush();
  for (let i = 0; i < chunks.length - 1;) {
    if (on(chunks[i + 1][0]) - on(chunks[i][0]) < minFrames && chunks[i].length + chunks[i + 1].length <= 3) chunks.splice(i, 2, [...chunks[i], ...chunks[i + 1]]); else i++;
  }
  const total = frames ?? Math.ceil((words.at(-1).end + tail) * fps);
  const out = chunks.map((c, i) => ({ text: text(c), from: i ? on(c[0]) : 0, to: (i + 1 < chunks.length ? on(chunks[i + 1][0]) : total) - 1 }));
  out.frames = total; out.rate = out.length / (total / fps); out.words = words; out.fps = fps;
  const short = out.find((c) => c.to - c.from < minFrames - 1); if (short) throw new Error(`captionsFromWords: caption "${short.text}" would last under ${minFrames} frames`);
  return out;
}

// The app's CAPTION_EDITS: sentences whose words changed after the scene was built. edits: [{ from, to (null = the end), chunks }] in
// scene frames, `to` exclusive. They replace the captions that start in their range; everything else stays as the scene made it.
export function editCaptions(list, edits, frames) {
  const all = [...list.filter((c) => !edits.some((e) => c.from >= e.from && c.from < (e.to ?? Infinity))), ...edits.flatMap((e) => e.chunks)].sort((a, b) => a.from - b.from);
  return all.map((c, i) => ({ ...c, to: Math.min(c.to, (all[i + 1]?.from ?? frames) - 1) })).filter((c) => c.to >= c.from);
}

// frame on which `word` (nth occurrence) is SPOKEN - only for captions made by captionsFromWords. Use it where a sound effect has to
// hit with the voice (an impact on the word "slam"); frameOf gives the frame its caption appears, which is up to 2 words earlier.
export function wordFrame(chunks, word, nth = 0) {
  const norm = (s) => s.toLowerCase().replace(/[^\w]/g, '');
  const hit = (chunks.words ?? []).filter((w) => norm(w.word) === norm(word))[nth];
  if (!hit) throw new Error(`wordFrame: "${word}" is not in the word timings`);
  return Math.round(hit.start * chunks.fps);
}

// first frame of the caption that contains `word` (nth occurrence) - tie character/camera beats to words with this
export function frameOf(chunks, word, nth = 0) {
  const norm = (s) => s.toLowerCase().replace(/[^\w\s]/g, '');                           // punctuation is ignored on both sides: 'Earth\'s' = 'earths', '800,000' = '800000'
  const hit = chunks.filter((c) => norm(c.text).split(/\s+/).includes(norm(word)))[nth];
  if (!hit) throw new Error(`frameOf: no caption contains "${word}"`);
  return hit.from;
}
