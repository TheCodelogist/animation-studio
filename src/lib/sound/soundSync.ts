// Scene frames are authoritative. A generated file's sync point is in real
// seconds after leading silence removal and never stretches with the voice.
import { unwarp, warp } from "../../../kit/timewarp.js";
import { validId } from "../../../kit/direction.js";
import type { Sfx } from "./sfx";

export type TimeMap = [number, number][] | null;
export type Sound = { at: "start" | "peak" | "contact"; name: string; seconds: number; syncOffset: number };
export type Cue = Omit<Sound, "at"> & { eventId: string; frame: number };
export type Silence = { from: number; to: number; recovery: number };
export type SceneAudio = { frames: number; cues: Cue[]; silences: Silence[] };
type Event = { id: string; subject: string; from: number; peak?: number; contact?: number; sound?: boolean | Sound };

// Called on validated metadata before the review converts its own working
// copy into voice frames. Do not keep tracks or browser objects in versions.
export function sceneAudio(frames: number, events: Event[], silences: Silence[] = []): SceneAudio {
  const cues: Cue[] = [];
  for (const e of events) {
    if (!e.sound) continue;
    const sound =
      e.sound === true
        ? {
            name: e.subject,
            at: e.contact != null ? "contact" : e.peak != null ? "peak" : "start",
            seconds: 1,
            syncOffset: 0,
          }
        : e.sound;
    const frame = sound.at === "contact" ? e.contact : sound.at === "peak" ? e.peak : e.from;
    if (frame == null) throw new Error(`Missing ${sound.at} frame for ${e.id}`);
    cues.push({ eventId: e.id, frame, name: sound.name, seconds: sound.seconds, syncOffset: sound.syncOffset });
  }
  return { frames, cues: cues.sort((a, b) => a.frame - b.frame).slice(0, 16), silences };
}

// The scene's clock jumps over a removed sentence within CUT seconds of voice (warpMap in src/lib/sound/voice.ts): its movements are not seen.
export const CUT = 0.001;
export const unseen = (map: TimeMap, t: number) =>
  !!map &&
  (t < map[0][1] || map.some(([v, s], i) => i > 0 && v - map[i - 1][0] < CUT * 1.5 && t > map[i - 1][1] && t < s));

export function placement(cue: Cue, map: TimeMap, syncOffset = cue.syncOffset) {
  const start = unwarp(map, cue.frame / 30) - syncOffset;
  // If the lead-in crosses frame zero, skip that part of the file.
  return { t: Math.max(0, start), off: Math.max(0, -start) };
}

export function syncEffects(list: Sfx[], audio: SceneAudio | undefined, map: TimeMap): Sfx[] {
  if (!audio) return list;
  const cues = new Map(audio.cues.map((c) => [c.eventId, c]));
  const out: Sfx[] = [];
  for (const s of list) {
    if (!s.eventId || s.manual) {
      out.push(s);
      continue;
    }
    const cue = cues.get(s.eventId);
    if (!cue || unseen(map, cue.frame / 30)) continue; // dormant until this movement is on screen again
    const { t, off } = placement(cue, map, s.syncOffset);
    out.push({ ...s, t, off, len: (s.full ?? cue.seconds) - off });
  }
  return out.sort((a, b) => a.t - b.t);
}

export function remapVoice(list: Sfx[], previous: TimeMap, next: TimeMap) {
  // Only legacy clips have a saved voice time that must follow each warp.
  return list.map((s) =>
    s.eventId || s.manual ? s : { ...s, t: +Math.max(0, unwarp(next, warp(previous, s.t))).toFixed(3) },
  );
}

export function pendingCues(audio: SceneAudio, list: Sfx[], deleted: string[] = [], add = false) {
  const skip = new Set(deleted);
  for (const s of list) if (s.eventId && (add || s.manual)) skip.add(s.eventId);
  return audio.cues.filter((c) => !skip.has(c.eventId));
}

// A download can overlap a timeline edit. Reconcile against the latest
// project and replace only cues for which a new file was actually made.
export function mergeEffects(audio: SceneAudio, list: Sfx[], deleted: string[] | undefined, add: boolean, made: Sfx[]) {
  const wanted = new Set(pendingCues(audio, list, deleted, add).map((c) => c.eventId));
  const fresh = new Map<string, Sfx>();
  for (const s of made) if (s.eventId && wanted.has(s.eventId)) fresh.set(s.eventId, s);
  const keep = list.filter((s) => !s.eventId || !fresh.has(s.eventId));
  return [...keep, ...fresh.values()].sort((a, b) => a.t - b.t);
}

// Undoing a deletion brings the id back. Redoing it suppresses the same
// movement again. A detached copy never owns the original movement.
export function deletedEvents(deleted: string[] = [], before: Sfx[], after: Sfx[]) {
  const ids = new Set(deleted);
  for (const s of before) if (s.eventId) ids.add(s.eventId);
  for (const s of after) if (s.eventId) ids.delete(s.eventId);
  return [...ids];
}

export function restoreSync(x: Record<string, unknown>, used: Set<string>) {
  const eventId = x.eventId;
  if (eventId !== undefined) {
    if (typeof eventId !== "string" || !validId(eventId) || used.has(eventId))
      throw new Error("Invalid or duplicate sound event");
    used.add(eventId);
  }
  const syncOffset = x.syncOffset;
  if (
    syncOffset !== undefined &&
    (typeof syncOffset !== "number" || !Number.isFinite(syncOffset) || syncOffset < 0 || syncOffset >= 4)
  )
    throw new Error("Invalid sound sync offset");
  return { eventId, syncOffset, manual: x.manual === true || undefined };
}

export type MusicGap = { start: number; end: number; recovery: number };
export function musicGaps(audio: SceneAudio, map: TimeMap): MusicGap[] {
  const seconds = (f: number) => unwarp(map, f / 30);
  return audio.silences.map(({ from, to, recovery }) => ({
    start: seconds(from),
    end: seconds(to),
    recovery: seconds(to + recovery) - seconds(to),
  }));
}

export function musicEnvelope(gaps: MusicGap[] | undefined, t: number) {
  let gain = 1;
  for (const gap of gaps ?? []) if (t >= gap.start) gain *= Math.min(1, Math.max(0, (t - gap.end) / gap.recovery));
  return gain;
}
