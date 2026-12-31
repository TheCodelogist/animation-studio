"use client";
// The start: your idea or your script, the format, the length and the look.
import { checkedJson, saveJson, withSave } from "@/lib/browser/saveNotice";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lightbulb, Loader2, Mic, Type } from "lucide-react";
import { Shell } from "@/components/ui/Shell";
import { ProjectCard, type Card } from "@/components/projects/ProjectCard";
import { readDraft, writeDraft } from "@/lib/browser/sessionDraft";
import { mmss, readFiles } from "@/lib/browser/client";
import { StylePickerDialog, type CustomDraft } from "@/components/styles/StylePicker";
import { LookIcon } from "@/components/styles/LookIcon";
import { lookChoices } from "@/lib/styles/lookChoices";
import { VoiceDialog } from "@/components/create/VoiceDialog";
import { LookProfilePanel, useLookProfile } from "@/components/styles/LookProfilePanel";
import { validProfile } from "@/lib/styles/lookProfile";
import { legacyFields, sameLook, type Look } from "@/lib/styles/look";
import { RemixPanel } from "@/components/styles/RemixPanel";
import { useLookDetails, videoLook } from "@/components/styles/RemixPicker";
import { InfoTip } from "@/components/ui/InfoTip";
import { METHOD_DESCRIPTIONS, SCRIPT_CALLS } from "@/lib/script/storyOptions";
import methodLib from "../../../story/methods.json";
import { Stepper } from "@/components/ui/Stepper";
import { MAX_SECONDS, type Door } from "@/lib/projects/createFlow";
import { Frame } from "./Frame";
import { Ideas } from "./Ideas";

const SHORT_LENGTHS = [20, 30, 45, 55];

const LONG_LENGTHS = [30, 45, 60, 120, 180, 300, 600, 900, 1200, 1800, 2700, MAX_SECONDS];

const TOPIC_MAX = 500;

const lengthLabel = (s: number) => (s < 60 ? `${s} seconds` : `About ${s / 60} ${s === 60 ? "minute" : "minutes"}`);

const COMPOSER_INPUT =
  "w-full resize-none border-0 bg-transparent px-1 py-1 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground/60";

const TOOL = (on: boolean) =>
  `inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium ${on ? "border-cue/35 bg-cue/10 text-cue" : "border-border bg-background text-muted-foreground hover:text-foreground"}`;

const SELECT = "h-7 shrink-0 rounded-md border border-border bg-background px-1.5 text-[11px] text-foreground";

const STORY_OPTIONS = [
  { id: "auto", name: "Auto", description: "The writer picks the method the topic has honest material for." },
  ...methodLib.methods.map(({ id, name }) => ({ id, name, description: METHOD_DESCRIPTIONS[id] })),
];

const DEPTH_OPTIONS = [
  {
    id: "lite",
    name: "Lite",
    description:
      "A good default and the fastest, cheapest option. It researches the topic, writes one draft, checks the rules and verifies facts when needed.",
  },
  {
    id: "fast",
    name: "Fast",
    description:
      "For a stronger opening, four simulated viewers check possible hooks and story angles. Judges compare them in blind rounds before the writer drafts the full script.",
  },
  {
    id: "thorough",
    name: "Thorough",
    description:
      "The slowest, most expensive option adds a round to test openings. Judges compare two or three full scripts in a final round, then a fresh reader reviews the winner.",
  },
] as const;

const depthTitle = (option: (typeof DEPTH_OPTIONS)[number]) =>
  `About ${SCRIPT_CALLS[option.id]} AI calls. ${option.description}`;

const DRAFT = "create-draft";

const lengthsFor = (format: string) => (format === "shorts" ? SHORT_LENGTHS : LONG_LENGTHS);

export function Composer({ look: selection }: { look: Look }) {
  const [edited, setEdited] = useState<Look>();
  const look = edited && sameLook(edited, selection) ? edited : selection;
  const { profile, status, ready, reviewed } = useLookProfile(look);
  const router = useRouter();
  const [styleOpen, setStyleOpen] = useState(false);
  const [custom, setCustom] = useState<CustomDraft>({ notes: "", images: [] });
  const { checking, unavailable, name, video, brandColors } = useLookDetails(look);
  const pickLook = useCallback((next: Look, draft?: CustomDraft) => {
    setEdited(next);
    const url = new URL(window.location.href);
    url.searchParams.delete("edited");
    for (const key of ["style", "remix", "version", "manual"]) url.searchParams.delete(key);
    const { style, manual } = legacyFields(next);
    if (style) url.searchParams.set("style", style);
    if (manual) url.searchParams.set("manual", "1");
    if (next.source === "remix") {
      url.searchParams.set("remix", next.baseVideo);
      if (next.sourceVersion !== undefined) url.searchParams.set("version", String(next.sourceVersion));
    }
    window.history.replaceState(null, "", url);
    if (draft) setCustom(draft);
  }, []);
  const needsVersion = look.source === "remix" && look.sourceVersion === undefined;
  useEffect(() => {
    if (needsVersion && video) pickLook(videoLook(video));
  }, [needsVersion, video, pickLook]);
  const [door, setDoor] = useState<Door>("idea");
  const [topic, setTopic] = useState(""),
    [script, setScript] = useState("");
  const [format, setFormat] = useState<"shorts" | "long">("shorts"),
    [seconds, setSeconds] = useState(45),
    [method, setMethod] = useState("auto"),
    [depth, setDepth] = useState<keyof typeof SCRIPT_CALLS>("lite");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (selection.source === "saved" && new URL(window.location.href).searchParams.has("edited")) {
      const key = "style-profile:" + selection.style;
      const draft = readDraft(key);
      if (validProfile(draft)) pickLook({ ...selection, profile: draft });
      writeDraft(key, null);
    }
    const draft = readDraft(DRAFT) as Record<string, unknown> | null;
    if (draft?.door === "script") setDoor("script");
    if (typeof draft?.topic === "string") setTopic(draft.topic.slice(0, TOPIC_MAX));
    if (typeof draft?.script === "string") setScript(draft.script);
    if (draft?.format === "shorts" || draft?.format === "long") {
      setFormat(draft.format);
      setSeconds(
        typeof draft.seconds === "number" && lengthsFor(draft.format).includes(draft.seconds)
          ? draft.seconds
          : draft.format === "long"
            ? 300
            : 45,
      );
    }
    setMethod(STORY_OPTIONS.find((m) => m.id === draft?.method)?.id ?? "auto");
    setDepth(DEPTH_OPTIONS.find((d) => d.id === draft?.depth)?.id ?? "lite");
    if (typeof draft?.notes === "string") setCustom({ notes: draft.notes, images: [] });
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the draft is read once, when the page opens
  }, []);
  useEffect(() => {
    if (restored) writeDraft(DRAFT, { door, topic, script, format, seconds, method, depth, notes: custom.notes });
  }, [restored, door, topic, script, format, seconds, method, depth, custom.notes]);

  const [ideasOpen, setIdeasOpen] = useState(false);
  const [recent, setRecent] = useState<Card[]>([]);
  const [voice, setVoice] = useState({ id: "", name: "", hasKey: true }),
    [voiceOpen, setVoiceOpen] = useState(false);
  useEffect(() => {
    void fetch("/api/projects?page=1&per=4")
      .then((r) => r.json())
      .then((d: { items: Card[] }) => setRecent(d.items));
    void fetch("/api/settings")
      .then((r) => r.json())
      .then((x) => setVoice({ id: x.voiceId, name: x.voiceName, hasKey: x.hasKey }));
  }, []);

  const pickFormat = (f: "shorts" | "long") => {
    setFormat(f);
    setSeconds(f === "shorts" ? 45 : 30);
  };
  const words = script.trim() ? script.trim().split(/\s+/).length : 0;
  const start = async () => {
    setBusy(true);
    setError("");
    const est = Math.max(15, Math.min(MAX_SECONDS, Math.round(words / 2.9)));
    try {
      const refs = await readFiles(custom.images.filter((image) => typeof image !== "string"));
      const body = {
        look: reviewed,
        styleNotes: custom.notes,
        refs,
        format,
        ...(door === "idea" ? { topic, seconds, method, depth } : { script, seconds: est }),
      };
      const r = await withSave(async () =>
        checkedJson(
          await fetch("/api/projects", { method: "POST", body: JSON.stringify(body) }),
          "Could not create the project.",
        ),
      );
      setRestored(false);
      writeDraft(DRAFT, null);
      if (door === "idea") await fetch(`/api/projects/${r.id}/script`, { method: "POST", body: "{}" });
      router.push(`/create?project=${r.id}`);
    } catch (error) {
      setBusy(false);
      setError(error instanceof Error ? error.message : "Could not start the project.");
    }
  };

  const lookLabel = look.source === "builtin" ? "Built-in" : look.source === "saved" ? "Saved" : "Look";
  const styleButton = (
    <button
      type="button"
      className={`${TOOL(look.source !== "auto")} max-w-full`}
      aria-haspopup="dialog"
      aria-expanded={styleOpen}
      title={`Look: ${name} · ${lookChoices[look.source].title}`}
      disabled={busy}
      onClick={() => setStyleOpen(true)}
    >
      <LookIcon look={look} />
      <span className="max-w-56 truncate">
        {lookLabel} · {checking ? "Checking…" : name}
      </span>
    </button>
  );
  const canGo =
    ready && !checking && !unavailable && !needsVersion && (door === "idea" ? topic.trim().length >= 3 : words >= 5);
  const lengths = lengthsFor(format);
  return (
    <Shell title="Create Animation" subtitle="Create something new or continue your work.">
      <div className="mx-auto max-w-5xl space-y-10 px-6 py-8">
        <div>
          <Stepper door={door} phase="create" />
          {unavailable && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-3 rounded-lg border border-border bg-card p-3 text-sm"
            >
              {name} is unavailable. Choose another look.
              <button type="button" className="btn" onClick={() => setStyleOpen(true)}>
                Change look
              </button>
            </div>
          )}
          <Frame>
            <div className="space-y-2 p-6">
              <h1 className="text-xl font-semibold">What is the animation about?</h1>
              <p className="text-xs text-muted-foreground">
                One box for an idea or your own script. Choose a look now or leave it on Auto. You can change it during
                review.
              </p>
              <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
                <div className="flex gap-1" role="tablist">
                  {(
                    [
                      ["idea", "From an idea", Lightbulb],
                      ["script", "Paste a script", Type],
                    ] as const
                  ).map(([k, label, Icon]) => (
                    <button
                      key={k}
                      role="tab"
                      aria-selected={door === k}
                      onClick={() => setDoor(k)}
                      className={`inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 px-3 py-1.5 text-xs font-medium ${door === k ? "border-border bg-background text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="-mt-2 space-y-2.5 rounded-lg rounded-tl-none border border-border bg-background p-3 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10">
                {door === "idea" ? (
                  <>
                    <textarea
                      className={`${COMPOSER_INPUT} text-base`}
                      rows={4}
                      maxLength={TOPIC_MAX}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      aria-label="Your idea"
                      placeholder={"e.g. “Why does an electric kettle switch itself off when the water boils?”"}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          if (canGo && !busy) void start();
                        }
                      }}
                    />
                    <p
                      className={`text-right font-mono text-[10.5px] ${topic.length >= TOPIC_MAX ? "text-attention" : "text-muted-foreground"}`}
                    >
                      {topic.length} / {TOPIC_MAX}
                    </p>
                  </>
                ) : (
                  <>
                    <textarea
                      className={`${COMPOSER_INPUT} resize-y font-mono`}
                      rows={10}
                      value={script}
                      onChange={(e) => setScript(e.target.value)}
                      aria-label="Your script"
                      placeholder="Paste your script — one sentence per line works best. Nothing is trimmed."
                    />
                    <p className="text-right font-mono text-[10.5px] text-muted-foreground">
                      {words} words · about {mmss(words / 2.9)} narration
                    </p>
                  </>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    className={TOOL(true)}
                    onClick={() => setVoiceOpen(true)}
                    title={
                      voice.hasKey
                        ? `The narrator's voice (ElevenLabs). Click to change it.`
                        : "No ElevenLabs key: the video gets captions and sound effects, without a voice. Add your key in Settings for a narrator."
                    }
                  >
                    <Mic className="h-3.5 w-3.5" />
                    {voice.hasKey ? voice.name || "Narrator" : "No voice"} ›
                  </button>
                  {door === "idea" && (
                    <button
                      className={TOOL(false)}
                      onClick={() => setIdeasOpen(true)}
                      title="Browse topic ideas — nothing is written into the box until you pick one"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      Inspiration ›
                    </button>
                  )}
                  <select
                    className={SELECT}
                    aria-label="Video format"
                    value={format}
                    onChange={(e) => pickFormat(e.target.value as "shorts" | "long")}
                  >
                    <option value="shorts">▯ 9:16 · Shorts</option>
                    <option value="long">▭ 16:9 · Long video</option>
                  </select>
                  {door === "idea" && (
                    <select
                      className={SELECT}
                      aria-label="Video length"
                      value={seconds}
                      onChange={(e) => setSeconds(+e.target.value)}
                    >
                      {lengths.map((s) => (
                        <option key={s} value={s}>
                          {lengthLabel(s)}
                        </option>
                      ))}
                    </select>
                  )}
                  {door === "script" && styleButton}
                  <div className="flex-1" />
                  <button className="btn btn-primary" disabled={!canGo || busy} onClick={start}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {door === "idea" ? "Write the script" : "Review the script"}
                  </button>
                </div>
                {door === "idea" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex max-w-full items-center">
                      <select
                        className={SELECT + " min-w-0 !shrink"}
                        aria-label="Story method"
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                        title={STORY_OPTIONS.find((m) => m.id === method)?.description}
                      >
                        {STORY_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id} title={m.description}>
                            Story: {m.name}
                            {m.id === "auto" && " (best fit)"}
                          </option>
                        ))}
                      </select>
                      <InfoTip label="About story methods">
                        <p>Story sets the structure your script follows.</p>
                        {STORY_OPTIONS.map((m) => (
                          <p key={m.id}>
                            <strong>{m.name}</strong> — {m.description}
                          </p>
                        ))}
                      </InfoTip>
                    </div>
                    <div className="inline-flex items-center">
                      <select
                        className={SELECT}
                        aria-label="Script process"
                        value={depth}
                        onChange={(e) => setDepth(e.target.value as keyof typeof SCRIPT_CALLS)}
                        title={depthTitle(DEPTH_OPTIONS.find((d) => d.id === depth)!)}
                      >
                        {DEPTH_OPTIONS.map((d) => (
                          <option key={d.id} value={d.id} title={depthTitle(d)}>
                            Script: {d.name}
                          </option>
                        ))}
                      </select>
                      <InfoTip label="About script depth">
                        {DEPTH_OPTIONS.map((d) => (
                          <p key={d.id}>
                            <strong>{d.name}</strong> — {depthTitle(d)}
                          </p>
                        ))}
                      </InfoTip>
                    </div>
                    {styleButton}
                  </div>
                )}
              </div>
              {look.source === "remix" && video && (
                <RemixPanel
                  look={look}
                  video={video}
                  profile={profile}
                  status={status}
                  brand={brandColors ?? []}
                  onChange={setEdited}
                  onRefresh={pickLook}
                  onChangeVideo={() => setStyleOpen(true)}
                />
              )}
              {!unavailable &&
                !checking &&
                look.source === "saved" &&
                (status ||
                  (profile && (
                    <LookProfilePanel profile={profile} onChange={(profile) => setEdited({ ...look, profile })} />
                  )))}
              {look.source === "manual" && <p className="text-xs">{lookChoices.manual.description}</p>}
              {(custom.notes || !!custom.images.length) && (
                <p className="line-clamp-3 text-xs text-muted-foreground">
                  {look.source !== "custom" && "Your custom directions are kept with this look. "}
                  {custom.notes} · {custom.images.length} reference images
                </p>
              )}
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Next you review it — no animation is generated until you approve
              </p>
              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>
          </Frame>
        </div>
        {styleOpen && (
          <StylePickerDialog value={look} {...custom} onChange={pickLook} onClose={() => setStyleOpen(false)} />
        )}
        {voiceOpen && (
          <VoiceDialog
            current={voice.id}
            onClose={() => setVoiceOpen(false)}
            onPick={async (v) => {
              setVoiceOpen(false);
              const pick = { voiceId: v.id, voiceName: v.name };
              const result = await saveJson("/api/settings", { method: "PUT", body: JSON.stringify(pick) });
              if (!result.error) setVoice({ ...voice, ...v });
            }}
          />
        )}
        {ideasOpen && (
          <Ideas
            onClose={() => setIdeasOpen(false)}
            onPick={(t) => {
              setTopic(t);
              setIdeasOpen(false);
            }}
          />
        )}
        {!!recent.length && (
          <div className="space-y-3">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg font-semibold">Continue creating</h2>
                <p className="text-sm text-muted-foreground">Pick up your most recent animations.</p>
              </div>
              <a href="/animations" className="text-sm font-medium text-primary">
                View all animations →
              </a>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recent.map((c) => (
                <ProjectCard key={c.id} c={c} />
              ))}
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
