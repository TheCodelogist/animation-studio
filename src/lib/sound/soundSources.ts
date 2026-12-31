// Small shared vocabulary for Settings, the editor and server actions.
export const beds = ["warm", "wonder", "night", "tense", "bright", "ambient"] as const;
export type Bed = (typeof beds)[number];
export type MusicSource = "procedural" | "free" | "elevenlabs";
export type SfxSource = MusicSource;
export type SoundPreference = SfxSource;

export function isSoundPreference(value: unknown): value is SoundPreference {
  return value === "procedural" || value === "free" || value === "elevenlabs";
}

export function soundDefaults(settings: { soundSource?: unknown; elevenKey?: string }) {
  const paid = settings.soundSource === "elevenlabs" && !!settings.elevenKey;
  const source: MusicSource = paid ? "elevenlabs" : settings.soundSource === "free" ? "free" : "procedural";
  return { effects: source, music: source } as const;
}
