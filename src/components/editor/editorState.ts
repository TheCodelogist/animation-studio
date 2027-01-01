// What the editor and its panels share: the video's state from the server and one undo step.
import type { Voice } from "./TimelineVoice";
import { type MusicGap } from "@/lib/sound/soundSync";
import { type ChatEntry, type ChatDefaults } from "@/lib/agents/chat";
import { type Fx, type Shot } from "@/components/editor/timelineLayout";
import { type LookProject } from "@/lib/styles/look";
import { type CaptionStyle } from "@/components/editor/CaptionMenu";

export type EditorState = {
  soundDefaults: ReturnType<typeof import("@/lib/sound/soundSources").soundDefaults>;
  hasKey: boolean;
  project: LookProject & {
    sample?: boolean;
    stale?: { scene?: boolean; effects?: boolean };
    cinematic?: boolean;
    cinematicAllowed?: boolean;
    sfxDeleted?: string[];
    id: string;
    title: string;
    style: string;
    seconds: number;
    format?: string;
    stage?: string;
    manual?: boolean;
    setting?: string;
    styleNotes?: string;
    editNotes?: string;
    captions?: CaptionStyle;
  };
  job: {
    agent?: ChatDefaults["defaultAgent"];
    quality?: "1080p" | "4k";
    kind: string;
    status: string;
    step: string;
    log: string[];
    error?: string;
    stopped?: boolean;
    started: string;
  } | null;
  versions: { current: number; list: { n: number; label: string; audio?: { cues: { eventId: string }[] } }[] };
  camera: { shots: Shot[] };
  chat: ChatEntry[];
  chatDefaults: ChatDefaults;
  refs: string[];
  script: string;
  narration: string;
  words: { word: string; start: number; end: number }[];
  duration: number;
  voiceAt?: number;
  voice?: Voice | null;
  has: {
    source?: boolean;
    timing: boolean;
    script: boolean;
    voice: boolean;
    scene: boolean;
    video: boolean;
    video4k?: boolean;
    video4kNewer?: boolean;
    videoStale?: boolean;
    video4kStale?: boolean;
    voiceStale?: boolean;
    music?: boolean;
  };
  music: import("@/lib/sound/music").Music & { silences?: MusicGap[] };
  sfx: (Fx & { file: string; eventId?: string; manual?: boolean })[];
  levels: { narration: number; music: number; effects: number; sentences: Record<string, number> };
  gains: {
    voice: number;
    music: number;
    sentences: { start: number; end: number; gain: number }[];
    sfx: Record<string, number>;
  };
};
export const DOCK = 300,
  DOCK_MIN = 230; // timeline height (px): the default fits the toolbar, the ruler and all three tracks
// one undo step: the camera holds, the agent's scene version and the sound effects list (undefined = not part of this step's history)
export type FxSnap = Omit<Fx, "full"> & { file: string };
export type Snap = { shots: Shot[]; version: number; sfx?: FxSnap[] };
export const fxList = (l: (Fx & { file: string })[]): FxSnap[] => l.map(({ full: _full, ...x }) => x);
export type Cam = { pos: number[]; yaw: number; pitch: number; fov: number };
