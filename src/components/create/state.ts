// What the editor state says while a video is being made (GET /api/projects/<id>/state).
import { type ChatDefaults } from "@/lib/agents/chat";
import { type LookProject } from "@/components/styles/LookPicker";
import { type ProjectOrigin } from "@/lib/projects/createFlow";

// ---- writing -> review -> generate, for one project
export type State = {
  chatDefaults: ChatDefaults;
  script?: string;
  project: ProjectOrigin & LookProject & { id: string; title: string; seconds: number; depth?: string };
  job: {
    agent?: ChatDefaults["defaultAgent"];
    kind: string;
    status: string;
    step: string;
    log: string[];
    error?: string;
    stopped?: boolean;
    started: string;
  } | null;
  narration: string;
  duration?: number;
  beats: { role: string }[];
  refs: string[];
  story?: Story;
};

export type Story = {
  facts: number;
  hooks: number;
  frames: number;
  hooksKept: number;
  framesKept: number;
  leadHook: string;
  openings: number;
  variants: number;
};
