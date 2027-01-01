// The agents: Claude Code, Codex and Antigravity (agy) as command line programs, one call at a time.
// agentCall() is the only way in; the rest builds the arguments, keeps each agent inside its folder and reads its answer.
import { checkStopped } from "../core/stop";
import { randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { agents, agentSettings, chatEfforts, CODEX_MODELS, codexEffortFor, type Agent } from "./chat";
import { codexSchema, parseCodexData } from "./codexSchema";
import { verifyCodexRun, type AuditLine, type Workspace } from "./jail";
import { trackAgent } from "../core/leftovers";
import { recordSpend, spendsOf, type Spend } from "../projects/projectStore";
import {
  defaultAgent,
  dir,
  getSettings,
  PROJECTS,
  python,
  ROOT,
  STORY,
  writeJSON,
  type Settings,
} from "../core/server";

// ---- claude -p
type EffortContext = {
  role?: "script" | "animation";
  what?: string;
  tools?: string;
  jail?: Jail;
  text?: string;
  markCount?: number;
  images?: string[];
};

function resolvedEffort(agent: Agent, choice: string, call: EffortContext, images = call.images?.length ?? 0) {
  if (choice !== "auto" && chatEfforts[agent].includes(choice)) return choice;
  if (call.text !== undefined) return codexEffortFor(call.text, images, call.markCount ?? 0);
  if (call.role === "script") {
    if (["script:judge", "script:persona", "script:hooks", "script:fresh-eyes"].includes(call.what ?? "")) return "low";
    if (call.what === "script:factcheck") return "medium";
    if (call.what?.startsWith("script:writer:") || call.jail === "writer") return "high";
    return call.tools === "" || call.jail === "reader" ? "medium" : "high";
  }
  return call.tools === "" ? "low" : "high";
}

export type ClaudeOpts = EffortContext & {
  timeout?: number;
  cwd: string;
  prompt: string;
  projectId?: string;
  schema?: object;
  sessionId?: string;
  model?: string;
  effort?: string;
  log?: (s: string) => void;
};
// true = scene / chat Claude; "writer" = the script writer (+ web, + python gate.py only); "reader" = read + web, writes nothing
export type Jail = boolean | "writer" | "reader";
// jail (scene and chat Claude): an ALLOW list, everything else is denied. Read only inside the app folder (minus the key
// file), write only inside its own project folder, never its .claude/ or CLAUDE.md, no shell, no project settings loaded.
// (A deny list was tried first: its "ROOT/*" rule also matched every subfolder and blocked the scene itself.)
// "//abs/path" = absolute. Claude Code matches Windows paths as /c/Users/..., so C:\x becomes //c/x
export const rule = (p: string) =>
  "/" +
  p
    .replace(/\\/g, "/")
    .replace(/^([a-z]):/i, (_, drive: string) => "/" + drive.toLowerCase())
    .replace(/^\/?/, "/");
const jailArgs = (project: string, mode: Jail) => {
  const write = mode !== "reader",
    web = mode !== true,
    gate = mode === "writer" ? [`Bash(${python().join(" ")} ${STORY}/gate.py:*)`] : [];
  const tools = [
    "Read",
    "Glob",
    "Grep",
    ...(write ? ["Write", "Edit"] : []),
    ...(web ? ["WebSearch", "WebFetch"] : []),
    ...(gate.length ? ["Bash"] : []),
  ];
  return [
    "--permission-mode",
    "default",
    "--tools",
    tools.join(","),
    "--allowedTools",
    `Read(${rule(ROOT)}/**)`,
    "Glob",
    "Grep",
    ...(write ? [`Edit(${rule(project)}/**)`, `Write(${rule(project)}/**)`] : []),
    ...(web ? ["WebSearch", "WebFetch"] : []),
    ...gate,
    "--settings",
    JSON.stringify({
      disableAllHooks: true,
      permissions: {
        deny: [
          `Read(${rule(ROOT)}/settings.local.json)`,
          `Read(${rule(project)}/project.json)`,
          ...[
            ".env*",
            "data/**",
            "samples/**",
            ...fs
              .readdirSync(PROJECTS)
              .filter((id) => path.join(PROJECTS, id) !== project)
              .map((id) => "projects/" + id + "/**"),
          ].map((name) => `Read(${rule(ROOT)}/${name})`),
          ...["Edit", "Write"].flatMap((t) =>
            [
              ".claude/**",
              "**/.claude/**",
              "**/CLAUDE.md",
              "**/AGENTS.md",
              ...(mode === true ? ["scene/index.html", "scene/words.js"] : []),
            ].map((name) => `${t}(${rule(project)}/${name})`),
          ),
        ],
      },
    }),
  ];
};

// Prefer the local installation, then PATH. On Windows invoke the executable directly.
export function findCli(name: "claude" | "codex" | "agy") {
  const home = process.env.USERPROFILE || process.env.HOME || "";
  const cands = [path.join(home, ".local", "bin", process.platform === "win32" ? name + ".exe" : name)];
  if (name === "agy" && process.platform === "win32")
    cands[0] = path.join(home, "AppData", "Local", "agy", "bin", "agy.exe");
  if (fs.existsSync(cands[0])) return cands[0];
  try {
    const w = execFileSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" })
      .split(/\r?\n/)
      .filter(Boolean);
    cands.push(...w);
  } catch {
    /* not on PATH */
  }
  return (
    cands.find((c) => fs.existsSync(c) && (process.platform !== "win32" || c.toLowerCase().endsWith(".exe"))) ?? name
  );
}

export function claudeArgs(s: Settings, o: ClaudeOpts) {
  // --setting-sources user: a project folder's own .claude/ settings (hooks) are never loaded
  // --strict-mcp-config: none of the user's MCP servers (an ElevenLabs plugin alone added ~400 K tokens of tool definitions to
  // every session once it connected; the app never uses them)
  // and no user hooks or skills list: ~6 K tokens less on every call, re-read on every turn
  const args = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--setting-sources",
    "user",
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--add-dir",
    ROOT,
    ...(o.jail
      ? jailArgs(o.cwd, o.jail)
      : ["--permission-mode", "bypassPermissions", "--settings", JSON.stringify({ disableAllHooks: true })]),
  ];
  if (o.schema) args.push("--json-schema", JSON.stringify(o.schema));
  if (o.sessionId) args.push("--session-id", o.sessionId);
  if (o.what !== "scene:build") args.push("--no-session-persistence");
  const defaults = agentSettings(s).claude;
  const model = o.model ?? defaults.animationModel;
  const effort = resolvedEffort("claude", o.effort ?? defaults[`${o.role ?? "animation"}Effort`], o);
  o.log?.(`Claude ${model} · effort ${effort}`);
  args.push("--model", model);
  args.push("--effort", effort);
  if (o.tools !== undefined && !o.jail) args.push("--tools", o.tools); // "" = no tools (judges), "Read" = read only (personas)

  return args;
}

type Audit = {
  workspace: Workspace;
  log?: (s: string) => void;
  observe: AuditLine;
  spend: (write: () => void) => void;
};
const CALL_BUDGET = 150_000;
// Soft allowance for six script calls, a brief, a build and two reviews.
const PROJECT_BUDGET = 10 * CALL_BUDGET;
function measure(
  o: ClaudeOpts,
  audit: Audit | undefined,
  usage: Pick<Spend, "kind" | "units" | "cached" | "output" | "usd"> & { ctx: number },
) {
  const what = o.what ?? usage.kind,
    { ctx } = usage;
  const write = () => {
    const log = (audit ? audit.log : o.log) ?? console.info;
    const project = o.projectId ?? projectOfDir(o.cwd);
    log(`[tokens] ${what}: ctx ${ctx}`);
    recordSpend(project, { what, ...usage });
    // Read the ledger after verification, including earlier jobs, retries and both agents.
    let total = 0;
    if (project) {
      try {
        total = spendsOf(project).reduce((sum, row) => sum + (row?.ctx ?? 0), 0);
      } catch {
        /* Accounting must not fail an otherwise successful turn. */
      }
    }
    if (ctx > CALL_BUDGET || (total > PROJECT_BUDGET && total - ctx <= PROJECT_BUDGET)) {
      const warning = ctx > CALL_BUDGET ? "Call exceeded its input budget" : "Project exceeded its input budget";
      log(
        `[tokens] Warning: ${what} used ${ctx} input tokens (call budget ${CALL_BUDGET}). ${warning}.` +
          (total ? ` Project input: ${total} (budget ${PROJECT_BUDGET}).` : ""),
      );
    }
  };
  if (audit) audit.spend(write);
  else write();
}

type RawResult = { text: string; data: unknown; session: string };
/** the last line Claude Code prints with --output-format stream-json */
type ClaudeResult = {
  result?: string;
  is_error?: boolean;
  num_turns?: number;
  total_cost_usd?: number;
  usage?: {
    input_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
    output_tokens?: number;
  };
  structured_output?: unknown;
  session_id: string;
};
/** the "result" event of agy */
type GeminiResult = {
  status?: string;
  response?: string;
  error?: unknown;
  usage?: { input_tokens?: number; cache_read_tokens?: number; output_tokens?: number };
  denied_actions?: { action?: string }[];
  structured_output?: unknown;
  conversation_id: string;
};

async function claude(o: ClaudeOpts, settings: Settings, audit?: Audit): Promise<RawResult> {
  const args = claudeArgs(settings, o);
  return new Promise((resolve, reject) => {
    const p = trackAgent(
      spawn(findCli("claude"), args, { cwd: o.cwd, timeout: o.timeout, stdio: ["pipe", "pipe", "pipe"] }),
      "claude",
    );
    p.stdin.on("error", () => {
      /* close reports launch failure */
    });
    p.stdin.end(o.prompt); // the prompt goes in on stdin: Windows caps a command line at 32K characters
    let buf = "",
      result: ClaudeResult | null = null,
      err = "";
    p.stdout.setEncoding("utf8"); // decode across chunks: a multi-byte letter split between two chunks must not become U+FFFD
    p.stderr.setEncoding("utf8");
    p.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        try {
          const m = JSON.parse(line);
          if (m.type === "result") result = m;
          else if (m.type === "assistant")
            for (const c of m.message?.content ?? []) {
              if (c.type === "text" && c.text.trim()) o.log?.(c.text.trim().slice(0, 400));
              if (c.type === "tool_use") audit?.observe(JSON.stringify(c.input));
              if (c.type === "tool_use")
                o.log?.(
                  `  · ${c.name} ${c.input?.file_path ? path.relative(o.cwd, String(c.input.file_path)) : String(c.input?.command ?? c.input?.query ?? "").slice(0, 120)}`,
                ); // project-relative: full paths drowned the file name
            }
        } catch {
          /* partial or non-JSON line */
        }
      }
    });
    p.stderr.on("data", (d) => {
      err += d;
    });
    p.on("error", (e) => reject(new Error("the claude command failed (is Claude Code installed?): " + e.message)));
    p.on("close", (code, signal) => {
      if (signal) return reject(new Error("Claude timed out or was interrupted."));
      if (!result && buf.trim()) {
        try {
          const m = JSON.parse(buf);
          if (m.type === "result") result = m;
        } catch {
          /* not JSON */
        }
      }
      if (result) {
        const u = result.usage;
        const ctx =
          Number(u?.input_tokens ?? 0) +
          Number(u?.cache_read_input_tokens ?? 0) +
          Number(u?.cache_creation_input_tokens ?? 0);
        measure(o, audit, {
          kind: "claude",
          units: Number(result.num_turns) || 1,
          ctx,
          cached: u?.cache_read_input_tokens,
          output: u?.output_tokens,
          usd: +Number(result.total_cost_usd || 0).toFixed(4),
        });
      }
      if (!result || result.is_error)
        return reject(new Error(`claude exit code ${code}: ${(result?.result ?? err).slice(0, 500)}`));
      resolve({ text: result.result ?? "", data: result.structured_output ?? null, session: result.session_id });
    });
  });
}

type CodexRequest = EffortContext &
  Pick<ClaudeOpts, "model" | "effort" | "log"> & {
    schemaFile?: string;
    persist?: boolean;
    cwd?: string;
  };

const readOnly = (o: CodexRequest) => o.tools !== undefined || o.jail === "reader";

function workRules(request: CodexRequest, references: string, tools: string) {
  const animation = request.jail === true;
  return request.tools === ""
    ? "Answer from the prompt alone. Do not use tools."
    : `Work only in the current project. Read only this project and app references named in the task under ${references}. ` +
        "Never read project.json, other projects, credentials, settings.local.json, .env files or databases. Do not modify instructions or tool configuration. " +
        (animation
          ? "Never read data/ or other projects. Only change scene files, narration.txt and edit/request.json. " +
            "Never change scene/index.html, scene/words.js, .claude/, CLAUDE.md or AGENTS.md anywhere. The app, kit/ and styles/ are read-only. "
          : "") +
        tools;
}

export function codexArgs(s: Settings, images: string[], request: CodexRequest = {}) {
  const defaults = agentSettings(s).codex;
  const model = CODEX_MODELS.find((m) => m === (request.model ?? defaults.animationModel)) ?? CODEX_MODELS[0];
  const effort = resolvedEffort(
    "codex",
    request.effort ?? defaults[`${request.role ?? "animation"}Effort`],
    request,
    images.length,
  );
  const web = request.tools !== "" && (request.jail === "writer" || request.jail === "reader");
  const animation = request.jail === true;
  if (animation && !request.cwd) throw new Error("Codex animation permissions require a project folder.");
  const references = animation ? path.resolve(request.cwd!, "../..") : ROOT;
  const sandbox = [
    "--sandbox",
    readOnly(request) ? "read-only" : "workspace-write",
    "-c",
    "sandbox_workspace_write.network_access=false",
    "-c",
    "sandbox_workspace_write.writable_roots=[]",
    "-c",
    "sandbox_workspace_write.exclude_tmpdir_env_var=true",
    "-c",
    "sandbox_workspace_write.exclude_slash_tmp=true",
  ];
  const instructions = workRules(
    request,
    references,
    "Use view_image for image references described as Read. " +
      (request.jail === "writer"
        ? "Use the shell only for reading files and running the supplied Python gate.py checks."
        : "Use the shell only for reading files."),
  );
  request.log?.(`Codex ${model} · effort ${effort}`);
  return [
    "exec",
    ...(!request.persist ? ["--ephemeral"] : []),
    "--json",
    "--ignore-user-config",
    "--ignore-rules",
    "--skip-git-repo-check",
    ...sandbox,
    "-c",
    "approval_policy=never",
    "-c",
    web ? "web_search=live" : "web_search=disabled",
    "-c",
    "mcp_servers={}",
    "-c",
    "plugins={}",
    "--disable",
    "plugins",
    "--disable",
    "hooks",
    "-c",
    "shell_environment_policy.inherit=core",
    "-c",
    "project_doc_max_bytes=0",
    "-c",
    `developer_instructions=${JSON.stringify(instructions)}`,
    ...(request.tools === "" ? ["--disable", "shell_tool"] : []),
    "-m",
    model,
    "-c",
    `model_reasoning_effort=${effort}`,
    ...(request.schemaFile ? ["--output-schema", request.schemaFile] : []),
    ...images.flatMap((f) => ["-i", f]),
    "-",
  ];
}

// Only surface progress and the final reply. Command output can contain private file contents.
export function codexEvent(line: string) {
  let e;
  try {
    e = JSON.parse(line);
  } catch {
    return {};
  }
  if (e?.type === "thread.started" && typeof e.thread_id === "string") return { session: e.thread_id };
  if (e?.type === "turn.completed") {
    const u = e.usage;
    const ctx = Number(u?.input_tokens || 0); // includes cached input
    return { ctx, cached: u?.cached_input_tokens as number | undefined, tokens: ctx + Number(u?.output_tokens || 0) };
  }
  if (e?.type === "turn.failed") return { failed: true };
  if (e?.type === "item.completed" && e.item?.type === "agent_message") return { text: String(e.item.text ?? "") };
  if (e?.type === "item.started")
    return {
      progress:
        e.item?.type === "file_change"
          ? "Editing files"
          : e.item?.type === "command_execution"
            ? "Running a command"
            : "Working",
    };
  return {};
}

type CodexOpts = ClaudeOpts & CodexRequest;

async function codex(o: CodexOpts, settings: Settings, audit?: Audit) {
  const id = projectOfDir(o.cwd);
  if (!readOnly(o) && (!id || dir(id) !== o.cwd || fs.lstatSync(o.cwd).isSymbolicLink()))
    throw new Error("Codex requires a project folder.");
  // A blind judge must not inherit the project's instructions or other judges' files.
  const temp = o.schema || o.tools === "" ? fs.mkdtempSync(path.join(os.tmpdir(), "animation-codex-")) : undefined;
  try {
    const schemaFile = o.schema && temp ? path.join(temp, "response.json") : undefined;
    if (schemaFile && o.schema) writeJSON(schemaFile, codexSchema(o.schema));
    const workspace = audit?.workspace;
    const cwd = workspace?.cwd ?? (o.tools === "" ? temp! : o.cwd);
    const args = codexArgs(settings, workspace?.images ?? o.images ?? [], { ...o, cwd, schemaFile });
    const prompt = workspace ? o.prompt.replaceAll(ROOT, () => workspace.root) : o.prompt;
    const result = await runCodex({ ...o, prompt }, args, cwd, audit);
    return { ...result, data: o.schema ? parseCodexData(result.text, o.schema) : null };
  } finally {
    if (temp) fs.rmSync(temp, { recursive: true, force: true });
  }
}

function runCodex(
  o: CodexOpts,
  args: string[],
  cwd: string,
  audit?: Audit,
): Promise<{ text: string; session: string }> {
  return new Promise((resolve, reject) => {
    const limit = o.timeout ?? 10 * 60_000,
      started = Date.now();
    const p = trackAgent(spawn(findCli("codex"), args, { cwd, timeout: limit }), "codex");
    let session = "",
      units = 0,
      ctx = 0,
      completed = false;
    let text = "",
      failed = false,
      cached: number | undefined = 0;
    const lines = createInterface({ input: p.stdout });
    lines.on("line", (line) => {
      audit?.observe(line);
      const event = codexEvent(line);
      if (event.session) session = event.session;
      if (event.progress) o.log?.(event.progress);
      if (event.text) {
        text = event.text;
        if (!o.schema) o.log?.(text.slice(0, 200));
      }
      if (event.failed) failed = true;
      if (event.tokens !== undefined && Number.isSafeInteger(event.tokens) && event.tokens >= 0) {
        completed = true;
        units += event.tokens;
        ctx += event.ctx;
        cached = event.cached == null || cached == null ? undefined : cached + event.cached;
      }
    });
    if (audit) createInterface({ input: p.stderr }).on("line", audit.observe);
    else p.stderr.resume();
    p.on("error", () => reject(new Error("Could not start Codex. Check the Codex CLI installation.")));
    p.stdin.on("error", () => {
      /* close reports the command failure */
    });
    p.on("close", (code, signal) => {
      if (completed) measure(o, audit, { kind: "codex", units, ctx, cached, output: units - ctx, usd: 0 });
      if (signal || Date.now() - started >= limit - 1000)
        return reject(new Error(`Codex timed out after ${Math.round(limit / 60_000)} min or was interrupted.`));
      if (code || failed || (!text && !o.schema))
        return reject(new Error(`Codex failed (exit ${code}). Check CLI sign-in and model access.`));
      resolve({ text, session });
    });
    p.stdin.end(o.prompt);
  });
}

// ---- agy -p (Google's Antigravity CLI, Gemini models)
export function geminiArgs(s: Settings, o: CodexRequest & { schema?: object }) {
  const defaults = agentSettings(s).gemini;
  const model = o.model ?? defaults.animationModel;
  const effort = resolvedEffort("gemini", o.effort ?? defaults[`${o.role ?? "animation"}Effort`], o);
  const web = o.tools !== "" && (o.jail === "writer" || o.jail === "reader");
  const root = o.jail === true ? path.resolve(o.cwd!, "../..") : ROOT;
  // agy has no flag that turns tools off, so rules do it: deny wins over ask and allow, and a headless run refuses
  // whatever would ask and ends the turn there, so everything unwanted is denied outright. gate.py is no exception
  // (no allow rule beats a deny): the app runs the gate itself after the writer. Files in the working folder need no
  // rule. accept-edits, because auto also reads elsewhere.
  const permissions = {
    allow: [
      ...(o.jail === true
        ? ["kit", "styles"].map((d) => `read_file(${path.join(root, d)})`)
        : o.jail
          ? [`read_file(${STORY})`]
          : []),
      ...(web ? ["read_url(*)"] : []),
    ],
    deny: [
      "mcp(*)",
      "execute_url(*)",
      "download_url(*)",
      "command(*)",
      ...(web ? [] : ["read_url(*)"]),
      ...(readOnly(o) ? ["write_file(*)"] : []),
      ...(o.tools === "" ? ["read_file(*)"] : []),
      ...(o.jail === true ? [`read_file(${os.homedir()})`] : []), // the staged copy is outside the home folder
      ...["settings.local.json", ".env", ".env.local", "data"].map((name) => `read_file(${path.join(ROOT, name)})`),
    ],
  };
  o.log?.(`${agents.gemini} ${model} · effort ${effort}`);
  return [
    "--no-server",
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--disable-slash-commands",
    "--mode",
    "accept-edits",
    "--settings",
    JSON.stringify({ permissions }),
    "--model",
    model,
    "--effort",
    effort,
    ...(o.schema ? ["--json-schema", JSON.stringify(o.schema)] : []),
  ];
}

async function gemini(o: CodexOpts, settings: Settings, audit?: Audit): Promise<RawResult> {
  const id = projectOfDir(o.cwd);
  if (!readOnly(o) && (!id || dir(id) !== o.cwd || fs.lstatSync(o.cwd).isSymbolicLink()))
    throw new Error("Antigravity requires a project folder.");
  // As with Codex, a call without tools runs in an empty folder.
  const temp = o.tools === "" ? fs.mkdtempSync(path.join(os.tmpdir(), "animation-gemini-")) : undefined;
  const workspace = audit?.workspace,
    cwd = workspace?.cwd ?? temp ?? o.cwd;
  const rules = workRules(
    o,
    o.jail === true ? path.resolve(cwd, "../..") : ROOT,
    "Use read_file for image references described as Read. " +
      "The shell is blocked, so use the file tools. Skip any gate.py check the task asks for: the app runs it afterwards.",
  );
  const prompt =
    rules +
    (temp
      ? ""
      : ` The current project is ${cwd}. File tools need absolute paths, so put that in front of every relative path.`) +
    "\n\n" +
    (workspace ? o.prompt.replaceAll(ROOT, () => workspace.root) : o.prompt);
  try {
    return await new Promise((resolve, reject) => {
      const limit = o.timeout ?? 10 * 60_000,
        started = Date.now();
      const p = trackAgent(spawn(findCli("agy"), geminiArgs(settings, { ...o, cwd }), { cwd, timeout: limit }), "agy");
      let result: GeminiResult | undefined;
      const lines = createInterface({ input: p.stdout });
      lines.on("line", (line) => {
        let e;
        try {
          e = JSON.parse(line);
        } catch {
          return;
        }
        if (e.event === "result") result = e.result;
        const step = e.event === "step_update" ? e.step_update : undefined;
        if (step?.step_type !== "tool") return;
        // Paths and commands only: tool output and file contents may mention a private name.
        const values = Object.values(step.tool_info?.parameters ?? {}).filter(
          (v) => typeof v === "string" && !v.includes("\n"),
        );
        audit?.observe(JSON.stringify(values));
        if (step.state === "ACTIVE") o.log?.(`  · ${step.tool_name ?? step.tool_info?.name ?? "tool"}`);
      });
      p.stderr.resume(); // may contain a sign-in link
      p.on("error", () =>
        reject(new Error("Could not start Antigravity. Install the Google Antigravity CLI (agy) and check Settings.")),
      );
      p.stdin.on("error", () => {
        /* close reports the command failure */
      });
      p.on("close", (code, signal) => {
        // agy counts cached input apart from input_tokens, and thinking inside output_tokens.
        const u = result?.usage,
          ctx = Number(u?.input_tokens || 0) + Number(u?.cache_read_tokens || 0),
          output = Number(u?.output_tokens || 0);
        if (ctx + output)
          measure(o, audit, { kind: "gemini", units: ctx + output, ctx, cached: u?.cache_read_tokens, output, usd: 0 });
        if (signal || Date.now() - started >= limit - 1000)
          return reject(new Error(`Antigravity timed out after ${Math.round(limit / 60_000)} min or was interrupted.`));
        // it links the files it changed to the staged copy, which is gone by now: keep the name only
        const text = String(result?.response ?? "").replace(/\[([^\]]+)\]\(file:[^)]*\)/g, "$1");
        if (code || result?.status !== "SUCCESS" || (o.schema ? !result.structured_output : !text.trim())) {
          const refused = (result?.denied_actions ?? []).map((d) => d.action).join(", ");
          const reason =
            String(result?.error ?? "").slice(0, 300) ||
            (refused && `It stopped after asking for something the app does not allow: ${refused}.`);
          return reject(
            new Error(
              `Antigravity failed (exit ${code}). ${reason || "Check the agy sign-in and model access in Settings."}`,
            ),
          );
        }
        if (!o.schema) o.log?.(text.slice(0, 200));
        resolve({ text, data: result.structured_output ?? null, session: result.conversation_id });
      });
      p.stdin.end(JSON.stringify({ event: "user", message: { content: prompt } }) + "\n");
    });
  } finally {
    if (temp) fs.rmSync(temp, { recursive: true, force: true });
  }
}

type AgentCall = Omit<ClaudeOpts, "role" | "sessionId"> & {
  what: string;
  agent?: Agent;
  styleFolder?: string;
  skipped?: Set<string>;
};

/** T: the shape o.schema asks for. The CLIs check their answer against the schema; null when there was none. */
export async function agentCall<T = unknown>(role: "script" | "animation", o: AgentCall) {
  const settings = getSettings(),
    agent = o.agent ?? defaultAgent(settings);
  const model = o.model ?? agentSettings(settings)[agent][`${role}Model`];
  const persist = role === "animation" && o.what === "scene:build";
  const sessionId = agent === "claude" ? randomUUID() : undefined;
  // Codex receives verified attachments on the command line. Claude and Antigravity need a Read per path.
  const images = o.images?.length
    ? agent === "codex"
      ? "The listed images are attached in order. Inspect them here, without opening them again.\n"
      : `Read each image once: ${o.images.join(", ")}.\n`
    : "";
  const options = { ...o, role, model, prompt: images + o.prompt };
  const invoke = (log = o.log, audit?: Audit) =>
    agent === "claude"
      ? claude({ ...options, log, sessionId }, settings, audit)
      : (agent === "gemini" ? gemini : codex)({ ...options, log, persist }, settings, audit);
  async function guarded() {
    const logs: string[] = [],
      spends: (() => void)[] = [];
    try {
      const result = await verifyCodexRun(
        ROOT,
        o.cwd,
        o.images ?? [],
        o.log,
        (observe, workspace) =>
          invoke((line) => logs.push(line), { observe, workspace, log: o.log, spend: (write) => spends.push(write) }),
        { agent, style: o.styleFolder, skipped: o.skipped },
      );
      for (const line of logs) o.log?.(line);
      return result;
    } finally {
      for (const write of spends) write();
    }
  }
  checkStopped();
  const result = await (o.jail === true ? guarded() : invoke()).catch((error) => {
    checkStopped(); // not the agent's fault: say so
    throw error;
  });
  const id = sessionId ?? result.session;
  if (persist && !id) throw new Error(`${agents[agent]} did not return a session ID.`);
  return { text: result.text, data: result.data as T | null, session: { agent, id } };
}

/** the project an agent call / job belongs to, from its working folder (null outside projects/) */
export function projectOfDir(cwd: string) {
  const rel = path.relative(PROJECTS, cwd);
  return !rel || rel.startsWith("..") || path.isAbsolute(rel) ? null : rel.split(path.sep)[0];
}
