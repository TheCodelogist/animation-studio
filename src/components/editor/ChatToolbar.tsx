import { useEffect, useState } from "react";
import {
  agents,
  agentIds,
  chatModels,
  chatEfforts,
  effortLabel,
  type ChatDefaults,
  type Agent,
  type ChatOptions,
} from "@/lib/agents/chat";

type Overrides = { [K in keyof ChatOptions]?: Partial<ChatOptions[K]> };

// Remember only explicit choices. Untouched fields continue to follow Settings.
export function useChatSelection(defaults: ChatDefaults) {
  const [agentOverride, selectAgent] = useState<Agent>();
  const agent = agentOverride ?? defaults.defaultAgent;
  const [overrides, setOverrides] = useState<Overrides>({});
  useEffect(() => {
    const models: Partial<ChatOptions["models"]> = {},
      efforts: Partial<ChatOptions["efforts"]> = {};
    for (const a of agentIds) {
      const model = localStorage.getItem(`chat.models.${a}`),
        stored = localStorage.getItem(`chat.efforts.${a}`);
      if (model && chatModels[a].some((m) => m.id === model)) models[a] = model;
      const effort = stored === "default" || stored === "" ? "auto" : stored;
      if (effort && chatEfforts[a].includes(effort)) efforts[a] = effort;
    }
    setOverrides({ models, efforts });
  }, []);

  const select = (key: keyof ChatOptions, a: Agent, value: string) => {
    setOverrides((old) => ({ ...old, [key]: { ...old[key], [a]: value } }));
    localStorage.setItem(`chat.${key}.${a}`, value);
  };
  const selection = {
    agent,
    models: { ...defaults.models, ...overrides.models },
    efforts: { ...defaults.efforts, ...overrides.efforts },
  };
  return { selection, selectAgent, select, defaultAgent: defaults.defaultAgent };
}

export function ChatToolbar({
  selection,
  selectAgent,
  select,
  defaultAgent,
  disabled,
}: ReturnType<typeof useChatSelection> & { disabled: boolean }) {
  const { agent, models, efforts } = selection;
  const field =
    "h-7 min-w-0 rounded-md border border-input bg-background px-1 focus-visible:ring-1 focus-visible:ring-ring";
  return (
    <fieldset disabled={disabled} className="mt-1.5 min-w-0 space-y-1.5 text-xs disabled:opacity-50">
      <legend className="sr-only">Chat agent, model and reasoning effort</legend>
      <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted p-1">
        {agentIds.map((a) => (
          <label key={a} className="flex-auto cursor-pointer" title={agents[a]}>
            <input
              type="radio"
              className="peer sr-only"
              name="chat-agent"
              value={a}
              checked={a === agent}
              onChange={() => selectAgent(a)}
            />
            <span className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent px-2 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground peer-checked:border-primary/40 peer-checked:bg-background peer-checked:font-semibold peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
              <span
                aria-hidden
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${a === agent ? "bg-primary" : "bg-muted-foreground/40"}`}
              />
              {agents[a]}
              {a === defaultAgent && (
                <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-medium leading-4 text-foreground">
                  Default
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <select
          className={field + " flex-1"}
          aria-label={`${agents[agent]} model`}
          value={models[agent]}
          onChange={(e) => select("models", agent, e.target.value)}
        >
          {chatModels[agent].map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          className={field + " w-24"}
          aria-label={`${agents[agent]} reasoning effort`}
          value={efforts[agent]}
          onChange={(e) => select("efforts", agent, e.target.value)}
        >
          {chatEfforts[agent].map((level) => (
            <option key={level} value={level}>
              {effortLabel(level)}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}
