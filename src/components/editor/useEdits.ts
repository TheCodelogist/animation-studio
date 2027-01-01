// What can be undone: the camera holds, the agent's scene versions and the sound effects. Camera holds save themselves.
import { useCallback, useEffect, useRef, useState } from "react";
import { saveJson } from "@/lib/browser/saveNotice";
import type { Shot } from "./timelineLayout";
import { fxList, type EditorState, type Snap } from "./editorState";

export function useEdits({
  id,
  s,
  load,
  running,
  reloadScene,
  onError,
}: {
  id: string;
  s: EditorState | null;
  load: () => Promise<EditorState>;
  running: boolean;
  reloadScene: () => void;
  onError: (message: string) => void;
}) {
  const [cur, setCur] = useState<Snap>({ shots: [], version: 0 });
  const [past, setPast] = useState<Snap[]>([]),
    [future, setFuture] = useState<Snap[]>([]);
  const [saved, setSaved] = useState("[]");
  const curRef = useRef(cur);
  curRef.current = cur;
  const dirty = JSON.stringify(cur.shots) !== saved;

  const start = useCallback((r: EditorState) => {
    setCur({ shots: r.camera.shots, version: r.versions.current, sfx: fxList(r.sfx) });
    setSaved(JSON.stringify(r.camera.shots));
  }, []);
  useEffect(() => {
    void load().then(start);
  }, [load, start]);

  // Replacing the sound files invalidates only the effects part of older snapshots.
  const refreshEffects = useCallback((clips: EditorState["sfx"]) => {
    const sfx = fxList(clips);
    if (JSON.stringify(sfx) === JSON.stringify(curRef.current.sfx)) return;
    const drop = (x: Snap) => ({ ...x, sfx: undefined });
    setPast((p) => p.map(drop));
    setFuture((f) => f.map(drop));
    setCur((c) => ({ ...c, sfx }));
  }, []);

  // a running job: poll; when the agent made a new scene version it becomes an undo step
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(async () => {
      const r = await load();
      if (r.job?.status === "running") return;
      clearInterval(iv);
      if (r.job?.kind === "lines") {
        // the holds and effects moved with their pictures: older undo steps have the old times
        start(r);
        setPast([]);
        setFuture([]);
        reloadScene();
        return;
      }
      if (r.job?.kind === "voice" || r.job?.kind === "build") reloadScene(); // new words.js
      // a job changed the effects (new sound effects, or the render adding them): older steps no longer undo effects
      const directed = r.versions.list.some((v) => v.n === r.versions.current && v.audio);
      const retimed = directed && (r.versions.current !== cur.version || r.job?.kind === "voice");
      if (retimed) setCur((c) => ({ ...c, sfx: fxList(r.sfx) }));
      else refreshEffects(r.sfx);
      if (r.versions.current !== cur.version) {
        const before = cur.version || (r.versions.list.at(-2)?.n ?? 0); // a first edit snapshots the start as its own version
        if (before) {
          setPast((p) => [...p, { ...cur, version: before }]);
          setFuture([]);
        }
        setCur((c) => ({ ...c, version: r.versions.current }));
        reloadScene();
      }
    }, 1500);
    return () => clearInterval(iv);
  }, [running, load, start, cur, refreshEffects, reloadScene]);

  /** a new undo step: what it was before, then the change */
  const remember = (before: Snap) => {
    setPast((p) => [...p, before]);
    setFuture([]);
  };
  const setShots = (shots: Shot[]) => setCur((c) => ({ ...c, shots }));
  const commit = (shots: Shot[]) => {
    remember(cur);
    setCur({ ...cur, shots });
  };

  const setVersion = async (n: number) => {
    if (n === cur.version) return true;
    const r = await saveJson(`/api/projects/${id}/version`, { method: "POST", body: JSON.stringify({ n }) });
    if (r.error) {
      onError(r.error);
      return false;
    }
    await load();
    reloadScene();
    return true;
  };
  // the effects list of an undo step, put back on the server when it differs from what is there now
  const setFx = async (snap: Snap) => {
    if (!snap.sfx || !s || JSON.stringify(snap.sfx) === JSON.stringify(fxList(s.sfx))) return true;
    const r = await saveJson(`/api/projects/${id}/sfx-options`, {
      method: "POST",
      body: JSON.stringify({ restore: snap.sfx }),
    });
    if (r.error) {
      onError(r.error);
      return false;
    }
    await load();
    return true;
  };
  const undo = async () => {
    const prev = past.at(-1);
    if (!prev || running) return;
    if (!(await setVersion(prev.version)) || !(await setFx(prev))) return;
    setPast(past.slice(0, -1));
    setFuture([cur, ...future]);
    setCur(prev);
  };
  const redo = async () => {
    const next = future[0];
    if (!next || running) return;
    if (!(await setVersion(next.version)) || !(await setFx(next))) return;
    setFuture(future.slice(1));
    setPast([...past, cur]);
    setCur(next);
  };
  // move, trim, copy or remove an effect: one undo step
  const editFx = async (o: object) => {
    if (!s) return;
    const before = { ...cur, sfx: fxList(s.sfx) };
    const r = await saveJson(`/api/projects/${id}/sfx-options`, { method: "POST", body: JSON.stringify(o) }, true);
    if (r.error) {
      onError(r.error);
      return;
    }
    const after = fxList((await load()).sfx);
    if (JSON.stringify(after) !== JSON.stringify(before.sfx)) {
      remember(before);
      setCur((c) => ({ ...c, sfx: after }));
    }
  };

  const save = async () => {
    const response = await saveJson(
      `/api/projects/${id}/camera`,
      { method: "PUT", body: JSON.stringify({ shots: cur.shots }) },
      true,
    );
    if (response.error) {
      onError("Camera changes were not saved. Try again after the job finishes.");
      return false;
    }
    setSaved(JSON.stringify(cur.shots));
    await load();
    return true;
  };
  // camera edits save themselves, shortly after the last change (a drag sends many changes)
  useEffect(() => {
    if (!dirty || running) return;
    const tm = setTimeout(save, 700);
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save() is new on every render; only a changed shot may restart the wait
  }, [dirty, running, cur.shots]);

  return {
    cur,
    dirty,
    save,
    setShots,
    remember,
    commit,
    editFx,
    refreshEffects,
    undo,
    redo,
    canUndo: !!past.length && !running,
    canRedo: !!future.length && !running,
  };
}
export type Edits = ReturnType<typeof useEdits>;
