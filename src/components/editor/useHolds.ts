// Camera holds: an angle taken from the live scene and kept for a while on the timeline.
import { useState } from "react";
import type { Edits } from "./useEdits";
import type { Scene } from "./useScene";

export function useHolds(edits: Edits, scene: Scene, t: number, duration: number) {
  const { shots } = edits.cur;
  const [sel, setSel] = useState<string | null>(null);
  const [drift, setDrift] = useState(40); // drift strength for new holds, 0-100 % (gentle by default: the look of the kit's own cameras)

  /** the angle the user turned the scene to: changes the selected hold under the playhead, or makes a new one */
  const takeAngle = async () => {
    const c = (await scene.ask("camera"))?.camera;
    if (!c) return false;
    const f = Math.round(t * 30);
    const at = shots.find((x) => x.id === sel && f >= x.from && f <= x.to);
    const shot = {
      pos: c.pos.map((v) => +v.toFixed(4)),
      yaw: +c.yaw.toFixed(5),
      pitch: +c.pitch.toFixed(5),
      fov: +c.fov.toFixed(2),
      drift,
    };
    if (at) edits.commit(shots.map((x) => (x === at ? { ...x, ...shot } : x)));
    else {
      const id = Math.random().toString(36).slice(2, 10);
      const from = Math.max(0, f - 30),
        to = Math.min(Math.round(duration * 30), f + 60);
      edits.commit([...shots, { id, from, to, ...shot }]);
      setSel(id);
    }
    scene.toScene({ op: "clearFree" });
    return true;
  };
  const remove = () => {
    if (!sel) return;
    edits.commit(shots.filter((x) => x.id !== sel));
    setSel(null);
  };
  return { sel, setSel, selected: shots.find((x) => x.id === sel), drift, setDrift, takeAngle, remove };
}
export type Holds = ReturnType<typeof useHolds>;
