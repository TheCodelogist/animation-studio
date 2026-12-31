// The message to the agent: text, pictures and the marks on the frame.
import { useState } from "react";
import { clock } from "@/lib/browser/client";
import { annotate, sameFrame } from "./MarkLayer";
import type { useChatSelection } from "./ChatToolbar";
import type { EditorState } from "./editorState";
import type { Edits } from "./useEdits";
import type { Marks } from "./useMarks";
import type { Player } from "./usePlayback";
import type { Scene } from "./useScene";

export function useChat({
  id,
  t,
  blocked,
  selection,
  load,
  edits,
  scene,
  player,
  marks,
  onError,
}: {
  id: string;
  t: number;
  blocked: boolean; // a job runs, the text is being edited or there is no scene yet
  selection: ReturnType<typeof useChatSelection>["selection"];
  load: () => Promise<EditorState>;
  edits: Edits;
  scene: Scene;
  player: Player;
  marks: Marks;
  onError: (message: string) => void;
}) {
  const [sending, setSending] = useState<"message" | "marks" | null>(null);
  const [msg, setMsg] = useState(""),
    [imgs, setImgs] = useState<string[]>([]); // images go with the message as "image 1", "image 2"
  const addImg = (u: string) => setImgs((l) => [...l, u].slice(-8));

  const submit = async (kind: "message" | "marks", prepare: () => Promise<object>) => {
    if (blocked || sending) return;
    setSending(kind);
    onError("");
    try {
      const message = await prepare();
      if (edits.dirty && !(await edits.save())) return;
      const body = JSON.stringify({ ...selection, ...message });
      const r = await fetch(`/api/projects/${id}/chat`, { method: "POST", body }).then((r) => r.json());
      if (r.error) {
        onError(r.error);
        return;
      }
      setMsg("");
      setImgs([]);
      if (kind === "marks") {
        marks.setList([]);
        marks.setOn(false);
      }
      await load();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setSending(null);
    }
  };
  const send = () => {
    if (!msg.trim()) return;
    return submit("message", async () => {
      const c = (await scene.ask("camera"))?.camera;
      return { text: msg, images: imgs, t, camera: c && { pos: c.pos, yaw: c.yaw, pitch: c.pitch, fov: c.fov } };
    });
  };
  // the picture at a time: jump there, let the scene draw, take the frame
  const frameAt = async (x: number) => {
    player.pause();
    player.seek(x);
    await new Promise((r) => setTimeout(r, 400));
    return (await scene.ask("shot"))?.image ?? null;
  };
  // every mark at once: one screenshot per marked frame with its numbered marks burnt in, and the numbered requests
  const sendMarks = () => {
    const { list } = marks;
    const empty = list.findIndex((m) => !m.text.trim());
    if (empty >= 0) {
      onError(`Write what should change at mark ${empty + 1}.`);
      marks.open(list[empty]);
      return;
    }
    return submit("marks", async () => {
      const numbered = list.map((m, i) => ({ m, n: i + 1 })),
        frames = [...new Set(list.map((m) => Math.round(m.t * 30)))].sort((a, b) => a - b);
      const images: string[] = [],
        lines: string[] = [];
      for (const f of frames) {
        const here = numbered.filter(({ m }) => sameFrame(m.t, f / 30)),
          shot = await frameAt(f / 30);
        if (shot) images.push(await annotate(shot, here));
        for (const { m, n } of here)
          lines.push(
            `${n}. at ${clock(m.t)}${shot ? ` (image ${images.length}, red mark ${n})` : ""}: ${m.text.trim()}`,
          );
      }
      const text = `${msg.trim() ? msg.trim() + "\n\n" : ""}I marked these areas on the picture (red strokes with their numbers on the screenshots):\n${lines.sort((a, b) => parseInt(a) - parseInt(b)).join("\n")}`;
      return { text, markCount: list.length, images: [...imgs, ...images].slice(0, 8), t: list[0].t };
    });
  };
  return { sending, msg, setMsg, imgs, setImgs, addImg, send, sendMarks };
}
export type Chat = ReturnType<typeof useChat>;
