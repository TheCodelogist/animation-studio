// POST: the steps of a video and the actions of the editor. Long ones start a job and answer with it at once.
import fs from "node:fs";
import path from "node:path";
import { chatDefaults, chatRun } from "@/lib/agents/chat";
import { defaultAgentName, getSettings, saveProject, startJob, type Project } from "@/lib/core/server";
import { deleteProject } from "@/lib/projects/files";
import { buildJob, chatJob, effectsJob, musicJob, renderJob, voiceJob } from "@/lib/projects/projectJobs";
import { listRefs, saveRefs } from "@/lib/projects/refs";
import { reviseLines } from "@/lib/projects/revise";
import { deletePackage, exportPackage } from "@/lib/projects/sourcePackage";
import { markChanged, RECORD, startStep, withRollback } from "@/lib/projects/steps";
import { submittedCinematic } from "@/lib/scene/cinematic";
import { cleanup, cleanupPlan, makePoster } from "@/lib/scene/render";
import { generateScene, improveScene, writeStarter } from "@/lib/scene/scene";
import { resolveLook } from "@/lib/scene/sceneLook";
import { getVersions, restoreVersion } from "@/lib/scene/sceneVersions";
import { editNarration, suggestBrief } from "@/lib/script/brief";
import { sentencesOf } from "@/lib/script/sentences";
import { METHODS, runStory } from "@/lib/script/story";
import { setLevel } from "@/lib/sound/mix";
import { musicOf, setMusicOptions, suggestMusicPrompt, uploadMusic } from "@/lib/sound/music";
import { setSfx } from "@/lib/sound/sfx";
import { directReading } from "@/lib/sound/voice";
import { submittedLook } from "@/lib/styles/look";
import { err } from "./respond";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a request body: every handler checks the fields it uses
type Step = (request: { id: string; p: Project; body: any; base: string; d: string }) => Response | Promise<Response>;

const txt = (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");

export const steps: Record<string, Step> = {
  script: ({ id, p, body }) => {
    if (["lite", "fast", "thorough"].includes(body.depth)) p.depth = body.depth;
    if (body.method === "auto" || METHODS.some((m) => m.id === body.method)) p.method = body.method;
    return Response.json(
      startStep(id, "script", async (log, step) => {
        await runStory(p, log, step);
        p.pasted = false;
        p.stage = "script";
        saveProject(p);
      }),
    );
  },
  voice: ({ id, p, body, base }) =>
    Response.json(startStep(id, "voice", (log, step) => voiceJob({ id, p, body, base, log, step }))), // a voice redo keeps an existing scene
  // changed sentences: only they are recorded, the scene keeps its pictures (or changes the asked ones). [] = the saved text as it is
  lines: ({ id, body, base }) =>
    Response.json(
      startStep(id, "lines", async (log, step) => {
        await reviseLines(id, base, body.lines ?? [], log, step);
        await makePoster(id, base).catch(() => {});
      }),
    ),
  // the narration with audio tags (the agent's reading direction), for a take made outside the app (ElevenLabs MCP / website)
  reading: async ({ id, d }) =>
    Response.json({
      text: (await directReading(id, sentencesOf(txt(path.join(d, "narration.txt"))), () => {})).join(" "),
    }),
  // one round of visual enrichment: stills across the video -> the agent adds topic-true detail and fixes what looks wrong
  improve: ({ id, p, body, base }) =>
    Response.json(
      startStep(id, "improve", async (log, step) => {
        const n = Math.max(1, Math.min(9, Number(body.round) || 1));
        step(`Visual improvement, round ${n}`);
        await improveScene(p, base, n, log);
        await makePoster(id, base).catch(() => {});
      }),
    ),
  // "Generate animation" on the review screen: voice, then the scene (or the empty starter for Manual)
  build: ({ id, p, body, base }) =>
    Response.json(startStep(id, "build", (log, step) => buildJob({ id, p, body, base, log, step }))),
  music: ({ id, p, body, base }) =>
    Response.json(startStep(id, "music", (log, step) => musicJob({ id, p, body, base, log, step }))),
  "music-suggest": async ({ id }) => Response.json({ prompt: await suggestMusicPrompt(id) }),
  "music-upload": async ({ id, body }) => {
    await withRollback(id, [RECORD, "audio"], async () => {
      uploadMusic(id, String(body.data ?? ""), String(body.name ?? "Music"));
      markChanged(id, "music-upload");
    });
    return Response.json(musicOf(id));
  },
  "music-options": ({ id, body }) => {
    const result = setMusicOptions(id, body);
    markChanged(id, "music-options");
    return Response.json(result);
  },
  sfx: ({ id, body }) => Response.json(startStep(id, "sfx", (log, step) => effectsJob(id, body.source, log, step))),
  "sfx-options": ({ id, body }) => {
    const result = setSfx(id, body);
    markChanged(id, "sfx-options");
    return Response.json(result);
  },
  level: ({ id, body }) => {
    const result = setLevel(id, body);
    markChanged(id, "level");
    return Response.json(result);
  },
  brief: async ({ p, body }) => {
    // suggest Style / Setting / Story from the script (fills what the user left empty unless asked for one field)
    if (body.look !== undefined || body.style !== undefined || body.baseVideo !== undefined)
      Object.assign(p, resolveLook(p, submittedLook(body)));
    const r = await suggestBrief(
      p,
      body.field ?? null,
      typeof body.narration === "string" ? body.narration : undefined,
    );
    return Response.json(r);
  },
  "edit-script": async ({ p, body }) => {
    // "Ask for a change…": returns the proposed narration, the UI shows it before it is applied
    if (!body.instruction?.trim()) return err("Write what should change.");
    return Response.json(await editNarration(p, String(body.instruction), String(body.text ?? "")));
  },
  scene: ({ id, p, base }) =>
    Response.json(
      startStep(id, "scene", async (log, step) => {
        if (p.manual) {
          step("Writing the empty starter scene");
          writeStarter(p);
        } // Manual: the user builds it up with the agent
        else {
          step(`Writing the scene (${defaultAgentName()})`);
          await generateScene(p, base, log);
        }
        p.stage = "scene";
        saveProject(p);
        await makePoster(id, base).catch(() => {});
      }),
    ),
  export: ({ id, p, base }) => {
    if (p.id !== id) return err("project not found", 404);
    // Read-only job. A normal step marks the existing video stale.
    return Response.json(startJob(id, "export", (log, step) => exportPackage(p, base, log, step)));
  },
  render: ({ id, p, body, base }) => {
    const cinematic = body.cinematic === undefined ? undefined : submittedCinematic(p, body.cinematic);
    const job = startStep(id, "render", (log, step) => renderJob({ id, p, body, base, log, step, cinematic }));
    job.quality = body.quality === "4k" ? "4k" : "1080p";
    return Response.json(job);
  },
  chat: ({ id, p, body, base }) => {
    if (typeof body?.text !== "string" || !body.text.trim()) return err("Message is empty.");
    if (body.images != null && (!Array.isArray(body.images) || body.images.length > 8)) return err("At most 8 images.");
    const images = [...(body.images ?? []), body.image]
      .filter((x) => typeof x === "string" && x.startsWith("data:image/"))
      .slice(0, 8);
    const run = chatRun(body, chatDefaults(getSettings()), images.length);
    const t = Number.isFinite(Number(body.t)) ? Math.max(0, Number(body.t)) : 0;
    return Response.json(
      startStep(id, "chat", (log, step) => chatJob({ id, p, body, base, log, step, run, images, t }), run.agent),
    );
  },
  version: ({ id, body }) => {
    restoreVersion(id, Number(body.n));
    markChanged(id, "version");
    return Response.json(getVersions(id));
  },
  refs: ({ body, d }) => {
    saveRefs(d, body.refs ?? []);
    return Response.json(listRefs(d));
  },
  cleanup: ({ id, body }) => Response.json({ freed: cleanup(id, body.keys ?? []), plan: cleanupPlan(id) }),
  delete: ({ id, p, body }) => {
    // the whole video folder; the UI makes the user type the video's title first
    if (body.confirm !== p.title) return err("The title does not match.");
    deleteProject(id);
    deletePackage(p);
    return Response.json({ ok: true });
  },
};
