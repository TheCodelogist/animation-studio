"use client";
// The right panel: the conversation with the editor agent and the message being written.
import { assistantLabel, agents } from "@/lib/agents/chat";
import { ChatToolbar, useChatSelection } from "@/components/editor/ChatToolbar";
import { friendly } from "@/lib/browser/client";
import { StopJob } from "@/components/ui/StopJob";
import { useEffect, useRef } from "react";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { clock, readFiles } from "@/lib/browser/client";
import type { EditorState } from "@/components/editor/editorState";

export function EditorChat({
  s,
  t,
  running,
  sending,
  blocked,
  toolbar,
  msg,
  setMsg,
  imgs,
  setImgs,
  addImg,
  send,
}: {
  s: EditorState;
  t: number;
  running: boolean;
  sending: boolean;
  blocked: boolean; // the narration is being edited
  toolbar: ReturnType<typeof useChatSelection>;
  msg: string;
  setMsg: (text: string) => void;
  imgs: string[];
  setImgs: (images: string[]) => void;
  addImg: (image: string) => void;
  send: () => void;
}) {
  // the chat opens at its latest message and follows new ones (unless you scrolled up to read)
  const chatBox = useRef<HTMLDivElement>(null),
    chatSeen = useRef(-1);
  useEffect(() => {
    const el = chatBox.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (chatSeen.current < 0 || s.chat.length !== chatSeen.current || near) {
      const go = () => (el.scrollTop = el.scrollHeight);
      go();
      requestAnimationFrame(go);
      setTimeout(go, 400);
    } // again once the layout settles
    chatSeen.current = s.chat.length;
  }, [s.chat.length, s.job?.log.length]);

  return (
    <div className="panel">
      <div
        ref={chatBox}
        id="chat"
        role="log"
        aria-label="Editor chat"
        tabIndex={0}
        className="flex-1 space-y-2 overflow-auto p-3 text-sm"
      >
        {!s.chat.length && (
          <p className="text-xs text-muted-foreground">
            What should change? E.g. “at 3 s the crane comes down slower”, “make the sky more orange”. You can add a
            screenshot or a reference image.
          </p>
        )}
        {s.chat.map((c, i) => (
          <div key={i} className={`rounded-lg px-3 py-2 ${c.role === "user" ? "ml-6 bg-primary/15" : "mr-6 bg-muted"}`}>
            {c.role !== "user" && (
              <div className="text-[11px] font-medium text-muted-foreground">{assistantLabel(c)}</div>
            )}
            {c.image && "🖼 "}
            {c.text}
          </div>
        ))}
        {running &&
          s.job?.kind === "chat" &&
          (() => {
            const sec = Math.max(0, Math.round((Date.now() - new Date(s.job.started).getTime()) / 1000)),
              last = [...s.job.log].reverse().find((l) => !l.startsWith("==")) ?? "";
            return (
              <div className="mr-6 flex items-start gap-2.5 rounded-lg bg-muted px-3 py-2.5 text-muted-foreground">
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary" />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-medium text-foreground">
                    {s.job.step} · {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
                  </div>
                  {last && <div className="truncate text-xs">{friendly(last)}</div>}
                  <div className="text-[11px] opacity-70">The preview updates when the job finishes.</div>
                  <div className="pt-1">
                    <StopJob id={s.project.id} />
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
      <div className="max-h-[80%] shrink-0 overflow-y-auto border-t border-border p-2">
        {!!imgs.length && (
          <div className="mb-2 flex gap-2 overflow-x-auto py-1 pr-1">
            {imgs.map((u, i) => (
              <div key={i} className="relative w-16 shrink-0">
                <img src={u} className="h-20 w-full rounded object-cover" alt={`Image ${i + 1}`} />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 font-mono text-[9px] text-white">
                  {i + 1}
                </span>
                <button
                  className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5"
                  aria-label={`Remove image ${i + 1}`}
                  onClick={() => setImgs(imgs.filter((_, j) => j !== i))}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <textarea
          aria-label="Chat message"
          disabled={sending}
          className="field block min-h-16"
          placeholder={`What should change at ${clock(t)}?`}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
          }}
          onPaste={async (e) => {
            const f = [...e.clipboardData.files].filter((x) => x.type.startsWith("image/"));
            if (f.length) (await readFiles(f)).forEach(addImg);
          }}
        />
        <ChatToolbar {...toolbar} disabled={sending || (running && s.job?.kind === "chat")} />
        <div className="mt-2 flex gap-2">
          <label className="btn cursor-pointer" title="Upload image (photo or reference)">
            <ImagePlus className="h-4 w-4" />
            <input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => (await readFiles(e.target.files)).forEach(addImg)}
            />
          </label>
          <button
            className="btn btn-primary flex-1 justify-center"
            disabled={blocked || !msg.trim() || running || sending || !s.has.scene}
            onClick={send}
          >
            <Send className="h-4 w-4" />
            Send to {agents[toolbar.selection.agent]} (⌘↵)
          </button>
        </div>
      </div>
    </div>
  );
}
