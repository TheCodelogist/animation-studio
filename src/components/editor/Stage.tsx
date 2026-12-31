"use client";
// The middle of the editor: the live scene, the tools on it (camera angle, captions, marks, screenshot) and what they need.
import { useEffect, useState } from "react";
import { Camera, CircleDot, Crosshair, ImagePlus, Loader2, Smartphone } from "lucide-react";
import { clock } from "@/lib/browser/client";
import { saveJson } from "@/lib/browser/saveNotice";
import { CAPTION_DEFAULT, CaptionMenu } from "./CaptionMenu";
import { DriftSlider } from "./DriftSlider";
import { MarkLayer } from "./MarkLayer";
import { MarksBar } from "./MarksBar";
import { ReelsGuide } from "./ReelsGuide";
import type { EditorState } from "./editorState";
import type { Chat } from "./useChat";
import type { Holds } from "./useHolds";
import type { Marks } from "./useMarks";
import type { Player } from "./usePlayback";
import type { useProject } from "./useProject";
import type { Scene } from "./useScene";

export function Stage({
  id,
  s,
  setS,
  load,
  running,
  t,
  mode,
  setMode,
  recipient,
  scene,
  reloadScene,
  player,
  holds,
  marks,
  chat,
  onError,
}: Pick<ReturnType<typeof useProject>, "setS" | "load" | "running"> & {
  id: string;
  s: EditorState;
  t: number;
  mode: "view" | "camera";
  setMode: (mode: "view" | "camera") => void;
  recipient: string;
  scene: Scene;
  reloadScene: () => void;
  player: Player;
  holds: Holds;
  marks: Marks;
  chat: Chat;
  onError: (message: string) => void;
}) {
  const [guide, setGuide] = useState(false); // the Reels app's buttons and text over the preview
  useEffect(() => {
    setGuide(localStorage.getItem("reelsGuide") === "1");
  }, []);
  return (
    <div className="flex min-h-0 flex-col gap-2 max-lg:row-start-1">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={mode === "camera"}
          disabled={!scene.ready}
          className={`btn ${mode === "camera" ? "btn-on" : ""}`}
          onClick={() => {
            player.pause();
            marks.setOn(false);
            setMode(mode === "camera" ? "view" : "camera");
          }}
        >
          <Camera className="h-4 w-4" />
          Camera angle
        </button>
        <div className="flex-1" />
        {s.project.format !== "long" && (
          <button
            className={`btn ${guide ? "border-primary text-primary" : ""}`}
            aria-pressed={guide}
            title="Show what the Reels / Shorts app covers (top bar, buttons, caption) and where text is safe"
            onClick={() => {
              localStorage.setItem("reelsGuide", guide ? "0" : "1");
              setGuide(!guide);
            }}
          >
            <Smartphone className="h-4 w-4" />
            Reels view
          </button>
        )}
        <CaptionMenu
          disabled={running}
          value={
            s.project.captions ??
            (scene.ready && !scene.info.captions.length ? { ...CAPTION_DEFAULT, on: false } : undefined)
          }
          onChange={async (c) => {
            setS((x) => x && { ...x, project: { ...x.project, captions: c } });
            const result = await saveJson(
              `/api/projects/${id}/project`,
              { method: "PUT", body: JSON.stringify({ captions: c }) },
              true,
            );
            if (result.error) {
              onError("Could not save captions.");
              await load();
              return;
            }
            reloadScene();
          }}
        />
        <button
          className={`btn ${marks.on ? "btn-on" : ""}`}
          disabled={!scene.ready}
          aria-pressed={marks.on}
          onClick={() => {
            player.pause();
            setMode("view");
            marks.setOn(!marks.on);
          }}
          title="Circle areas on the picture and write what should change there; only shown while this is on"
        >
          <CircleDot className="h-4 w-4" />
          Mark for {recipient}
          {marks.list.length ? ` · ${marks.list.length}` : ""}
        </button>
        <button
          className="btn"
          disabled={!scene.ready}
          onClick={async () => {
            const u = (await scene.ask("shot"))?.image;
            if (u) chat.addImg(u);
          }}
          title="Adds this frame to your chat message"
        >
          <ImagePlus className="h-4 w-4" />
          Take screenshot
        </button>
      </div>
      {marks.on && (
        <MarksBar
          marks={marks.list}
          setMarks={marks.setList}
          editing={marks.editing}
          onEdit={marks.setEditing}
          onOpen={marks.open}
          onDone={() => marks.setOn(false)}
          onSend={chat.sendMarks}
          sending={chat.sending === "marks"}
          disabled={running || !!chat.sending || !s.has.scene}
          recipient={recipient}
        />
      )}
      {/* camera angle mode: everything for it in one bar */}
      {mode === "camera" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
          <p className="min-w-[200px] flex-1 text-xs text-muted-foreground">
            <b className="text-foreground">Drag</b> to turn · <b className="text-foreground">right-drag</b> or Shift to
            move · <b className="text-foreground">wheel</b> to zoom. The camera holds this angle around {clock(t)}.
          </p>
          <DriftSlider value={holds.drift} onChange={holds.setDrift} />
          <div className="flex gap-1.5">
            <button className="btn" onClick={() => setMode("view")}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={async () => {
                if (await holds.takeAngle()) setMode("view");
              }}
            >
              <Crosshair className="h-4 w-4" />
              Use this angle
            </button>
          </div>
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 items-center justify-center rounded-lg bg-white [container-type:size] dark:bg-black">
        {s.has.scene ? (
          <div
            className={`relative ${s.project.format === "long" ? "aspect-video w-[min(100cqw,177.78cqh)]" : "aspect-[9/16] w-[min(100cqw,56.25cqh)]"}`}
          >
            <iframe
              key={scene.frameKey}
              ref={scene.ifr}
              sandbox="allow-scripts"
              src={`/files/p/${id}/scene/index.html?v=${scene.frameKey}`}
              className={`h-full w-full rounded-md bg-black outline outline-1 outline-border ${mode === "camera" ? "cursor-grab" : ""}`}
            />
            {guide && s.project.format !== "long" && <ReelsGuide />}
            {marks.on && scene.ready && (
              <MarkLayer
                marks={marks.list}
                t={t}
                onChange={marks.setList}
                editing={marks.editing}
                onEdit={marks.setEditing}
              />
            )}
          </div>
        ) : (
          <div className="max-w-xs text-center text-sm text-muted-foreground">
            No scene yet. Run the steps on the left in order: script → voice → scene.
          </div>
        )}
        {s.has.scene && !scene.ready && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Preparing the scenes…
          </div>
        )}
      </div>
    </div>
  );
}
