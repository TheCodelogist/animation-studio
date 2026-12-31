// Marked edits: free-hand marks on the picture with what should change there; kept per video in this browser until sent.
import { useEffect, useState } from "react";
import { upgradeMarks, type Mark } from "./MarkLayer";
import type { Player } from "./usePlayback";

export function useMarks(id: string, player: Player) {
  const [on, setOn] = useState(false),
    [saved, setList] = useState<Mark[] | null>(null), // null = not read yet: never write over what is stored
    [editing, setEditing] = useState<string | null>(null);
  useEffect(() => {
    try {
      setList(upgradeMarks(JSON.parse(localStorage.getItem(`marks:${id}`) ?? "[]")));
    } catch {
      setList([]); // a damaged entry: start without marks
    }
  }, [id]);
  useEffect(() => {
    if (saved) localStorage.setItem(`marks:${id}`, JSON.stringify(saved));
  }, [id, saved]);
  const open = (m: Mark) => {
    player.pause();
    player.seek(m.t);
    setEditing(m.id);
  };
  return { on, setOn, list: saved ?? [], setList, editing, setEditing, open };
}
export type Marks = ReturnType<typeof useMarks>;
