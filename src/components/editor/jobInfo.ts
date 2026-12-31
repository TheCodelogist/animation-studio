// The jobs of the editor: what can be started, with which options, and what the user reads before.
import type { Bed, MusicSource, SfxSource } from "@/lib/sound/soundSources";
import type { LookDraft } from "@/lib/styles/saveLook";

export type JobKind = "script" | "voice" | "lines" | "scene" | "improve" | "render" | "export" | "music" | "sfx";
export type Job = {
  kind: string;
  status: string;
  step: string;
  log: string[];
  error?: string;
  stopped?: boolean;
  started: string;
};
export type Quality = "1080p" | "4k";
/** what the user can choose before a job starts */
export type JobOptions = {
  depth: "lite" | "fast" | "thorough";
  method: string;
  voiceMode: "tight" | "fit" | "rebuild" | "plain" | "part";
  only: number[]; // the sentences to read again
  tones: Record<number, string>;
  musicPrompt: string;
  musicSource: MusicSource;
  bed: Bed;
  sfxSource: SfxSource;
  quality: Quality;
  cinematic: boolean;
};
export type StartOpts = Partial<JobOptions> & { look?: LookDraft };

export const jobInfo = (agent: string): Record<JobKind, { title: string; what: string; changes: string[] }> => ({
  script: {
    title: "Write the script again",
    what: `${agent} researches the facts and rewrites the script at the selected depth.`,
    changes: [
      "This replaces the script, including manual text edits. The existing voice, scenes and render will be out of date.",
      "You review the new script, then the voice and the scene are made again for it.",
    ],
  },
  voice: {
    title: "Make the voice again",
    what: "The narrator (your ElevenLabs voice) reads the current text again and the word timing is measured again.",
    changes: ["The current voice is replaced. Check scene timing, sound effects and camera holds afterwards."],
  },
  lines: {
    title: "Change sentences",
    what: "Only the changed sentences are recorded again. The scenes follow the new voice.",
    changes: ["The rest of the voice and the scenes stay as they are."],
  },
  scene: {
    title: "Build the scenes again",
    what: `${agent} writes the whole three.js scene again from the script, the voice timing and the animation brief, then tests it in a browser.`,
    changes: [
      "Your current scene is kept as a version: Undo brings it back.",
      "Camera holds are kept. Check them and the sound effects against the new scene.",
    ],
  },
  improve: {
    title: "Visual improvement",
    what: `${agent} looks at stills across the video like a first-time viewer and fixes what catches the eye: clipping, cut-off text, empty or unclear shots, anything that looks wrong or cheap.`,
    changes: [
      "The scene before the round is kept as a version: Undo brings it back.",
      "The voice and its timing do not change.",
    ],
  },
  music: {
    title: "Make background music",
    what: "Choose an offline loop, match an Openverse track to your story or fit an ElevenLabs score to the narration.",
    changes: [
      "This replaces any current track, including uploaded music.",
      "Adjust its volume on the Music lane. Fitted scores play without ducking.",
    ],
  },
  sfx: {
    title: "Add sound effects",
    what: "Sounds follow the scene’s movement cues. For older scenes, the agent estimates timing from the animation and narration.",
    changes: [
      "Scenes with movement cues keep moved, trimmed and deleted effects. Older scenes replace all clips, including manual edits.",
      "They show on the timeline: drag to move, × to remove. They are mixed in when you render.",
    ],
  },
  export: {
    title: "Project files (ZIP)",
    what: "Create an editable ZIP with the scene code, an offline player, a clean video, available audio tracks, subtitles and stills.",
    changes: [
      "Camera changes are saved first. Your existing video stays intact.",
      "A successful export replaces the last ZIP. Export again after editing.",
    ],
  },
  render: {
    title: "Render the video",
    what: "Every frame is drawn in a hidden browser with your saved camera holds and the voice, then joined into output.mp4.",
    changes: ["The previous output.mp4 is replaced.", "Unsaved camera changes are saved first."],
  },
});
