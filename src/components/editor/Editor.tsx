"use client";
// The editor of one video: the steps on the left, the live scene in the middle, the chat on the right, the timeline below.
// Its state is in the hooks next to this file; here they are put together.
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { NoVideo } from "@/components/ui/NoVideo";
import { Stepper } from "@/components/ui/Stepper";
import { agents, chatDefaults } from "@/lib/agents/chat";
import { withSave } from "@/lib/browser/saveNotice";
import { projectDoor } from "@/lib/projects/createFlow";
import { normaliseLook } from "@/lib/styles/look";
import { lookName } from "@/lib/styles/lookChoices";
import { saveLook } from "@/lib/styles/saveLook";
import { useChatSelection } from "./ChatToolbar";
import { EditorChat } from "./EditorChat";
import { EditorSteps } from "./EditorSteps";
import { EditorTopBar } from "./EditorTopBar";
import { JobDialog } from "./JobDialog";
import type { StartOpts } from "./jobInfo";
import { Stage } from "./Stage";
import { TimelineDock } from "./TimelineDock";
import { useChat } from "./useChat";
import { useEditorKeys } from "./useEditorKeys";
import { useEdits } from "./useEdits";
import { useHolds } from "./useHolds";
import { stepRequest, useJobDialog } from "./useJobDialog";
import { useMarks } from "./useMarks";
import { usePlayback } from "./usePlayback";
import { useProject } from "./useProject";
import { useScene } from "./useScene";

export default function Editor({ id }: { id: string }) {
  const router = useRouter();
  const fromCreate = useSearchParams().get("created") === "1";
  const [error, setError] = useState("");
  const [t, setT] = useState(0);
  const [mode, setMode] = useState<"view" | "camera">("view");
  const [editingText, setEditingText] = useState(false);
  const [fxSel, setFxSel] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0); // a new key loads the scene page again
  const reloadScene = useCallback(() => setFrameKey((k) => k + 1), []);

  const { s, setS, missing, load, running } = useProject(id);
  const toolbar = useChatSelection(s?.chatDefaults ?? chatDefaults({}));
  const dialog = useJobDialog(s?.job);
  const edits = useEdits({ id, s, load, running, reloadScene, onError: setError });
  const { shots } = edits.cur;
  const scene = useScene({ frameKey, reloadScene, shots, mode, t, voiceAt: s?.voiceAt, onError: setError });
  const duration = Math.max(s?.duration ?? 0, scene.frames / 30, 1);
  const player = usePlayback({ id, s, t, duration, setT, toScene: scene.toScene });
  const holds = useHolds(edits, scene, t, duration);
  const marks = useMarks(id, player);
  const chat = useChat({
    id,
    t,
    blocked: editingText || running || !s?.has.scene,
    selection: toolbar.selection,
    load,
    edits,
    scene,
    player,
    marks,
    onError: setError,
  });
  useEditorKeys({ t, running, fxSel, edits, holds, player });

  const [styleNames, setStyleNames] = useState<Record<string, string>>({});
  useEffect(() => {
    void fetch("/api/styles")
      .then((r) => r.json())
      .then((l: { id: string; name: string }[]) => setStyleNames(Object.fromEntries(l.map((x) => [x.id, x.name]))));
  }, []);
  const { dirty } = edits;
  useEffect(() => {
    const b = (e: BeforeUnloadEvent) => {
      if (dirty || editingText) e.preventDefault();
    };
    addEventListener("beforeunload", b);
    return () => removeEventListener("beforeunload", b);
  }, [dirty, editingText]);

  const startStep = async (o: StartOpts): Promise<string | null> => {
    const { kind } = dialog;
    if (!kind) return null;
    if (dirty && !(await edits.save())) return "Could not save the camera changes.";
    const look = o.look;
    if (look) await withSave(() => saveLook(id, look)); // a new scene: style, brief and reference images first
    const [action, body] = stepRequest(kind, o);
    const r = await fetch(`/api/projects/${id}/${action}`, {
      method: "POST",
      body: JSON.stringify({ ...body, confirmed: true }),
    }).then((r) => r.json());
    if (r.error) return r.error;
    if (kind === "script") {
      router.push(`/create?project=${id}`);
      return null;
    } // a new script goes through review and build again
    const next = await load();
    // Local synthesis can finish before polling even starts.
    if (kind === "sfx" && next.job?.status === "done") edits.refreshEffects(next.sfx);
    return null;
  };

  if (missing)
    return (
      <div className="h-dvh">
        <NoVideo />
      </div>
    );
  if (!s) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  const styleName = lookName(normaliseLook(s.project), styleNames[s.project.style]);
  return (
    <div className="flex h-screen flex-col">
      <audio
        ref={player.audio}
        src={s.has.voice ? `/files/p/${id}/audio/voice.wav?v=${s.voiceAt ?? 0}` : undefined}
        preload="auto"
      />
      <audio
        ref={player.musicEl}
        src={
          s.has.music
            ? `/files/p/${id}/audio/${s.music.file}?v=${encodeURIComponent(s.music.fit?.at ?? s.music.name ?? "")}`
            : undefined
        }
        preload="auto"
        loop={!s.music.fit}
      />
      {fromCreate && (
        <div className="flex shrink-0 items-center justify-center gap-2 bg-recessed pt-1">
          <Stepper door={projectDoor(s)} phase="edit" />
          <button className="btn" aria-label="Dismiss progress" onClick={() => router.replace(`/p/${id}`)}>
            <X size={15} />
          </button>
        </div>
      )}
      <EditorTopBar
        id={id}
        s={s}
        styleName={styleName}
        version={edits.cur.version}
        dirty={edits.dirty}
        running={running}
        editingText={editingText}
        undo={edits.canUndo ? edits.undo : undefined}
        redo={edits.canRedo ? edits.redo : undefined}
        onPause={player.pause}
        onJob={(kind) => dialog.open(kind, true)}
        onOpen={(kind, quality) => dialog.open(kind, false, quality)}
      />
      {error && (
        <div className="flex items-center gap-2 bg-destructive/20 px-3 py-1.5 text-xs">
          <span className="flex-1 whitespace-pre-wrap">{error}</span>
          <button onClick={() => setError("")}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-auto lg:grid-cols-[300px_minmax(0,1fr)_340px] max-lg:auto-rows-[70vh] gap-3 p-3">
        <EditorSteps
          onEditing={setEditingText}
          s={s}
          edit={edits.editFx}
          id={id}
          styleName={styleName}
          open={dialog.open}
          reload={load}
          running={running}
        />
        {dialog.kind && (
          <JobDialog
            voiceStale={s.has.voiceStale}
            canUseCinema={s.project.cinematicAllowed === true && !!scene.direction}
            defaults={s.soundDefaults}
            hasKey={s.hasKey}
            agent={agents[(running && s.job?.agent) || s.chatDefaults.defaultAgent]}
            kind={dialog.kind}
            job={s.job}
            narration={s.narration}
            hasVoice={!!s.has.voice}
            seconds={duration}
            hasScene={s.has.scene}
            id={id}
            project={s.project}
            refs={s.refs}
            onStart={startStep}
            follow={dialog.following}
            startQuality={dialog.quality}
            onClose={dialog.close}
            onOpenVideo={(q) => open(`/files/p/${id}/${q === "4k" ? "output-4k.mp4" : "output.mp4"}`, "_blank")}
          />
        )}

        <Stage
          id={id}
          s={s}
          setS={setS}
          load={load}
          running={running}
          t={t}
          mode={mode}
          setMode={setMode}
          recipient={agents[toolbar.selection.agent]}
          scene={scene}
          reloadScene={reloadScene}
          player={player}
          holds={holds}
          marks={marks}
          chat={chat}
          onError={setError}
        />
        <EditorChat
          s={s}
          t={t}
          running={running}
          blocked={editingText}
          toolbar={toolbar}
          {...chat}
          sending={!!chat.sending}
        />
      </div>
      <TimelineDock
        id={id}
        s={s}
        load={load}
        t={t}
        duration={duration}
        scene={scene}
        player={player}
        edits={edits}
        holds={holds}
        marks={marks}
        onFxSel={setFxSel}
      />
    </div>
  );
}
