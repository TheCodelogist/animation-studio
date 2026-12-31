"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Agent } from "@/lib/agents/chat";
import type { Connection } from "@/lib/agents/connection";

const clis: Record<Agent, { name: string; command: string; login: string; guide: string }> = {
  claude: {
    name: "Claude Code",
    command: "claude",
    login: "claude",
    guide: "https://code.claude.com/docs/en/quickstart",
  },
  codex: { name: "Codex", command: "codex", login: "codex login", guide: "https://developers.openai.com/codex/cli/" },
  gemini: {
    name: "Gemini",
    command: "agy",
    login: "agy login",
    guide: "https://antigravity.google/docs/getting-started?tab=cli",
  },
};

export function AgentConnection({ agent }: { agent: Agent }) {
  const [result, setResult] = useState<Connection>();
  const [busy, setBusy] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const { name, command, login, guide } = clis[agent];
  const check = useCallback(
    async (test = false) => {
      setBusy(test ? "Running test…" : "Checking…");
      try {
        const response = await fetch("/api/settings/connection", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agent, test }),
        });
        if (!response.ok) throw new Error();
        const next: Connection = await response.json();
        setResult(next);
        if (next.status === "Ready") dialog.current?.close();
      } catch {
        setResult({
          status: "Not working",
          message: "Could not reach Animation Studio. Refresh the page and try again.",
        });
      } finally {
        setBusy("");
      }
    },
    [agent],
  );
  useEffect(() => {
    void check();
  }, [check]);

  const status = (
    <div role="status" className="space-y-1">
      <p className="font-medium">
        {name} · {busy || result?.status || "Checking…"}
      </p>
      {result && (
        <p className="break-all font-mono text-muted-foreground">
          {result.path || "No path found"} {result.version && "· " + result.version}
        </p>
      )}
      {!busy && result?.message && <p>{result.message}</p>}
    </div>
  );
  const retry = (
    <button type="button" className="btn" disabled={!!busy} onClick={() => check()}>
      Check again
    </button>
  );
  return (
    <section aria-label={name + " connection"} className="space-y-2 border-b border-border pb-3 text-xs">
      {status}
      <div className="flex flex-wrap gap-2">
        {retry}
        {result && result.status !== "Ready" && (
          <button type="button" className="btn" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
            How to fix
          </button>
        )}
        <button
          type="button"
          className="btn h-auto min-h-8 text-left"
          disabled={!!busy || result?.status !== "Ready"}
          onClick={() => check(true)}
        >
          Run a tiny test · uses a little of your plan
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="fix-agent"
        className="fixed inset-0 !m-auto max-h-[90dvh] w-[min(92vw,28rem)] space-y-4 overflow-auto rounded-xl border border-border bg-card p-5 text-sm text-foreground shadow-xl backdrop:bg-black/50"
      >
        <h3 id="fix-agent" className="font-semibold">
          Connect {name}
        </h3>
        {status}
        <ol className="list-decimal space-y-3 pl-5">
          <li>On the computer running Animation Studio, open Terminal on Mac or Linux, or PowerShell on Windows.</li>
          <li>
            {agent === "gemini" ? (
              <>
                Gemini runs through Google’s Antigravity CLI, the <code>agy</code> command. If it is missing, open
              </>
            ) : (
              <>If {name} is missing, open</>
            )}{" "}
            the{" "}
            <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={guide}>
              official installation guide
            </a>
            . Copy the install command for your computer, paste it into that window and press Enter. Reopen the window
            when it finishes.
          </li>
          <li>
            Type <code>{login}</code> and press Enter.{" "}
            {agent === "claude" && (
              <>
                In Claude, type <code>/login</code> and press Enter.{" "}
              </>
            )}
            Follow the browser instructions to sign in.
          </li>
          <li>
            Run <code>{command} --version</code> and look for a version number. Restart Animation Studio if you just
            installed the tool. Check again here and look for Ready.
          </li>
        </ol>
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={() => dialog.current?.close()}>
            Close
          </button>
          {retry}
        </div>
      </dialog>
    </section>
  );
}
