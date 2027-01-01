export const agents = { claude: "Claude", codex: "Codex", gemini: "Antigravity" };
export const agentLabels = { ...agents, claude: "Claude Code" };
export const agentIds = Object.keys(agents) as (keyof typeof agents)[];
export type Agent = keyof typeof agents;
export function isAgent(value: unknown): value is Agent {
  return agentIds.includes(value as Agent);
}

export const SCRIPT_MODEL = "claude-haiku-5-5";
export const CLAUDE_MODEL = "claude-opus-5-6";
export const CLAUDE_MODELS = [
  { id: "claude-opus-5-6", name: "Opus 5.6", note: "Best quality" },
  { id: "claude-sonnet-5-6", name: "Sonnet 5.6", note: "Faster, a little less careful" },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", note: "Fastest, uses the least of your plan" },
  { id: "claude-fable-5-2", name: "Fable 5.2", note: "" },
];
export const CLAUDE_EFFORTS = ["auto", "low", "medium", "high", "xhigh", "max"];
export const CODEX_MODELS = ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna", "gpt-6.2-astra"];
export const CODEX_EFFORTS = ["auto", "low", "medium", "high"];
// Base slugs from `agy models` 1.6.6; the effort goes in its own flag. All of them accept low, medium and high.
export const GEMINI_MODELS = [
  { id: "gemini-4-neon", name: "Gemini 4 Neon", note: "Best quality, needs a paid Google AI plan" },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", note: "Needs a paid Google AI plan" },
  { id: "gemini-helium", name: "Gemini Helium", note: "Fast, works on every plan" },
  { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", note: "Older, works on every plan" },
];
export const GEMINI_EFFORTS = ["auto", "low", "medium", "high"];

export function codexEffortFor(text: string, images: number, marks: number) {
  const request = text.trim().toLowerCase();
  if (
    images >= 3 ||
    marks >= 3 ||
    request.length >= 400 ||
    /\b(rebuild|redo|remake|redesign|rewrite|overhaul|rework|shots|scenes|new (shot|scene)|(?:add|create|insert|make) (?:a |another )?(?:shot|scene)|entire animation|whole video)\b/.test(
      request,
    ) ||
    /\bshot \d+.*\bshot \d+/.test(request)
  )
    return "high";
  if (images || marks > 1 || request.length > 120 || /\b(and|also|then|plus|both)\b|[;\n]|[.!?] \S/.test(request))
    return "medium";

  const properties = [
    /\b(colou?r|recolou?r|red|orange|yellow|green|blue|purple|pink|black|white|grey|gray|lighter|darker|brighter)\b|#[\da-f]{3,8}\b/,
    /\b(size|resize|scale|bigger|larger|smaller|taller|shorter|wider|narrower|shrink|enlarge|width|height)\b|\dpx\b/,
    /\b(speed|slow|slower|faster|quicker)\b/,
    /\b(rename|relabel|say|read|replace text|change (?:the )?(?:label|text|caption|title))\b/,
    /\b(nudge|move|shift|pan|tilt|zoom|pull|push)\b.*\bcamera\b|\b(camera|zoom)\b.*\b(left|right|up|down|in|out|closer|back)\b/,
  ];
  return properties.filter((pattern) => pattern.test(request)).length === 1 ? "low" : "medium";
}

export const chatModels = {
  claude: CLAUDE_MODELS,
  codex: CODEX_MODELS.map((id) => ({ id, name: id })),
  gemini: GEMINI_MODELS,
};
export const chatEfforts = { claude: CLAUDE_EFFORTS, codex: CODEX_EFFORTS, gemini: GEMINI_EFFORTS };
export const effortLabel = (value: string) => (value === "auto" || value === "default" ? "Auto" : value);

type Choices = Record<Agent, string>;
export type ChatOptions = { models: Choices; efforts: Choices };
export type ChatDefaults = ChatOptions & { defaultAgent: Agent };
export type ChatRun = { agent: Agent; model: string; effort: string };

export type AgentOptions = {
  scriptModel: string;
  scriptEffort: string;
  animationModel: string;
  animationEffort: string;
  referenceEffort: string;
};
export type AgentSettings = Record<Agent, AgentOptions>;
export type SavedAgents = {
  defaultAgent?: unknown;
  agents?: Partial<Record<Agent, Partial<AgentOptions>>>;
  claudeModel?: string;
  scriptModel?: string;
  claudeEffort?: string;
  codexModel?: string;
  codexEffort?: string;
};
export const scriptEfforts = chatEfforts;
const defaultModels: Record<Agent, { script: string; animation: string }> = {
  claude: { script: SCRIPT_MODEL, animation: CLAUDE_MODEL },
  codex: { script: CODEX_MODELS[0], animation: CODEX_MODELS[0] },
  gemini: { script: "gemini-helium", animation: "gemini-4-neon" },
};
// "Analyze references" is one short call, so it has no Auto: a level is always chosen.
export const referenceEfforts = {
  claude: CLAUDE_EFFORTS.slice(1),
  codex: CODEX_EFFORTS.slice(1),
  gemini: GEMINI_EFFORTS.slice(1),
};

function allowed(agent: Agent, field: keyof AgentOptions) {
  if (field === "scriptEffort") return scriptEfforts[agent];
  if (field === "animationEffort") return chatEfforts[agent];
  if (field === "referenceEffort") return referenceEfforts[agent];
  return chatModels[agent].map((m) => m.id);
}

// Resolve legacy settings on read. Once saved, changing one role leaves the other alone.
export function agentSettings(s: SavedAgents): AgentSettings {
  function options(agent: Agent, legacy: Partial<AgentOptions>): AgentOptions {
    function pick(field: keyof AgentOptions, fallback: string) {
      // A saved Opus or Sonnet 5.5 moves to 5.6 instead of falling back to another tier.
      const value = (s.agents?.[agent]?.[field] ?? legacy[field])?.replace(
        /^claude-(opus|sonnet)-5-5$/,
        "claude-$1-5-6",
      );
      return value && allowed(agent, field).includes(value) ? value : fallback;
    }
    return {
      scriptModel: pick("scriptModel", defaultModels[agent].script),
      scriptEffort: pick("scriptEffort", "auto"),
      animationModel: pick("animationModel", defaultModels[agent].animation),
      animationEffort: pick("animationEffort", "auto"),
      referenceEffort: pick("referenceEffort", "low"),
    };
  }
  return {
    claude: options("claude", {
      animationModel: s.claudeModel,
      animationEffort: s.claudeEffort,
      scriptModel: s.scriptModel,
    }),
    codex: options("codex", {
      animationModel: s.codexModel,
      animationEffort: s.codexEffort,
      scriptModel: s.codexModel,
      scriptEffort: s.codexEffort,
    }),
    gemini: options("gemini", {}),
  };
}

export function legacySettings({ claude, codex }: Pick<AgentSettings, "claude" | "codex">) {
  return {
    claudeModel: claude.animationModel,
    claudeEffort: claude.animationEffort,
    scriptModel: claude.scriptModel,
    codexModel: codex.animationModel,
    codexEffort: codex.animationEffort,
  };
}

export function agentPatch(body: SavedAgents) {
  const patch: Record<Agent, Partial<AgentOptions>> = { claude: {}, codex: {}, gemini: {} };
  function put(agent: Agent, key: string, value: unknown) {
    if (
      key !== "scriptModel" &&
      key !== "scriptEffort" &&
      key !== "animationModel" &&
      key !== "animationEffort" &&
      key !== "referenceEffort"
    )
      throw new Error("Unknown agent setting.");
    if (typeof value !== "string" || !allowed(agent, key).includes(value))
      throw new Error(`Invalid ${agents[agent]} ${key}.`);
    patch[agent][key] = value;
  }
  if (body.claudeModel !== undefined) put("claude", "animationModel", body.claudeModel);
  if (body.claudeEffort !== undefined) put("claude", "animationEffort", body.claudeEffort);
  if (body.scriptModel !== undefined) put("claude", "scriptModel", body.scriptModel);
  if (body.codexModel !== undefined) put("codex", "animationModel", body.codexModel);
  if (body.codexEffort !== undefined) put("codex", "animationEffort", body.codexEffort);
  if (body.agents !== undefined) {
    if (!body.agents || typeof body.agents !== "object" || Array.isArray(body.agents))
      throw new Error("Invalid agent settings.");
    for (const [agent, fields] of Object.entries(body.agents)) {
      if (!isAgent(agent) || !fields || typeof fields !== "object" || Array.isArray(fields))
        throw new Error("Invalid agent settings.");
      for (const [key, value] of Object.entries(fields)) put(agent, key, value);
    }
  }
  return patch;
}

export function chatDefaults(s: SavedAgents): ChatDefaults {
  const { claude, codex, gemini } = agentSettings(s);
  return {
    defaultAgent: isAgent(s.defaultAgent) ? s.defaultAgent : "claude",
    models: { claude: claude.animationModel, codex: codex.animationModel, gemini: gemini.animationModel },
    efforts: { claude: claude.animationEffort, codex: codex.animationEffort, gemini: gemini.animationEffort },
  };
}

export function chatRun(
  body: { agent?: unknown; models?: unknown; efforts?: unknown; text: string; markCount?: number },
  defaults: ChatOptions,
  images: number,
): ChatRun {
  if (!isAgent(body.agent)) throw new Error("Choose Claude, Codex or Antigravity.");
  const options = { models: { ...defaults.models }, efforts: { ...defaults.efforts } };
  for (const key of ["models", "efforts"] as const) {
    const values = body[key];
    if (values === undefined) continue;
    if (!values || typeof values !== "object" || Array.isArray(values)) throw new Error(`Expected ${key} by agent.`);
    for (const [agent, value] of Object.entries(values)) {
      if (!isAgent(agent)) throw new Error(`Unknown agent in ${key}.`);
      const allowed = key === "models" ? chatModels[agent].map((m) => m.id) : chatEfforts[agent];
      if (!allowed.includes(value))
        throw new Error(
          `Invalid ${agents[agent]} ${key === "models" ? "model" : "effort"}. Choose ${allowed.join(", ")}.`,
        );
      options[key][agent] = value;
    }
  }
  const agent = body.agent;
  return {
    agent,
    model: options.models[agent],
    effort:
      options.efforts[agent] === "auto"
        ? codexEffortFor(body.text, images, body.markCount ?? 0)
        : options.efforts[agent],
  };
}

export type ChatEntry = {
  role: string;
  text: string;
  at?: string;
  version?: number;
  t?: number;
  image?: boolean;
  agent?: Agent;
  model?: string;
  effort?: string;
};

export function assistantLabel(entry: ChatEntry, history = false) {
  const agent = isAgent(entry.agent) ? entry.agent : isAgent(entry.role) ? entry.role : "claude";
  const model = typeof entry.model === "string" ? entry.model : undefined;
  const name = chatModels[agent].find((m) => m.id === model)?.name ?? model;
  const effort = typeof entry.effort === "string" ? effortLabel(entry.effort) : undefined;
  return [agents[agent], history ? model : name, !history && effort].filter(Boolean).join(" · ");
}

export function recentChat(chat: ChatEntry[]) {
  // The route has already appended the current user message.
  return chat
    .slice(-11, -1)
    .map((entry) => {
      const user = isAgent(entry.agent) ? `User → ${agents[entry.agent]}` : "User";
      const speaker = entry.role === "user" ? user : assistantLabel(entry, true);
      return `${speaker}: ${String(entry.text)
        .slice(0, 600)
        .replace(/[\r\n]+/g, " ")}`;
    })
    .join("\n");
}
