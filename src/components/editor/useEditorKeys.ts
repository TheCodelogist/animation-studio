// The keyboard: undo and redo, save, play, copy and paste an effect, delete a camera hold, step through the frames.
import { useEffect, useState } from "react";
import type { Edits } from "./useEdits";
import type { Holds } from "./useHolds";
import type { Player } from "./usePlayback";

export function useEditorKeys({
  t,
  running,
  fxSel,
  edits,
  holds,
  player,
}: {
  t: number;
  running: boolean;
  fxSel: string | null; // the effect selected on the timeline
  edits: Edits;
  holds: Holds;
  player: Player;
}) {
  const [fxClip, setFxClip] = useState<string | null>(null); // ⌘C / ⌘V of an effect
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select,dialog,[role=dialog],button[aria-disabled=true]"))
        return;
      const m = e.metaKey || e.ctrlKey;
      if (m && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) void edits.redo();
        else void edits.undo();
      } else if (m && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void edits.save();
      } else if (e.key === " " && !(e.target as HTMLElement).closest("button")) {
        e.preventDefault();
        player.toggle();
      } else if (m && e.key.toLowerCase() === "c" && fxSel) {
        e.preventDefault();
        setFxClip(fxSel);
      } else if (m && e.key.toLowerCase() === "v" && fxClip && !running) {
        e.preventDefault();
        void edits.editFx({ id: fxClip, copy: true, t });
      } // a copy at the playhead
      else if ((e.key === "Delete" || e.key === "Backspace") && holds.sel) holds.remove();
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") seekArrow(e, t, player);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
}

export function seekArrow(e: KeyboardEvent, t: number, player: Pick<Player, "seek">) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.target as HTMLElement).closest("[role=slider],[role=tab],[role=tablist],[role=menu],[role=menuitem]")) return;
  e.preventDefault();
  const step = e.shiftKey ? 1 : 1 / 30;
  player.seek(e.key === "ArrowRight" ? t + step : t - step);
}
