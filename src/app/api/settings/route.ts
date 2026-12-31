import { isSoundPreference } from "@/lib/sound/soundSources";
import { agentPatch, agentSettings, isAgent, legacySettings } from "@/lib/agents/chat";
import {
  CODEX_MODELS,
  CODEX_EFFORTS,
  CLAUDE_MODELS,
  CLAUDE_EFFORTS,
  getSettings,
  isReviewRounds,
  saveSettings,
} from "@/lib/core/server";

// the key itself never goes back to the browser: only its last four characters
export async function GET() {
  const s = getSettings(),
    agents = agentSettings(s);
  return Response.json({
    soundSource: isSoundPreference(s.soundSource) ? s.soundSource : "procedural",
    hasKey: !!s.elevenKey,
    last4: s.elevenKey?.slice(-4) ?? "",
    elevenModel: s.elevenModel || "eleven_multilingual_v2",
    reviewRounds: s.reviewRounds === 1 ? 1 : 2,
    defaultAgent: isAgent(s.defaultAgent) ? s.defaultAgent : "claude",
    voiceId: s.voiceId || "cjVigY5qzO86Huf0OWal",
    voiceName: s.voiceName || "Eric",
    agents,
    ...legacySettings(agents),
    claudeModels: CLAUDE_MODELS,
    claudeEfforts: CLAUDE_EFFORTS,
    codexModels: CODEX_MODELS,
    codexEfforts: CODEX_EFFORTS,
  });
}
export async function PUT(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b))
    return Response.json({ error: "Invalid settings." }, { status: 400 });
  if (b.defaultAgent !== undefined && !isAgent(b.defaultAgent))
    return Response.json({ error: "Invalid default agent." }, { status: 400 });
  if (b.reviewRounds !== undefined && !isReviewRounds(b.reviewRounds))
    return Response.json({ error: "Scene review rounds must be 1 or 2." }, { status: 400 });
  if (b.soundSource !== undefined && !isSoundPreference(b.soundSource))
    return Response.json({ error: "Invalid sound source." }, { status: 400 });
  let patch;
  try {
    patch = agentPatch(b);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  const s = getSettings();
  // On a legacy client's first save, seed Codex script defaults from the submitted legacy options.
  const current = agentSettings({
    ...s,
    codexModel: b.codexModel ?? s.codexModel,
    codexEffort: b.codexEffort ?? s.codexEffort,
  });
  const agents = {
    claude: { ...current.claude, ...patch.claude },
    codex: { ...current.codex, ...patch.codex },
    gemini: { ...current.gemini, ...patch.gemini },
  };
  Object.assign(s, { agents }, legacySettings(agents));
  if (b.defaultAgent !== undefined) s.defaultAgent = b.defaultAgent;
  if (b.reviewRounds !== undefined) s.reviewRounds = b.reviewRounds;
  if (b.soundSource !== undefined) s.soundSource = b.soundSource;
  if (typeof b.elevenKey === "string") s.elevenKey = b.elevenKey.trim() || undefined; // "" removes it
  if (typeof b.elevenModel === "string" && /^[a-z0-9_]{1,64}$/.test(b.elevenModel)) s.elevenModel = b.elevenModel;
  if (typeof b.voiceId === "string" && /^[A-Za-z0-9]{1,64}$/.test(b.voiceId)) {
    s.voiceId = b.voiceId;
    s.voiceName = String(b.voiceName ?? "").slice(0, 80);
  } // it goes into the ElevenLabs URL path
  saveSettings(s);
  return Response.json({ ok: true });
}
