// The choices in the job window, one block per kind of job.
import { beds, type Bed, type MusicSource, type SfxSource } from "@/lib/sound/soundSources";
import methodLib from "../../../story/methods.json";
import type { JobOptions } from "./jobInfo";

type Props = { o: JobOptions; set: (change: Partial<JobOptions>) => void; agent: string };

/** a radio card with a title and one or two sentences about it */
function Choice({
  checked,
  onChoose,
  title,
  badge,
  children,
}: {
  checked: boolean;
  onChoose: () => void;
  title: string;
  badge?: string | false;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs ${checked ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"}`}
    >
      <input type="radio" className="mt-0.5" checked={checked} onChange={onChoose} />
      <span>
        <b className="text-sm">{title}</b>
        {badge && (
          <span className="ml-1.5 rounded bg-ready/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ready">
            {badge}
          </span>
        )}
        <br />
        {children}
      </span>
    </label>
  );
}

export function ScriptOptions({ o, set }: Omit<Props, "agent">) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(["lite", "fast", "thorough"] as const).map((d) => (
        <button
          key={d}
          onClick={() => set({ depth: d })}
          className={`rounded-lg border p-2.5 text-left text-xs ${o.depth === d ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"}`}
        >
          <div className="text-sm font-semibold">{d === "lite" ? "Lite" : d === "fast" ? "Fast" : "Thorough"}</div>
          {d === "lite"
            ? "Research, one draft and a gate. Facts checked as needed. Uses the least of your plan. About 3-5 min."
            : d === "fast"
              ? "Hooks, viewer checks and blind tournaments. About 5 min."
              : "Adds openings, variants and fresh eyes. About 15-20 min."}
        </button>
      ))}
      <select
        className="col-span-3 rounded-md border border-border bg-background px-2 py-1.5 text-xs"
        aria-label="Story method"
        value={o.method}
        onChange={(e) => set({ method: e.target.value })}
      >
        <option value="auto">Story: Auto - the 2 best-fitting methods compete</option>
        {methodLib.methods.map((m) => (
          <option key={m.id} value={m.id}>
            Story: {m.name} - {m.question}
          </option>
        ))}
      </select>
    </div>
  );
}

const voiceModes = (agent: string) =>
  [
    [
      "tight",
      "Natural pace",
      `The voice is read at its own pace: no stretching, no long gaps between sentences. The scene's timing follows the voice (each sentence's picture is squeezed or stretched to it). No ${agent} cost, done in seconds. Needs the same number of sentences.`,
    ],
    [
      "fit",
      "Fit the voice to the scene",
      `Each new sentence is placed where the old one was and gently sped up or slowed down (up to 20 %) to fit. The scene stays as it is: no ${agent} cost, done in seconds. Needs the same number of sentences.`,
    ],
    [
      "part",
      "Only some sentences",
      "Only the sentences you tick are read again and fitted into their old places. The rest of the voice and the scene stay as they are.",
    ],
    [
      "rebuild",
      "Rebuild the scene for the new voice",
      `${agent} writes the whole scene again to follow the new voice.`,
    ],
  ] as const;

export function VoiceOptions({
  o,
  set,
  agent,
  sentences,
  seconds,
  hasVoice,
  voiceStale,
}: Props & { sentences: string[]; seconds: number; hasVoice: boolean; voiceStale?: boolean }) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label="What happens to the scene">
      {voiceModes(agent)
        .filter(([mode]) => !voiceStale || mode !== "part")
        .map(([mode, title, text]) => (
          <Choice
            key={mode}
            checked={o.voiceMode === mode}
            onChoose={() => set({ voiceMode: mode })}
            title={title}
            badge={mode === "tight" && "Recommended"}
          >
            {text}
          </Choice>
        ))}
      {o.voiceMode === "part" && !hasVoice && (
        <p className="rounded-lg bg-muted/50 p-2.5 text-xs text-muted-foreground">
          This video has no recorded voice yet, so the whole voice is made and fitted to the scene.
        </p>
      )}
      {o.voiceMode === "part" && (
        <fieldset
          className="max-h-48 space-y-1 overflow-auto rounded-lg border border-border p-2 text-xs"
          aria-label="Sentences to read again"
        >
          <label className="flex cursor-pointer items-center gap-2 border-b border-border px-1 pb-1.5 font-medium">
            <input
              type="checkbox"
              checked={o.only.length === sentences.length}
              ref={(el) => {
                if (el) el.indeterminate = o.only.length > 0 && o.only.length < sentences.length;
              }}
              onChange={(e) => set({ only: e.target.checked ? sentences.map((_, i) => i) : [] })}
            />
            Select all
          </label>
          {sentences.map((t, i) => (
            <label key={i} className="flex cursor-pointer items-start gap-2 rounded px-1 py-0.5 hover:bg-muted/50">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={o.only.includes(i)}
                onChange={(e) => set({ only: e.target.checked ? [...o.only, i] : o.only.filter((x) => x !== i) })}
              />
              <span className="min-w-0 flex-1">
                <span className="text-muted-foreground">{i + 1}.</span> {t}
                {o.only.includes(i) && (
                  <input
                    className="mt-1 block w-full rounded border border-border bg-background px-1.5 py-0.5 text-[11px]"
                    placeholder={`Optional tone, e.g. serious, warm, tense. Leave blank for ${agent} to choose.`}
                    aria-label={`Tone for sentence ${i + 1}`}
                    value={o.tones[i] ?? ""}
                    onClick={(e) => e.preventDefault()}
                    onChange={(e) => set({ tones: { ...o.tones, [i]: e.target.value } })}
                  />
                )}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {o.voiceMode === "rebuild" && (
        <p className="rounded-lg border border-attention/40 bg-attention/10 p-2.5 text-xs text-attention">
          This takes a while (about {Math.max(1, Math.round((300 + 6 * seconds) / 60))} min) and uses a large share of
          your {agent} plan. Your current scene stays as a version: Undo brings it back.
        </p>
      )}
    </div>
  );
}

export function MusicOptions({
  o,
  set,
  agent,
  suggesting,
  busy,
  onSuggest,
}: Props & { suggesting: boolean; busy: boolean; onSuggest: () => void }) {
  return (
    <>
      <label className="block text-xs font-medium">
        Music source
        <select
          className="field mt-1 w-full text-sm"
          value={o.musicSource}
          onChange={(e) => set({ musicSource: e.target.value as MusicSource })}
        >
          <option value="procedural">Offline sound library · free</option>
          <option value="free">Openverse · free recordings</option>
          <option value="elevenlabs">ElevenLabs · uses credit</option>
        </select>
      </label>
      {o.musicSource === "procedural" && (
        <label className="block text-xs font-medium">
          Mood
          <select
            className="field mt-1 w-full text-sm"
            value={o.bed}
            onChange={(e) => set({ bed: e.target.value as Bed })}
          >
            {beds.map((mood) => (
              <option key={mood} value={mood}>
                {mood[0].toUpperCase() + mood.slice(1)}
              </option>
            ))}
          </select>
        </label>
      )}
      {o.musicSource === "free" && (
        <p className="text-xs text-muted-foreground">
          {agent} looks for instrumental music that fits your topic and narration. If nothing fits or Openverse is
          unavailable, you get an offline loop in a matching mood.
        </p>
      )}
      {o.musicSource === "elevenlabs" && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="music-prompt" className="text-xs font-medium">
              Music notes (optional)
            </label>
            <button
              className="text-[11px] font-medium text-primary hover:underline disabled:opacity-50"
              disabled={busy}
              onClick={onSuggest}
            >
              {suggesting ? "Suggesting from the script…" : `Suggest with ${agent} · uses your plan`}
            </button>
          </div>
          <textarea
            id="music-prompt"
            readOnly={suggesting}
            rows={3}
            maxLength={400}
            className="w-full resize-y rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
            placeholder="e.g. a ticking clock on marimba, playful at first, then tense"
            value={o.musicPrompt}
            onChange={(e) => set({ musicPrompt: e.target.value })}
          />
          <p className="text-[11px] text-muted-foreground">
            {agent} uses your plan to choose the theme and time the music to your script. Instrumental only.
          </p>
        </div>
      )}
    </>
  );
}

const effectSources = [
  [
    "free",
    "Openverse free recordings",
    "Uses Openverse recordings and offline sounds. Without an ElevenLabs key, common sounds are made locally first.",
  ],
  [
    "procedural",
    "Offline sound library",
    "Make common effects on this computer for free. Unmatched sounds are skipped.",
  ],
  ["elevenlabs", "ElevenLabs", "Generate from descriptions using credit. Falls back to offline sounds if unavailable."],
] as const;

export function EffectOptions({ o, set, standard }: Omit<Props, "agent"> & { standard: SfxSource }) {
  return (
    <div className="grid gap-2" role="radiogroup" aria-label="Where the sounds come from">
      {effectSources.map(([source, title, text]) => (
        <Choice
          key={source}
          checked={o.sfxSource === source}
          onChoose={() => set({ sfxSource: source })}
          title={title}
          badge={source === standard && "Default"}
        >
          {text}
        </Choice>
      ))}
    </div>
  );
}

export function RenderOptions({ o, set, canUseCinema }: Omit<Props, "agent"> & { canUseCinema: boolean }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Resolution">
        <Choice checked={o.quality === "1080p"} onChoose={() => set({ quality: "1080p" })} title="1080p">
          Full HD (1080x1920 for 9:16). Fast; right for Shorts and drafts.
        </Choice>
        <Choice checked={o.quality === "4k"} onChoose={() => set({ quality: "4k" })} title="4K">
          Ultra HD (2160x3840 for 9:16), drawn at double resolution. About 3-4x longer to render and a ~4x bigger file.
          Saved as output-4k.mp4 next to the 1080p video.
        </Choice>
      </div>
      {canUseCinema && (
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border p-2.5 text-xs">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={o.cinematic}
            onChange={(e) => set({ cinematic: e.target.checked })}
          />
          <span>
            <b className="text-sm">Cinematic</b>
            <br />
            Light and focus follow named subjects. Adds bloom, grain, a soft vignette and motion blur. Saved for this
            project’s exports only.
          </span>
        </label>
      )}
    </>
  );
}
