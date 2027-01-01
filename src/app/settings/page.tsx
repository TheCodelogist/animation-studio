"use client";
import { saveJson } from "@/lib/browser/saveNotice";
// Settings: a section list on the left, a wide content column.
import { AgentConnection } from "@/components/settings/AgentConnection";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { Shell } from "@/components/ui/Shell";
import { PanelTabs } from "@/components/ui/PanelTabs";
import { BrandKit } from "@/components/settings/BrandKit";
import {
  agentIds,
  agentLabels,
  chatModels,
  chatEfforts,
  scriptEfforts,
  referenceEfforts,
  effortLabel,
  type Agent,
  type AgentSettings,
} from "@/lib/agents/chat";
import type { SoundPreference } from "@/lib/sound/soundSources";
import { ask } from "@/components/ui/Dialog";

type S = {
  reviewRounds: 1 | 2;
  soundSource: SoundPreference;
  defaultAgent: Agent;
  agents: AgentSettings;
  hasKey: boolean;
  last4: string;
  elevenModel: string;
  voiceId: string;
  voiceName: string;
};
type Model = { id: string; name: string; description: string };
const TABS = { keys: "API keys", brand: "Brand kit" };
type Tab = keyof typeof TABS;

export default function Page() {
  const [tab, setTab] = useState<Tab>("keys");
  return (
    <Shell title="Settings" subtitle="Keys, sound defaults and your brand, stored only on this computer.">
      <div className="flex flex-col gap-4 p-3 sm:p-6 lg:flex-row lg:gap-8">
        <aside className="shrink-0 lg:w-48">
          <p className="hidden pb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground lg:block">
            Settings
          </p>
          <div className="flex gap-1 lg:flex-col">
            {(Object.keys(TABS) as Tab[]).map((t) => (
              <button
                key={t}
                aria-current={t === tab}
                onClick={() => setTab(t)}
                className={`rounded-md px-2.5 py-1.5 text-left text-[13px] font-medium ${t === tab ? "bg-card shadow-sm" : "text-muted-foreground hover:bg-accent"}`}
              >
                {TABS[t]}
              </button>
            ))}
          </div>
        </aside>
        <div className="min-w-0 max-w-4xl flex-1">
          {tab === "brand" ? (
            <>
              <h2 className="text-base font-semibold">Brand kit</h2>
              <p className="mb-3 text-sm text-muted-foreground">
                Your name, logo and colours, used in every new video.
              </p>
              <BrandKit />
            </>
          ) : (
            <ApiKeys />
          )}
        </div>
      </div>
    </Shell>
  );
}

function ApiKeys() {
  const [agentTab, setAgentTab] = useState<Agent>();
  const [s, setS] = useState<S | null>(null);
  const [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [models, setModels] = useState<Model[] | null>(null);
  const load = useCallback(
    () =>
      fetch("/api/settings")
        .then((r) => r.json())
        .then((x: S) => {
          setS(x);
          return x;
        }),
    [],
  );
  const loadModels = useCallback(async () => {
    setModels(null);
    setError("");
    const r = await fetch("/api/settings/eleven?what=models").then((r) => r.json());
    if (r.error) setError(r.error);
    else setModels(r);
  }, []);
  useEffect(() => {
    void load().then((x) => {
      if (x.hasKey) void loadModels();
    });
  }, [load, loadModels]);
  const put = async (body: object) => {
    const result = await saveJson("/api/settings", { method: "PUT", body: JSON.stringify(body) });
    if (!result.error) return load();
  };
  const save = async () => {
    setBusy(true);
    try {
      const x = await put({ elevenKey: draft.trim() });
      if (x?.hasKey) {
        setDraft("");
        void loadModels();
      }
    } finally {
      setBusy(false);
    }
  };
  if (!s) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  const tab = agentTab ?? s.defaultAgent;
  const model = models?.find((m) => m.id === s.elevenModel);
  return (
    <div className="space-y-3">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">API keys</h2>
        <p className="text-sm text-muted-foreground">
          Your keys stay in <code>settings.local.json</code> on this computer and are never shown again — only the last
          four characters.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="space-y-1.5 rounded-lg border border-border bg-card p-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-ready" />
          <h2 className="text-sm font-medium">AI agents</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          The default agent writes scripts and builds animations. You can switch agents for each message in the editor
          chat.
        </p>
        <label htmlFor="default-agent" className="block pt-1 text-xs font-medium">
          Default agent
        </label>
        <select
          id="default-agent"
          aria-describedby="default-agent-hint"
          className="field h-8 py-0 text-sm"
          value={s.defaultAgent}
          onChange={(e) => put({ defaultAgent: e.target.value })}
        >
          {agentIds.map((a) => (
            <option key={a} value={a}>
              {agentLabels[a]}
            </option>
          ))}
        </select>
        <p id="default-agent-hint" className="text-xs text-muted-foreground">
          Sign in to each CLI you use on this computer.
        </p>

        <div className="pt-2">
          <PanelTabs<Agent>
            variant="folder"
            defaultTab={s.defaultAgent}
            panel="agent-options"
            label="Agent settings"
            tabs={agentIds}
            labels={agentLabels}
            value={tab}
            onChange={setAgentTab}
          />
          <div
            id="agent-options"
            role="tabpanel"
            aria-labelledby={`agent-options-${tab}`}
            className="space-y-1.5 rounded-lg border border-muted-foreground/75 bg-background p-3 dark:bg-muted"
          >
            <AgentConnection key={tab} agent={tab} />
            {(["script", "animation"] as const).map((role) => {
              const script = role === "script",
                label = script ? "Script" : "Animation";
              const model = script ? "scriptModel" : "animationModel",
                effort = script ? "scriptEffort" : "animationEffort";
              return (
                <div key={role} className="space-y-1.5">
                  <label htmlFor={role + "-model"} className="block pt-1 text-xs font-medium">
                    {label} model
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {script
                      ? "Research, hooks, viewer checks, tournaments and the script. A script makes many calls, so a smaller model saves much of your plan."
                      : `The three.js scene, its visual reviews and chat edits with ${agentLabels[tab]}.`}
                  </p>
                  <select
                    id={role + "-model"}
                    className="field h-8 py-0 text-sm"
                    value={s.agents[tab][model]}
                    onChange={(e) => put({ agents: { [tab]: { [model]: e.target.value } } })}
                  >
                    {chatModels[tab].map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {"note" in m && m.note ? ` — ${m.note}` : ""}
                      </option>
                    ))}
                  </select>
                  <label htmlFor={role + "-effort"} className="block pt-2 text-xs font-medium">
                    {label} reasoning effort
                  </label>
                  <select
                    id={role + "-effort"}
                    className="field h-8 py-0 text-sm"
                    value={s.agents[tab][effort]}
                    onChange={(e) => put({ agents: { [tab]: { [effort]: e.target.value } } })}
                  >
                    {(script ? scriptEfforts : chatEfforts)[tab].map((e) => (
                      <option key={e} value={e}>
                        {effortLabel(e)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
            <p className="text-xs text-muted-foreground">With Auto, the app picks the effort per request and step.</p>
            <label htmlFor="reference-effort" className="block pt-2 text-xs font-medium">
              Reference analysis effort
            </label>
            <select
              id="reference-effort"
              aria-describedby="reference-effort-hint"
              className="field h-8 py-0 text-sm"
              value={s.agents[tab].referenceEffort}
              onChange={(e) => put({ agents: { [tab]: { referenceEffort: e.target.value } } })}
            >
              {referenceEfforts[tab].map((e) => (
                <option key={e} value={e}>
                  {e}
                  {e === "low" ? " (recommended)" : ""}
                </option>
              ))}
            </select>
            <p id="reference-effort-hint" className="text-xs text-muted-foreground">
              Analyze references uses{" "}
              <strong className="font-medium text-foreground">
                {chatModels[tab].find((m) => m.id === s.agents[tab].animationModel)?.name}
              </strong>
              , the animation model selected above. Higher levels are slower and use more of your plan.
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          You can override the model and effort for each message in the editor chat.
        </p>
        <label htmlFor="review-rounds" className="block pt-1 text-xs font-medium">
          Automatic scene review rounds
        </label>
        <select
          id="review-rounds"
          className="field h-8 py-0 text-sm"
          value={s.reviewRounds}
          onChange={(e) => put({ reviewRounds: +e.target.value })}
        >
          <option value={1}>1 (fewer tokens)</option>
          <option value={2}>2 (more polish)</option>
        </select>
      </div>

      <div className="space-y-1.5 rounded-lg border border-border bg-card p-3">
        <label htmlFor="sound-source" className="block text-sm font-medium">
          Default source for effects and music
        </label>
        <select
          id="sound-source"
          className="field h-8 py-0 text-sm"
          value={s.soundSource}
          onChange={(e) => put({ soundSource: e.target.value })}
        >
          <option value="procedural">Offline sound library (free, on this computer)</option>
          <option value="free">Openverse free recordings</option>
          <option value="elevenlabs" disabled={!s.hasKey}>
            ElevenLabs (uses credit{s.hasKey ? "" : ", needs a key"})
          </option>
        </select>
        <p className="text-xs text-muted-foreground">
          {s.soundSource === "free"
            ? "Effects and music use free Openverse recordings with an offline fallback. Music matching uses your agent plan."
            : s.soundSource === "elevenlabs"
              ? s.hasKey
                ? "ElevenLabs uses credit to generate effects and music."
                : "No ElevenLabs key is saved, so effects and music use the offline library."
              : "This computer makes effects and music for free."}{" "}
          You can change the source for each video in the editor.
        </p>
      </div>

      <div className="space-y-1.5 rounded-lg border border-border bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="eleven-key" className="text-sm font-medium">
            ElevenLabs
          </label>
          {s.hasKey && <span className="font-mono text-xs text-muted-foreground">saved ····{s.last4}</span>}
        </div>
        <p className="text-xs text-muted-foreground">
          For narration,{" "}
          <a
            className="text-primary underline"
            target="_blank"
            rel="noopener noreferrer"
            href="https://elevenlabs.io/app/developers/api-keys"
          >
            create an ElevenLabs key
          </a>{" "}
          with Text to Speech, Voices: Read and Models: Read. Without a key you still get captions and effects. To
          publish or earn money with the voice you need a paid plan.
        </p>
        <div className="flex gap-2">
          <input
            id="eleven-key"
            type="password"
            autoComplete="off"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={s.hasKey ? "Paste a new key to replace it" : "Paste your key"}
            className="h-8 flex-1 rounded-md border border-border bg-background px-2 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <button className="btn btn-primary" disabled={busy || !draft.trim()} onClick={save}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
          </button>
          {s.hasKey && (
            <button
              className="btn w-8 justify-center px-0"
              aria-label="Remove ElevenLabs key"
              onClick={async () => {
                if (
                  await ask({
                    title: "Remove the ElevenLabs key?",
                    body: "It is deleted from this computer. ElevenLabs voice, music and effects require a key. New videos then have captions and offline sounds, without a voice.",
                    ok: "Remove",
                    danger: true,
                  })
                )
                  void put({ elevenKey: "" }).then((x) => {
                    if (x) setModels(null);
                  });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {s.hasKey && (
          <div className="space-y-1 pt-2">
            <label htmlFor="eleven-model" className="text-xs font-medium">
              Voice model
            </label>
            {models ? (
              <>
                <select
                  id="eleven-model"
                  className="field h-8 py-0 text-sm"
                  value={s.elevenModel}
                  onChange={(e) => put({ elevenModel: e.target.value })}
                >
                  {!model && <option value={s.elevenModel}>{s.elevenModel}</option>}
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id})
                    </option>
                  ))}
                </select>
                {model?.description && <p className="text-xs text-muted-foreground">{model.description}</p>}
              </>
            ) : (
              !error && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Loading the models your key can use…
                </p>
              )
            )}
            <p className="text-xs text-muted-foreground">
              The narrator's voice is picked on Create Animation (the voice chip). Current: {s.voiceName}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
