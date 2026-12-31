import { readTimelineDirection } from "../../../kit/directionTimeline.js";
import { unwarp } from "../../../kit/timewarp.js";
import { sceneAudio } from "../sound/soundSync";
import type { ReviewPlan } from "./directionChecks";

export type DirectionItem = { label: string; start: number; end?: number };
export type DirectionTracks = Record<"movement" | "lighting" | "camera" | "sound", DirectionItem[]>;

/** Convert inclusive scene frames to voice seconds once, when the iframe is ready. */
export function directionTracks(raw: unknown, voiceFrames: number): DirectionTracks | undefined {
  const plan = readTimelineDirection(raw, voiceFrames);
  if (!plan) return;
  const events: ReviewPlan["events"] = plan.events;
  const tracks: DirectionTracks = { movement: [], lighting: [], camera: [], sound: [] };
  const seconds = (frame: number) => Math.max(0, Math.min(voiceFrames / 30, unwarp(plan.map, frame / 30)));
  const span = (label: string, from: number, to: number) => ({ label, start: seconds(from), end: seconds(to + 1) });

  for (const e of events) {
    tracks.movement.push(span(`${e.id} · ${e.subject}`, e.from, e.to));
    if (e.effect || e.target) {
      const subject = e.target ?? e.subject;
      tracks.lighting.push(span(e.effect ? `Lighting · ${subject}` : `Target · ${subject}`, e.from, e.to));
    }
  }
  for (const a of plan.accents) {
    const lane = ["Wash", "Flash", "Emphasis"].includes(a.kind) ? tracks.lighting : tracks.camera;
    lane.push(span(a.subject ? `${a.kind} · ${a.subject}` : a.kind, a.from, a.to));
  }

  // Show planned accents, even if the user has moved or removed the actual effect.
  // syncOffset shifts the file start only. It never shifts the movement marker.
  const audio = sceneAudio(plan.frames, events, plan.silences);
  for (const cue of audio.cues) {
    const e = events.find((e) => e.id === cue.eventId)!;
    const at =
      typeof e.sound === "object" ? e.sound.at : e.contact != null ? "contact" : e.peak != null ? "peak" : "start";
    tracks.sound.push({ label: `${cue.name} · ${e.id} ${at}`, start: seconds(cue.frame) });
  }
  for (const gap of audio.silences)
    tracks.sound.push({ label: "Music pause", start: seconds(gap.from), end: seconds(gap.to) });

  for (const lane of Object.values(tracks)) lane.sort((a, b) => a.start - b.start);
  return tracks;
}
