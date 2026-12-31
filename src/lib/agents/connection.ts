import { execFile } from "node:child_process";
import type { Agent } from "./chat";
import { ROOT } from "../core/server";
import { agentCall, findCli } from "./agents";

type Result = { code: number | string; output: string };
export type Connection = {
  status: "Ready" | "Not installed" | "Not signed in" | "Not working";
  path?: string;
  version?: string;
  message?: string;
};

export function classifyConnection(agent: Agent, version: Result, auth?: Result): Connection["status"] {
  if (version.code === "ENOENT") return "Not installed";
  if (version.code !== 0 || !/\d+\.\d+/.test(version.output) || !auth) return "Not working";
  if (agent === "claude") {
    try {
      const signedIn = JSON.parse(auth.output).loggedIn;
      if (signedIn === false) return "Not signed in";
      if (auth.code === 0 && signedIn === true) return "Ready";
    } catch {
      /* Older clients can report plain text errors. */
    }
  }
  if (/not (?:logged|signed) in|not authenticated/i.test(auth.output)) return "Not signed in";
  if (agent === "gemini" && auth.code === 0) return "Ready"; // agy login --status answers with its exit code
  if (agent === "codex" && auth.code === 0 && /logged in/i.test(auth.output)) return "Ready";
  return "Not working";
}

function probe(file: string, args: string[]): Promise<Result> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: 10000, maxBuffer: 128000 }, (error, stdout, stderr) =>
      resolve({ code: error ? (error.code ?? "failed") : 0, output: stdout.trim() || stderr.trim() }),
    );
  });
}

export async function checkConnection(agent: Agent, test: boolean): Promise<Connection> {
  const cli = agent === "gemini" ? "agy" : agent,
    path = findCli(cli);
  const version = await probe(path, ["--version"]);
  const auth =
    version.code === 0
      ? await probe(
          path,
          agent === "claude"
            ? ["auth", "status", "--json"]
            : agent === "gemini"
              ? ["login", "--status"]
              : ["login", "status"],
        )
      : undefined;
  // Never return raw CLI diagnostics, account information or the model reply.
  const result: Connection = {
    status: classifyConnection(agent, version, auth),
    path: path === cli ? undefined : path,
    version: version.code === 0 ? version.output.match(/\d+\.\d+\.\d+[\w.-]*/)?.[0] : undefined,
  };
  if (!test || result.status !== "Ready") return result;
  try {
    const reply = await agentCall("script", {
      agent,
      cwd: ROOT,
      what: "connection",
      effort: "low",
      tools: "",
      prompt: "Reply with just OK.",
      timeout: 60000,
    });
    if (!reply.text.trim()) throw new Error("Empty reply");
    result.message = "Test passed. The agent replied.";
  } catch (error) {
    result.status = "Not working";
    result.message = /timed out/i.test(String(error))
      ? "The test timed out after 60 seconds."
      : "The test failed. Check your internet connection, sign-in and access to the selected script model.";
  }
  return result;
}
