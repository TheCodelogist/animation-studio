"use client";
import { musicCredit } from "@/lib/sound/musicCredit";
// The left panel: script, voice, scenes, music and sound effects, and the video's files.
import { saveJson } from "@/lib/browser/saveNotice";
import { densitySummary, VOICE_PACE_WARNING } from "@/lib/sound/musicDensity";
import { agents } from "@/lib/agents/chat";
import { readDraft, writeDraft } from "@/lib/browser/sessionDraft";
import { PanelTabs } from "@/components/ui/PanelTabs";
import { useEffect, useState } from "react";
import { FilesPanel } from "@/components/editor/FilesPanel";
import { type JobKind } from "@/components/editor/jobInfo";
import { ask, tell } from "@/components/ui/Dialog";
import type { EditorState } from "@/components/editor/editorState";

function usePanelChoice<T extends string>(key: string, initial: T, alternate: T) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    setValue(readDraft(key) === alternate ? alternate : initial);
  }, [key, initial, alternate]);
  return [
    value,
    (next: T) => {
      setValue(next);
      writeDraft(key, next);
    },
  ] as const;
}

export function EditorSteps({
  onEditing,
  s,
  id,
  styleName,
  open,
  reload,
  running,
  edit,
}: {
  onEditing: (editing: boolean) => void;
  edit: (o: object) => void;
  s: EditorState;
  id: string;
  styleName: string;
  open: (k: JobKind) => void;
  reload: () => Promise<unknown>;
  running: boolean;
}) {
  const [nar, setNar] = useState(s.narration);
  const [showScript, setShowScript] = useState(false);
  const [tab, setTab] = usePanelChoice(`editor-tab:${id}`, "steps", "files");
  const panel = {
    id: "project",
    role: "tabpanel",
    "aria-labelledby": `project-${tab}`,
    tabIndex: 0,
    className: "flex-1 overflow-auto",
  };
  const [saving, setSaving] = useState(false),
    [saveError, setSaveError] = useState("");
  const [original, setOriginal] = useState<string>();
  const pending = original !== undefined;
  useEffect(() => {
    if (!pending) setNar(s.narration);
  }, [s.narration, pending]);
  const saveText = async () => {
    if (!pending || saving) return;
    setSaving(true);
    try {
      const response = await saveJson(`/api/projects/${id}/narration`, {
        method: "PUT",
        body: JSON.stringify({ text: nar, previous: original }),
      });
      if (response.error) throw new Error(response.error);
      await reload();
      setOriginal(undefined);
      onEditing(false);
      setSaveError("");
    } catch (error) {
      setSaveError("Not saved. " + (error as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const blocked = running || pending;
  const onlyChanges = async () => {
    if (
      !(await ask({
        title: "Record only the changed sentences?",
        body: "The rest of the voice and every scene stay as they are, and the scenes follow the new voice. This may use voice credits.",
        ok: "Record",
      }))
    )
      return;
    const r = await saveJson(`/api/projects/${id}/lines`, {
      method: "POST",
      body: JSON.stringify({ lines: [], confirmed: true }),
    });
    if (r.error) await tell("Could not start", r.error);
    else await reload();
  };
  const step = (
    n: number,
    title: string,
    done: boolean,
    action: JobKind,
    label: string,
    can: boolean,
    hint: string,
    warn = false,
  ) => (
    <div className="space-y-1.5 border-b border-border px-3 py-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${warn ? "bg-attention text-black" : done ? "bg-ready text-black" : "bg-muted"}`}
        >
          {warn ? "!" : done ? "✓" : n}
        </span>
        {title}
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {warn && (
        <p className="rounded-md bg-attention/10 px-2 py-1.5 text-xs text-attention">
          {action === "voice"
            ? "The text changed. Record the changed sentences or make the whole voice again before rendering."
            : "The script changed. Rebuild the scenes and check sound timing."}
        </p>
      )}
      {!can && (
        <p className="text-xs text-muted-foreground">
          {action === "voice" ? "Write some narration first." : "Make the voice first."}
        </p>
      )}
      {action === "voice" && warn && s.has.voice && s.has.scene && (
        <button
          className="btn btn-primary"
          disabled={blocked}
          title="The rest of the voice and the scenes stay"
          onClick={onlyChanges}
        >
          Record only the changes
        </button>
      )}
      <button className={`btn ${warn ? "btn-primary" : ""}`} disabled={!can || blocked} onClick={() => open(action)}>
        {done ? label + " again" : label}
      </button>
    </div>
  );
  return (
    <div className="panel">
      <PanelTabs
        panel="project"
        label="Project"
        tabs={["steps", "files"]}
        labels={{ steps: "Steps", files: "Files" }}
        value={tab}
        onChange={setTab}
      />
      {tab === "files" ? (
        <div {...panel}>
          <FilesPanel id={id} refreshKey={s.job?.status} />
        </div>
      ) : (
        <div {...panel}>
          {running && (
            <p role="status" className="p-3 text-xs">
              Wait for the current job to finish. Progress appears below.
            </p>
          )}
          {s.project.stale?.video && (s.has.video || s.has.video4k) && (
            <p className="p-3 text-xs text-attention">
              The saved video may be out of date. Render again before sharing.
            </p>
          )}
          {step(
            1,
            "Script",
            s.has.script,
            "script",
            "Write script",
            true,
            `${agents[s.chatDefaults.defaultAgent]} researches, writes and checks the script. Fact checks and revisions can add calls.`,
          )}
          {(s.has.script || nar) && (
            <div className="space-y-1 px-3 py-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                Text to voice{" "}
                {s.script && (
                  <button className="underline" onClick={() => setShowScript(!showScript)}>
                    {showScript ? "show text" : "SCRIPT.md"}
                  </button>
                )}
              </div>
              {showScript ? (
                <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-md bg-background p-2 text-[11px]">
                  {s.script}
                </pre>
              ) : (
                <textarea
                  aria-label="Text to voice"
                  className="field min-h-28 text-xs"
                  value={nar}
                  disabled={running}
                  readOnly={saving}
                  onChange={(e) => {
                    const changed = e.target.value !== s.narration;
                    setNar(e.target.value);
                    setSaveError("");
                    onEditing(changed);
                    setOriginal(changed ? (original ?? s.narration) : undefined);
                  }}
                  onBlur={saveText}
                />
              )}
              {pending && (
                <p role="status" className="text-xs text-attention">
                  {saving
                    ? "Saving…"
                    : saveError || "Leave the field to save. Voice, scenes and sound timing will need review."}
                </p>
              )}
            </div>
          )}
          {step(
            2,
            "Voice",
            s.has.voice || s.has.timing,
            "voice",
            s.hasKey ? "Make voice" : "Make timing",
            !!nar.trim(),
            "The narrator (your ElevenLabs voice) and the word timing. Without a key: estimated timing, no voice.",
            !!s.has.voiceStale,
          )}
          {step(
            3,
            "Scenes",
            s.has.scene,
            "scene",
            "Build scenes",
            !!(s.has.timing && !s.has.voiceStale),
            s.project.manual
              ? "Start with an empty scene and tell the agent what to add, shot by shot."
              : `${agents[s.chatDefaults.defaultAgent]} writes the scenes in the “${styleName}” style and tests them in a browser.`,
            !!s.project.stale?.scene,
          )}
          <MusicStep s={s} id={id} open={open} reload={reload} running={blocked} />
          <SfxStep s={s} id={id} open={open} reload={reload} running={blocked} edit={edit} />
          {!!s.refs.length && (
            <div className="flex flex-wrap gap-1 px-3 py-2">
              {s.refs.map((r) => (
                <img key={r} src={`/files/p/${id}/refs/${r}`} className="h-12 w-12 rounded object-cover" alt="" />
              ))}
            </div>
          )}
          {s.job && (
            <div className="px-3 py-2">
              <div
                role="status"
                className={`text-xs font-medium ${s.job.status === "error" && !s.job.stopped ? "text-destructive" : "text-muted-foreground"}`}
              >
                Last job: {s.job.kind} ·{" "}
                {s.job.status === "running"
                  ? s.job.step
                  : s.job.status === "done"
                    ? "done"
                    : s.job.stopped
                      ? "stopped"
                      : "error"}
              </div>
              {s.job.error && !s.job.stopped && (
                <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-[11px] text-destructive">
                  {s.job.error}
                </pre>
              )}
              <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-background p-2 text-[10px] text-muted-foreground">
                {s.job.log.slice(-25).join("\n")}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// step 4: background music. Generate a loop or an ElevenLabs track or upload a file; volume and ducking under the voice.
function MusicStep({
  s,
  id,
  open,
  reload,
  running,
}: {
  s: EditorState;
  id: string;
  open: (k: JobKind) => void;
  reload: () => Promise<unknown>;
  running: boolean;
}) {
  const credit = s.music.openverse;
  const checkAudio = s.music.fit?.warnings.some((warning) => warning !== VOICE_PACE_WARNING);
  const opt = async (o: object) => {
    await saveJson(`/api/projects/${id}/music-options`, { method: "POST", body: JSON.stringify(o) }, true);
    void reload();
  };
  const upload = async (f: File | undefined) => {
    if (!f || running) return;
    if (f.size > 60e6) return tell("File too large", "Choose a file under 60 MB.");
    if (
      s.has.music &&
      !(await ask({
        title: "Replace the music?",
        body: "The uploaded file will replace your current track.",
        ok: "Replace",
        danger: true,
      }))
    )
      return;
    try {
      const data = await new Promise<string>((r, reject) => {
        const fr = new FileReader();
        fr.onerror = reject;
        fr.onload = () => r(String(fr.result));
        fr.readAsDataURL(f);
      });
      const r = await saveJson(`/api/projects/${id}/music-upload`, {
        method: "POST",
        body: JSON.stringify({ data, name: f.name, confirmed: s.has.music }),
      });
      if (!r.error) void reload();
    } catch {
      await tell("Upload failed", "Check the file and try again.");
    }
  };
  return (
    <div className="space-y-1.5 border-b border-border px-3 py-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${s.has.music ? "bg-ready text-black" : "bg-muted"}`}
        >
          {s.has.music ? "✓" : 4}
        </span>
        Background music <span className="text-xs font-normal text-muted-foreground">(optional)</span>
      </div>
      {s.has.music ? (
        <>
          <p className="truncate text-xs text-muted-foreground" title={s.music.prompt || s.music.name}>
            ♪ {s.music.name}
          </p>
          {credit && (
            <p className="break-words text-xs text-muted-foreground">
              <a className="underline" href={credit.sourcePage} target="_blank" rel="noreferrer">
                {credit.title}
              </a>{" "}
              by {credit.creator} ·{" "}
              <a className="underline" href={credit.licenseUrl} target="_blank" rel="noreferrer">
                {credit.license === "by" ? "CC BY" : credit.license.toUpperCase()} {credit.licenseVersion}
              </a>
              {credit.license === "by" && (
                <>
                  . Its licence asks you to credit it where you publish the video. Copy this line into the description:
                  <span className="mt-1 block select-all rounded bg-muted p-1.5 text-foreground">
                    {musicCredit(credit)}
                  </span>
                </>
              )}
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">
            Volume: click the Music lane on the timeline (100 % = standard level).
          </p>
          {s.music.fit ? (
            <p
              className={`text-xs ${checkAudio ? "text-attention" : "text-muted-foreground"}`}
              title={s.music.fit.warnings.join("\n")}
            >
              {s.music.fit.ok}/{s.music.fit.total} accents on beat · Voice/music {densitySummary(s.music.fit.ratio)}
              {checkAudio && " · Check audio"}
            </p>
          ) : (
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                disabled={running}
                checked={s.music.duck}
                onChange={(e) => opt({ duck: e.target.checked })}
              />
              Lower the music while the narrator speaks
            </label>
          )}
          <div className="flex flex-wrap gap-1.5">
            <button className="btn" disabled={running} onClick={() => open("music")}>
              Make new
            </button>
            <label className={`btn ${running ? "opacity-40" : "cursor-pointer"}`}>
              Upload
              <input
                type="file"
                disabled={running}
                className="sr-only"
                accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a"
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              className="btn"
              disabled={running}
              onClick={async () => {
                if (
                  await ask({
                    title: "Remove the background music?",
                    body: "The music file is deleted. You can make or upload new music any time.",
                    ok: "Remove",
                    danger: true,
                  })
                )
                  void opt({ remove: true, confirmed: true });
              }}
            >
              Remove
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Choose an offline loop, find music on Openverse, fit an ElevenLabs score or upload your own track.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button className="btn" disabled={running} onClick={() => open("music")}>
              Make music
            </button>
            <label className={`btn ${running ? "opacity-40" : "cursor-pointer"}`}>
              Upload a file
              <input
                type="file"
                disabled={running}
                className="sr-only"
                accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a"
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </>
      )}
    </div>
  );
}

// Step 5: preserve directed edits even when every cue has been removed.
function SfxStep({
  s,
  id,
  open,
  reload,
  running,
  edit,
}: {
  edit: (o: object) => void;
  s: EditorState;
  id: string;
  open: (k: JobKind) => void;
  reload: () => Promise<unknown>;
  running: boolean;
}) {
  const has = s.sfx.length > 0;
  const audio = s.versions.list.find((v) => v.n === s.versions.current)?.audio;
  const available = audio?.cues.some(
    (c) => !s.project.sfxDeleted?.includes(c.eventId) && !s.sfx.some((f) => f.manual && f.eventId === c.eventId),
  );
  const hint = !s.has.scene
    ? "Build the scenes first."
    : s.has.voiceStale || !s.has.timing
      ? "Make the whole voice again first."
      : s.project.stale?.scene
        ? "Rebuild the scenes for the new narration first."
        : audio
          ? available
            ? ""
            : "No automatic cues left. Undo the removal or ask in chat to add a sound."
          : s.words.length
            ? ""
            : "Needs the narration timing first";
  const clear = async () => {
    const body = audio
      ? "Remove all effects from this timeline? Undo brings them back."
      : `All ${s.sfx.length} sounds are taken off the timeline and the next render stays quiet. "Add sound effects" makes new ones.`;
    if (!(await ask({ title: "Remove all sound effects?", body, ok: "Remove all", danger: true }))) return;
    if (audio) edit({ clear: true, confirmed: true });
    else {
      await saveJson(`/api/projects/${id}/sfx-options`, {
        method: "POST",
        body: JSON.stringify({ clear: true, confirmed: true }),
      });
      void reload();
    }
  };
  return (
    <div className="space-y-1.5 border-b border-border px-3 py-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${has ? "bg-ready text-black" : "bg-muted"}`}
        >
          {has ? "✓" : 5}
        </span>
        Sound effects <span className="text-xs font-normal text-muted-foreground">(optional)</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {has
          ? `${s.sfx.length} sounds on the timeline (Effects lane): drag to move, × to remove.`
          : "Time clicks, whooshes and other effects to the action. Choose offline sounds, free recordings or ElevenLabs."}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn" disabled={running || !!hint} title={hint} onClick={() => open("sfx")}>
          {has ? "Make new" : "Add sound effects"}
        </button>
        {has && (
          <button className="btn" disabled={running} onClick={clear}>
            Remove all
          </button>
        )}
      </div>
      {has && s.project.stale?.effects && (
        <p className="text-xs text-attention">Check the effects against the new timing.</p>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
