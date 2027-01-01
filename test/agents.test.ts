import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { agentSettings, chatDefaults, type AgentSettings } from "../src/lib/agents/chat";

const original = process.cwd(),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agent-tests-"));
const app = path.join(tmp, "app");
fs.mkdirSync(path.join(app, "story"), { recursive: true });
for (const file of [
  "methods.json",
  "prompts.md",
  "PROCESS.md",
  "patterns.md",
  "craft-rules.md",
  "gate.py",
  "rank.py",
  "flags.py",
])
  fs.copyFileSync(path.join(original, "story", file), path.join(app, "story", file));
process.chdir(app);
const { agentCall } = await import("../src/lib/agents/agents");
const { dir, getProject, getSettings, saveProject, saveSettings, spendsOf, ROOT } =
  await import("../src/lib/core/server");
const { PUT } = await import("../src/app/api/settings/route");
const id = "agent-test-" + randomUUID(),
  cwd = dir(id);
fs.mkdirSync(cwd);
after(() => {
  process.chdir(original);
  fs.rmSync(tmp, { recursive: true, force: true });
});

// The test runner isolates each test file. Only these executables are on PATH,
// and findCli's preferred local installation also points to the fake home.
const bin = path.join(tmp, ".local", "bin"),
  trace = path.join(tmp, "calls.jsonl");
fs.mkdirSync(bin, { recursive: true });
const python = execFileSync("which", ["python3"], { encoding: "utf8" }).trim();
Object.assign(process.env, {
  APP_SETTINGS: path.join(tmp, "settings.json"),
  APP_DB: path.join(tmp, "test.db"),
  HOME: tmp,
  USERPROFILE: tmp,
  PATH: bin,
  TRACE: trace,
});
fs.writeFileSync(
  path.join(bin, "python3"),
  `#!${process.execPath}
const fs = require("node:fs");
if (process.argv[2].endsWith("gate.py")) {
  const scenario = fs.readFileSync("scenario", "utf8");
  if (scenario === "missing-list") {
    console.error("FileNotFoundError: english_10k.txt");
    process.exit(1);
  }
  if (scenario === "cycle" && !fs.existsSync("repaired")) console.log("FAIL | english | uncommon word: farther\\nGATE CLOSED");
  else if (scenario === "cycle" && fs.readFileSync("repaired", "utf8") === "yes") console.log("FAIL | words | 65 words\\nGATE CLOSED");
  else if (scenario === "repair" && !fs.existsSync("repaired"))
    console.log("PASS | words | short\\nFAIL | facts | beat 0 cites nothing\\nWARN | replay | missing\\nGATE CLOSED");
  else console.log(scenario === "warning" ? "WARN | replay | missing\\nGATE OPEN" : "GATE OPEN: 0 failed, 0 warnings");
} else require("node:child_process").execFileSync(${JSON.stringify(python)}, process.argv.slice(2), {stdio:"inherit"});
`,
  { mode: 0o700 },
);
for (const agent of ["claude", "codex"]) {
  fs.writeFileSync(
    path.join(bin, agent),
    `#!${process.execPath}
const fs = require("node:fs");
const args = process.argv.slice(2);
if (args[0] === "--version") { console.log("${agent} 1.2.3"); process.exit(0); }
if (args.join(" ") === "auth status --json") { console.log('{"loggedIn":true,"email":"hidden"}'); process.exit(0); }
if (args.join(" ") === "login status") { console.error("Logged in using ChatGPT"); process.exit(0); }
const prompt = fs.readFileSync(0, "utf8");
const schema = args.includes("--output-schema") ? JSON.parse(fs.readFileSync(args[args.indexOf("--output-schema")+1], "utf8")) :
  args.includes("--json-schema") ? JSON.parse(args[args.indexOf("--json-schema")+1]) : null;
fs.appendFileSync(process.env.TRACE, JSON.stringify({agent:"${agent}", args, prompt, schema, cwd:process.cwd()}) + "\\n");
const emit = e => console.log(JSON.stringify(e));
if (prompt === "runtime" || prompt.includes("Their request: runtime")) fs.writeFileSync("scene/index.html", "changed");
if (prompt.includes("Their request: Repaint the clock:")) {
  fs.writeFileSync("scene/shotplan.js", "repainted");
  fs.writeFileSync("edit/request.json", JSON.stringify({
    sfx: prompt.includes("stop sound") ? "elevenlabs" : "procedural", mode: "replace",
    voice: prompt.includes("stop voice") ? "all" : undefined,
    notes: prompt.includes("no match") ? "owl hoot" : "click",
  }));
}
if (prompt === "notes" || prompt.includes("Their request: hands")) {
  fs.writeFileSync("scene/shotplan.js", prompt.includes("broken") ? "broken" : "hands");
  fs.writeFileSync("scene/hands.md", "notes");
}
if (prompt === "library") {
  emit({type:"item.completed",item:{type:"command_execution",command:"/bin/zsh -lc 'ls ../../three/build'"}});
  fs.writeFileSync("scene/shotplan.js", "library");
}
if (prompt === "protected") {
  fs.writeFileSync("scene/shotplan.js", "protected edit");
  fs.writeFileSync("scene/index.html", "changed");
  fs.writeFileSync("scene/words.js", "changed");
  fs.writeFileSync("AGENTS.md", "instructions");
}
if (prompt === "touch") fs.utimesSync("scene/index.html", 1, 1);
if (prompt === "replace") {
  fs.rmSync("scene", { recursive: true });
  fs.symlinkSync("../../kit", "scene");
}
if (prompt.includes("Temporary reviewed helpers")) {
  const example = fs.readdirSync(".").find(name => name.startsWith("examples-"));
  if (!example || fs.readdirSync(example).join() !== "fonts.js" || !prompt.includes(example + "/fonts.js")) process.exit(2);
  const source = fs.readFileSync(example + "/fonts.js", "utf8");
  if (!source.includes("ReviewedFace") || source.includes("SecretSet")) process.exit(2);
  if ("${agent}" === "codex" && (fs.existsSync("project.json") || fs.readdirSync("..").length !== 1)) process.exit(2);
  if ("${agent}" === "claude" && !args.some(arg => arg.includes("/project.json)") && arg.includes("/example/**)"))) process.exit(2);
  if (prompt.includes("Mock failure")) process.exit(3);
}
if (prompt.startsWith("You are a three.js animator")) fs.writeFileSync("scene/shotplan.js", "export const plan = {};");
if (prompt === "allowed") fs.writeFileSync("scene/shotplan.js", "blue");
if (prompt === "outside") fs.writeFileSync("../stray.js", "stray");
if (prompt === "kit") {
  fs.chmodSync("../../kit/stage.js", 0o600);
  fs.writeFileSync("../../kit/stage.js", "changed");
}
if (prompt === "mixed") {
  fs.writeFileSync("scene/shotplan.js", "green");
  fs.writeFileSync("scene/index.html", "changed");
  fs.writeFileSync("scene/payload.txt", "unexpected");
  emit({type:"item.completed",item:{type:"command_execution",command:"cat ../../settings.local.json"}});
}
if (prompt.endsWith("inspect")) {
  if (fs.readdirSync("../..").sort().join() !== "kit,projects,styles" ||
      fs.readdirSync("..").join() !== "jail-test" || fs.readdirSync("../../styles").join() !== "paper" ||
      fs.readFileSync(args[args.indexOf("-i")+1], "utf8") !== "image") process.exit(2);
  for (const f of ["../../kit/stage.js", "../../styles/paper/sample.js"]) {
    if ((fs.statSync(f).mode & 0o222) || fs.readFileSync(f, "utf8") !== "original") process.exit(2);
  }
}
if (prompt === "remove") fs.unlinkSync("scene/shotplan.js");
if (prompt === "read") emit({type:"item.completed",item:{type:"command_execution",command:"cat ../../settings.local.json"}});
if (prompt === "stderr") process.stderr.write("open ../../data/example.db");
if (prompt === "multiple") {
  fs.unlinkSync("scene/words.js");
  fs.writeFileSync("scene/AGENTS.md", "no");
  fs.mkdirSync(".claude");
  fs.writeFileSync(".claude/hooks.json", "no");
  fs.writeFileSync("project.json", "no");
  fs.writeFileSync("../../lib/example.ts", "no");
  process.exit(1);
}
if (prompt === "link") fs.symlinkSync("../../kit/stage.js", "scene/link.js");
if (prompt === "outputs") {
  fs.writeFileSync("edit/request.json", "{}");
  fs.writeFileSync("narration.txt", "Updated");
}
const ctx = prompt.startsWith("ctx ") ? Number(prompt.slice(4)) : 10;
const scenario = fs.existsSync("scenario") ? fs.readFileSync("scenario", "utf8") : "";
if (scenario === "fail-notes" && prompt.startsWith("You are a three.js animator")) {
  fs.writeFileSync("scene/shotplan.js", "new plan");
  fs.writeFileSync("scene/hands.md", "notes");
}
const script = {format:"short", method:"standard", loop:"back", beats:[
  {role:"hook", text:"A clock ticks.", visual:"Clock", facts:["F1"]},
  {role:"payoff", text:"Unrelated sentence.", visual:"Clock again", facts:["F1"]},
]};
const write = (name, value) => fs.writeFileSync("story_panel/" + name + ".json", JSON.stringify(value));
const items = n => Array.from({length:n}, (_, i) => "Choice " + i);
if (scenario && (prompt.includes("Research primary sources") || prompt.includes("You research facts"))) {
  fs.writeFileSync("FACTS.md", "| # | Claim | Source | Value | Confidence |\\n|---|---|---|---|---|\\n| F1 | Clock | " + (scenario === "wrong" ? "Disputed source" : "Source") + " | " +
    (scenario === "about" ? "about 2" : "2") + " | " + (["medium", "wrong"].includes(scenario) ? "Medium" : "High") +
    " |\\n| F2 | Unused | Source | about 1 | Medium |");
  write("methods", [{id:"standard"}]);
}
if (prompt.includes("Write six frames")) {
  write("frames", scenario === "replace" ? items(7).map(s => "Rejected " + s) : items(7));
  write("frames_full", items(7).map(() => ({method:"standard"})));
}
if (prompt.includes("Too few survived diagnosis")) write("frames", items(7));
if (prompt.includes("Write ten hooks")) write("hooks", items(10));
if (prompt.includes("Combine compatible finalists")) write("openings", items(6));
if (prompt.includes("Write the full script")) write(prompt.includes("Use opening index") ? "script_o0" : "script", script);
if (prompt.includes("Write 2-3 full variants")) {
  write("full", items(2)); write("script_v1", script); write("script_v2", script);
}
if (prompt.includes("fix these failures only")) fs.appendFileSync("repaired", "yes");
const flags = n => items(n).map((_, i) => ({flags:i === 0 ? ["boring"] : [], note:""}));
const reject = prompt.includes("Rejected Choice") && (prompt.includes("sceptic") || prompt.includes("domain expert"));
const frames = reject ? items(7).map((_, i) => ({flags:[i % 2 ? "no_event" : "not_relatable"], note:""})) : flags(7);
const data = schema?.properties?.effects ? {effects:[{
  t:0, name:prompt.includes("owl hoot") ? "owl hoot" : "click", seconds:1, queries:[], prompt:"sound"
}]} : schema?.properties?.style ? {style:"Mock",setting:"Room",story:"Open"} : schema?.properties?.beats ? script : schema?.properties?.hooks ? {hooks:flags(10),frames} :
  schema?.properties?.votes && prompt.startsWith("You are a typical viewer") ? {votes:[]} : null;
if ("${agent}" === "claude") {
  emit({type:"result", result:prompt.includes("Inspect every tile") ? "LOOKS GOOD" : prompt.startsWith("Use the supplied script") && scenario === "wrong" ? "wrong" : "ok", structured_output:data, session_id:"claude-thread", total_cost_usd:0.02,
    usage:{input_tokens:ctx-5,cache_creation_input_tokens:2,cache_read_input_tokens:3,output_tokens:7}});
} else {
  emit({type:"thread.started", thread_id:prompt.startsWith("You are a three.js animator") ? "scene-thread" : "codex-thread"});
  let text = data ? JSON.stringify(data) : schema && prompt === "ok" ? "{}" : prompt;
  if (schema?.properties?.ideas) text = JSON.stringify({ideas:items(10)});
  if (schema?.properties?.topics) text = JSON.stringify({topics:["How does a clock work?"]});
  if (prompt.startsWith("Use the supplied script")) text = prompt.includes("Disputed source") ? "wrong" : "supported";
  if (prompt.includes("Inspect every tile")) {
    if (scenario === "fail-notes" || scenario === "fail-review" || scenario === "fail-second" && prompt.includes("review/round-2/")) process.exit(3);
    if (scenario === "changes" || scenario === "fail-second") {
      fs.writeFileSync("scene/lighting.js", "export const light = 2;");
      text = "Fixed the lighting.";
    } else text = "LOOKS GOOD";
  }
  emit({type:"item.completed",item:{type:"agent_message",text}});
  emit({type:"turn.completed", usage:{input_tokens:ctx,cached_input_tokens:4,output_tokens:2}});
}
`,
    { mode: 0o700 },
  );
}
const installed = path.join(tmp, "standalone", "bin", "codex");
fs.mkdirSync(path.dirname(installed), { recursive: true });
fs.renameSync(path.join(bin, "codex"), installed);
fs.symlinkSync(installed, path.join(bin, "codex"));
type Call = { agent: string; args: string[]; prompt: string; schema: any; cwd: string };
const calls = (): Call[] =>
  fs
    .readFileSync(trace, "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
const last = () => calls().at(-1)!;
const put = (body: object) =>
  PUT(new Request("http://localhost/api/settings", { method: "PUT", body: JSON.stringify(body) }));
const agents: AgentSettings = {
  claude: {
    scriptModel: "claude-sonnet-5-6",
    scriptEffort: "auto",
    animationModel: "claude-opus-5-6",
    animationEffort: "max",
    referenceEffort: "low",
  },
  codex: {
    scriptModel: "gpt-6.2-sol",
    scriptEffort: "high",
    animationModel: "gpt-6.2-astra",
    animationEffort: "low",
    referenceEffort: "low",
  },
  gemini: {
    scriptModel: "gemini-helium",
    scriptEffort: "auto",
    animationModel: "gemini-4-neon",
    animationEffort: "auto",
    referenceEffort: "low",
  },
};

test("settings accept only the three sound sources", async () => {
  for (const soundSource of ["procedural", "free", "elevenlabs"]) {
    assert.equal((await put({ soundSource })).status, 200);
    assert.equal(getSettings().soundSource, soundSource);
  }
  for (const soundSource of ["auto", "unknown", "", null, 1, ["free"], {}])
    assert.equal((await put({ soundSource })).status, 400);
  assert.equal(getSettings().soundSource, "elevenlabs");
});

test("legacy settings migrate independently and partial saves keep the other choices", async () => {
  saveSettings({
    claudeModel: agents.claude.animationModel,
    scriptModel: agents.claude.scriptModel,
    claudeEffort: "max",
    codexModel: agents.codex.scriptModel,
    codexEffort: "high",
  });
  const old = agentSettings(getSettings());
  assert.deepEqual(old.claude, agents.claude);
  assert.deepEqual(old.codex, { ...agents.codex, animationModel: agents.codex.scriptModel, animationEffort: "high" });
  assert.equal(agentSettings({ codexEffort: "auto" }).codex.scriptEffort, "auto");
  const renamed = agentSettings({
    claudeModel: "claude-sonnet-5-5",
    agents: { claude: { scriptModel: "claude-opus-5-5" } },
  }).claude;
  assert.deepEqual([renamed.animationModel, renamed.scriptModel], ["claude-sonnet-5-6", "claude-opus-5-6"]);
  assert.equal(
    (
      await put({
        defaultAgent: "codex",
        agents: { codex: { animationModel: agents.codex.animationModel, animationEffort: "low" } },
      })
    ).status,
    200,
  );
  assert.deepEqual(getSettings().agents, agents);
  assert.equal(chatDefaults(getSettings()).models.codex, agents.codex.animationModel);
  assert.equal((await put({ agents: { codex: { referenceEffort: "high" } } })).status, 200);
  assert.deepEqual(getSettings().agents, { ...agents, codex: { ...agents.codex, referenceEffort: "high" } });
  assert.equal((await put({ claudeModel: "claude-haiku-5-5" })).status, 200);
  assert.equal(getSettings().agents?.claude?.animationModel, "claude-haiku-5-5");
});

test("settings reject unknown agents, models, role keys and efforts before saving", async () => {
  const before = getSettings();
  for (const body of [
    { reviewRounds: 3 },
    { reviewRounds: "1" },
    { codexModel: "unknown" },
    { claudeEffort: "default" },
    { scriptModel: 1 },
    { codexEffort: "default" },
    ...[
      { other: {} },
      { claude: { scriptEffort: "default" } },
      { codex: { scriptEffort: "default" } },
      { codex: { scriptEffort: "max" } },
      { codex: { animationEffort: null } },
      { codex: { referenceEffort: "auto" } },
      { codex: { referenceEffort: "max" } },
      { claude: { animationModel: "gpt-6.2-sol" } },
      { codex: { scriptModel: "unknown" } },
      { claude: { model: "bad" } },
      null,
      [],
    ].map((agents) => ({ agents })),
  ]) {
    assert.equal((await put(body)).status, 400);
  }
  assert.deepEqual(getSettings(), before);
});

test("default agent selects the model and effort for each role, with per-message overrides", async () => {
  for (const agent of ["claude", "codex"] as const) {
    saveSettings({ defaultAgent: agent, agents });
    for (const role of ["script", "animation"] as const) {
      await agentCall(role, { what: "helper:test", cwd, tools: "", prompt: "ok" });
      const { args, agent: ran } = last();
      assert.equal(ran, agent);
      assert.equal(args[args.indexOf(agent === "claude" ? "--model" : "-m") + 1], agents[agent][`${role}Model`]);
      const effort = agents[agent][`${role}Effort`];
      if (agent === "codex") assert.ok(args.includes(`model_reasoning_effort=${effort}`));
      else if (effort === "auto") assert.equal(args[args.indexOf("--effort") + 1], "medium");
      else assert.equal(args[args.indexOf("--effort") + 1], effort);
    }
  }
  await agentCall("animation", {
    what: "chat",
    cwd,
    agent: "claude",
    model: "claude-haiku-5-5",
    effort: "low",
    jail: true,
    prompt: "edit",
  });
  assert.equal(last().agent, "claude");
  assert.ok(last().args.includes("claude-haiku-5-5") && last().args.includes("low"));
});

test("legacy and empty efforts migrate to Auto and both roles accept Auto", async () => {
  for (const value of ["default", ""]) {
    const old = { scriptEffort: value, animationEffort: value };
    assert.deepEqual(agentSettings({ agents: { claude: old, codex: old } }), agentSettings({}));
    assert.deepEqual(agentSettings({ claudeEffort: value, codexEffort: value }), agentSettings({}));
  }
  const auto = { scriptEffort: "auto", animationEffort: "auto" };
  assert.equal((await put({ agents: { claude: auto, codex: auto } })).status, 200);
});

test("Auto sends and logs the effort for each generation step on both agents", async () => {
  for (const agent of ["claude", "codex"] as const) {
    saveSettings({ defaultAgent: agent });
    for (const [role, options, expected] of [
      ["animation", { jail: true }, "high"],
      ["animation", { tools: "", schema: { type: "object" } }, "low"],
      ["script", { jail: "writer" }, "high"],
      ["script", { tools: "", what: "script:writer:full" }, "high"],
      ["script", { jail: "writer", what: "script:hooks" }, "low"],
      ["script", { tools: "", what: "script:judge" }, "low"],
      ["script", { tools: "", what: "script:persona" }, "low"],
      ["script", { tools: "", what: "script:fresh-eyes" }, "low"],
      ["script", { tools: "", what: "script:factcheck" }, "medium"],
      ["script", { tools: "" }, "medium"],
      ["script", { jail: "reader" }, "medium"],
    ] as const) {
      const logs: string[] = [];
      await agentCall(role, { what: "helper:test", cwd, prompt: "ok", ...options, log: (line) => logs.push(line) });
      const { args } = last();
      if (agent === "codex") assert.ok(args.includes(`model_reasoning_effort=${expected}`));
      else assert.equal(args[args.indexOf("--effort") + 1], expected);
      assert.ok(logs.some((line) => line.endsWith("effort " + expected)));
    }
  }
});

test("Codex structured outputs work in parallel, validate nested data, account for usage and clean up", async () => {
  saveSettings({ defaultAgent: "codex" });
  const schema = {
    type: "object",
    required: ["votes"],
    properties: {
      votes: {
        type: "array",
        items: {
          type: "object",
          properties: { pair: { type: "integer" }, note: { type: "string" } },
          required: ["pair"],
        },
      },
    },
  };
  const ask = (prompt: string) => agentCall("script", { what: "script:judge", cwd, tools: "", schema, prompt });
  const count = spendsOf(id).length;
  const results = await Promise.all([1, 2, 3].map((pair) => ask(JSON.stringify({ votes: [{ pair, note: null }] }))));
  assert.deepEqual(
    results.map((r) => r.data),
    [1, 2, 3].map((pair) => ({ votes: [{ pair }] })),
  );
  const files = calls()
    .slice(-3)
    .map(({ args, schema }) => {
      assert.ok(args.includes("read-only") && args.includes("shell_tool") && args.includes("web_search=disabled"));
      assert.equal(schema.additionalProperties, false);
      assert.equal(schema.properties.votes.items.additionalProperties, false);
      assert.deepEqual(schema.properties.votes.items.required, ["pair", "note"]);
      return args[args.indexOf("--output-schema") + 1];
    });
  assert.equal(new Set(files).size, 3);
  assert.ok(files.every((f) => !fs.existsSync(f)));
  assert.deepEqual(
    spendsOf(id)
      .slice(count)
      .map((s) => [s.kind, s.units]),
    Array(3).fill(["codex", 12]),
  );
  for (const invalid of ["broken", "{}", '{"votes":[{"pair":"bad"}]}']) {
    await assert.rejects(ask(invalid), /Invalid Codex structured output/);
    const { args } = last();
    assert.ok(!fs.existsSync(args[args.indexOf("--output-schema") + 1]));
  }
});

test("only scene builds persist, writer and reader keep distinct sandbox and web policies", async () => {
  saveSettings({ defaultAgent: "codex", agents });
  const opts = { what: "script:facts", cwd, jail: "writer" as const, prompt: "write" };
  await agentCall("script", opts);
  assert.equal(last().cwd, fs.realpathSync(cwd));
  assert.ok(last().args.includes("workspace-write") && last().args.includes("web_search=live"));
  assert.ok(
    last().args.includes("--ephemeral") && last().args.includes("sandbox_workspace_write.network_access=false"),
  );
  await agentCall("script", { ...opts, jail: "reader" });
  assert.ok(last().args.includes("read-only") && last().args.includes("web_search=live"));
  await assert.rejects(agentCall("script", { ...opts, cwd: ROOT }), /project folder/);
});

test("both agents log and book input including caches, with a warning above 150000", async () => {
  for (const agent of ["claude", "codex"] as const) {
    for (const ctx of [150000, 150001]) {
      const logs: string[] = [];
      await agentCall("script", {
        agent,
        cwd,
        what: "script:judge",
        tools: "",
        prompt: "ctx " + ctx,
        log: (s) => logs.push(s),
      });
      const spend = spendsOf(id).at(-1)!;
      assert.equal(spend.what, "script:judge");
      assert.equal(spend.ctx, ctx);
      assert.ok(logs.includes(`[tokens] script:judge: ctx ${ctx}`));
      assert.equal(spend.cached, agent === "claude" ? 3 : 4);
      assert.equal(spend.output, agent === "claude" ? 7 : 2);
      assert.equal(
        logs.some(
          (line) => line.includes(`Warning: script:judge used ${ctx} input tokens`) && line.includes("Project input:"),
        ),
        ctx > 150000,
      );
    }
  }
});

test("the project input budget counts previous jobs and agents once, independently per project", async () => {
  const { recordSpend } = await import("../src/lib/core/server");
  const project = "budget";
  fs.mkdirSync(dir(project));
  recordSpend(project, { kind: "claude", what: "scene:build", units: 5, ctx: 1_499_990, usd: 0 });
  const logs: string[] = [];
  const call = () =>
    agentCall("script", {
      cwd: dir(project),
      agent: "codex",
      what: "script:judge",
      tools: "",
      prompt: "ctx 10",
      log: (s) => logs.push(s),
    });
  await call();
  assert.ok(!logs.some((l) => l.includes("Warning")));
  await call();
  await call();
  const warnings = logs.filter((l) => l.includes("Warning"));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Project input: 1500010/);
});

async function storyRun(
  depth: "lite" | "fast" | "thorough",
  agent: "claude" | "codex",
  scenario = "clean",
  look?: import("../src/lib/styles/look").Look,
) {
  const { runStory } = await import("../src/lib/script/story");
  const id = depth + "-" + randomUUID(),
    cwd = dir(id),
    logs: string[] = [];
  fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(cwd, "scenario"), scenario);
  saveSettings({ defaultAgent: agent });
  const start = calls().length;
  await runStory(
    { id, created: "", title: "Clock", topic: "Clock", seconds: 25, style: "", depth, look },
    (s) => logs.push(s),
    () => {},
  );
  const story = calls().slice(start),
    spends = spendsOf(id);
  assert.equal(spends.length, story.length);
  assert.ok(story.every((c) => c.agent === agent && !c.args.includes("resume") && !c.args.includes("--resume")));
  assert.ok(story.every((c) => !c.prompt.includes("read it fully") && !c.prompt.includes("Calibration set")));
  if (agent === "codex") assert.ok(story.every((c) => c.args.includes("--ephemeral")));
  else {
    const ids = story.map((c) => c.args[c.args.indexOf("--session-id") + 1]);
    assert.equal(new Set(ids).size, story.length);
    assert.ok(story.every((c) => c.args.includes("--no-session-persistence")));
  }
  const read = (file: string) => JSON.parse(fs.readFileSync(path.join(cwd, "story_panel", file + ".json"), "utf8"));
  assert.match(fs.readFileSync(path.join(cwd, "narration.txt"), "utf8"), /A clock ticks/);
  return { story, read, logs, labels: spends.map((s) => s.what) };
}

test("fresh script calls per depth, both orders and caps with oversized input", async (t) => {
  // Previous Fast: facts/frames/hooks, six viewers, 6+4 judges, openings + 3 judges,
  // full script, fresh eyes + fact check, final writer.
  const previousFast = 3 + 6 + 6 + 4 + 1 + 3 + 1 + 2 + 1;
  const { SCRIPT_CALLS } = await import("../src/lib/script/story");
  const brand = await import("../src/lib/core/brand");
  brand.setBrandKit({ colors: [], about: "Clock dial readers" });
  t.after(() => brand.setBrandKit({ colors: [], about: "" }));
  for (const depth of ["lite", "fast", "thorough"] as const) {
    const { story, read, labels, logs } = await storyRun(depth, depth === "fast" ? "claude" : "codex");
    if (depth !== "lite")
      assert.match(story.find((c) => c.prompt.includes("Write ten hooks"))!.prompt, /Clock dial readers/);
    if (depth === "thorough")
      assert.match(story.find((c) => c.prompt.includes("Fix the issues in the review"))!.prompt, /Clock dial readers/);
    assert.equal(story.length, SCRIPT_CALLS[depth]);
    assert.ok(labels.includes("script:facts") && labels.includes("script:writer:full"));
    assert.equal(labels.includes("script:fresh-eyes"), depth === "thorough");
    assert.ok(!labels.includes("script:factcheck"));
    assert.ok(logs.includes("fact check skipped: every cited fact is High confidence and the gate has no warnings"));
    const full = story.find((c) =>
      c.prompt.includes(depth === "lite" ? "Methods as JSON specs" : "Write the full script"),
    )!;
    if (depth === "lite") {
      const rules = full.prompt.match(/RULES \(from the process[^]*?(?=\n\nMethods as JSON specs)/)?.[0];
      assert.ok(rules && rules.length <= 2916, "keep Lite rules within their original character count");
      assert.match(rules, /each "visual".*subject, physical action and reveal/);
      assert.ok(full.prompt.length < 20_000, "Lite with all methods and the clock facts");
      continue;
    }
    const drafts = [full];
    if (depth === "thorough") drafts.push(story.find((c) => c.prompt.includes("Write 2-3 full variants"))!);
    for (const { prompt } of drafts) {
      assert.match(prompt, /subject, physical action and reveal in each beat's existing/);
      assert.match(prompt, /Leave movement, lighting, camera and sound timing to the animator/);
    }
    assert.equal(labels.filter((w) => w === "script:persona").length, 4);
    if (depth === "fast") {
      assert.ok(story.length < previousFast);
      assert.ok(!labels.includes("script:writer:openings") && !labels.includes("script:writer:variants"));
      assert.equal(read("winners").frame.record.method, "standard");
      assert.ok(story.some((c) => c.prompt.includes("story_panel/winners.json")));
    }
    for (const [name, cap] of [
      ["hooks", 6],
      ["frames", 4],
      ["openings", 4],
    ] as const) {
      if (depth === "fast" && name === "openings") continue;
      const { items, batches } = read("t_" + name + "/batches");
      assert.equal(items.length, cap);
      if (name !== "openings") assert.ok(!items.includes("Choice 0"));
      const pairs = new Set(batches.flat().map(({ a, b }: { a: number; b: number }) => a + ":" + b));
      assert.equal(pairs.size, cap * (cap - 1));
    }
  }
});

test("cited uncertain or approximate rows and gate warnings trigger a fact check", async () => {
  for (const scenario of ["medium", "about", "warning"]) {
    const { labels } = await storyRun("lite", "codex", scenario);
    assert.deepEqual(labels, ["script:facts", "script:writer:full", "script:factcheck"]);
  }
});

test("two of four viewers can trigger one fresh replacement and another panel", async () => {
  const { story, labels } = await storyRun("fast", "claude", "replace");
  assert.equal(labels.filter((w) => w === "script:persona").length, 8);
  assert.equal(labels.filter((w) => w === "script:writer:replace").length, 1);
  assert.equal(story.length, 23);
});

test("a negative fact verdict triggers a fresh revision", async () => {
  const { labels } = await storyRun("fast", "codex", "wrong");
  assert.deepEqual(labels.slice(-2), ["script:factcheck", "script:writer:final-fixes"]);
});

test("a small Lite revision uses a single structured prompt and keeps the gate", async () => {
  for (const agent of ["codex", "claude"] as const) {
    const { labels, story, logs } = await storyRun("lite", agent, "wrong");
    assert.deepEqual(labels, ["script:facts", "script:writer:full", "script:factcheck", "script:writer:final-fixes"]);
    const revision = story.at(-1)!;
    assert.ok(revision.schema.properties.beats);
    assert.ok(revision.args.includes(agent === "codex" ? "shell_tool" : "--tools"));
    assert.match(revision.prompt, /FACTS.md[\s\S]*script.json[\s\S]*review.json/);
    assert.ok(logs.filter((line) => line.includes("GATE OPEN")).length >= 2);
    for (const [i, cap] of [1800, 20000, 4500, 3000].entries())
      assert.ok(story[i].prompt.length <= cap, labels[i] + " " + story[i].prompt.length);
  }
});

test("a missing gate dictionary cannot be reported as an open gate", async () => {
  await assert.rejects(storyRun("lite", "codex", "missing-list"), /English word list/);
});

test("a fresh length repair remembers the uncommon word removed by the last repair", async () => {
  const { story } = await storyRun("lite", "claude", "cycle");
  assert.match(story.at(-1)!.prompt, /65 words[\s\S]*earlier failures[\s\S]*farther/);
});

test("gate repairs send only failures and affected beat text", async () => {
  const { story, labels } = await storyRun("lite", "codex", "repair");
  assert.equal(labels.at(-1), "script:writer:gate-fix");
  const prompt = story.at(-1)!.prompt;
  assert.ok(prompt.length < 900);
  assert.match(prompt, /FAIL.*beat 0/);
  assert.match(prompt, /A clock ticks/);
  assert.doesNotMatch(prompt, /Unrelated sentence|PASS|WARN|GATE CLOSED/);
});

test("chat keeps the edited scene and the previous effects when optional sound fails", async (t) => {
  const { chromium } = await import("playwright");
  const { chatJob } = await import("../src/lib/projects/projectJobs");
  const { startStep } = await import("../src/lib/projects/steps");
  const { stopJob, writeJSON } = await import("../src/lib/core/server");
  t.mock.method(chromium, "launch", async () => ({
    async close() {},
    newPage: async () => ({
      route() {},
      on() {},
      once() {},
      async goto() {},
      async waitForFunction() {},
      evaluate: async (s: string) => (s === "window.FRAMES" ? 300 : null),
    }),
  }));
  const run = { agent: "claude" as const, model: agents.claude.animationModel, effort: "low" };
  for (const scenario of ["no match", "late error", "stop sound", "stop voice"]) {
    await t.test(scenario, async (sub) => {
      const id = "chat-" + randomUUID(),
        d = dir(id),
        scene = path.join(d, "scene/shotplan.js"),
        sounds = path.join(d, "audio/sfx");
      const sfx = [{ id: "fx1", t: 0, name: "tick", file: "01.wav", source: "procedural" as const }];
      const p = { id, title: "Clock", created: "", topic: "Clock", style: "", seconds: 10, sfx };
      saveProject(p);
      fs.mkdirSync(path.dirname(scene));
      fs.mkdirSync(sounds, { recursive: true });
      fs.mkdirSync(path.join(d, "edit"));
      fs.writeFileSync(scene, "original");
      fs.writeFileSync(path.join(sounds, "01.wav"), "original sound");
      fs.writeFileSync(path.join(d, "narration.txt"), "A clock ticks.");
      writeJSON(path.join(d, "words.json"), [{ word: "Clock", start: 0, end: 1 }]);
      saveSettings({ defaultAgent: run.agent, agents, elevenKey: "stub" });
      sub.mock.method(globalThis, "fetch", async (url: string) => {
        if (url.endsWith("/subscription")) return Response.json({ character_count: 10 });
        stopJob(id);
        throw new Error("Request cancelled");
      });
      const body = { text: "Repaint the clock: " + scenario };
      const job = startStep(id, "chat", (log, step) =>
        chatJob({
          id,
          p,
          body,
          base: "http://example.invalid",
          run,
          images: [],
          t: 0,
          step,
          log(line) {
            // Fail after replace has saved the new record and removed the old file.
            if (scenario === "late error" && line.endsWith("sound effects in")) throw new Error("Log unavailable");
            log(line);
          },
        }),
      );
      for (let i = 0; i < 500 && job.status === "running"; i++) await new Promise((r) => setTimeout(r, 20));
      const reply = JSON.parse(fs.readFileSync(path.join(d, "chat.json"), "utf8")).at(-1);
      assert.equal(reply.role, run.agent);
      if (scenario.startsWith("stop")) {
        assert.deepEqual([job.status, job.stopped], ["error", true]);
        assert.equal(reply.text, "ok");
        assert.equal(fs.readFileSync(scene, "utf8"), "original");
      } else {
        assert.equal(job.status, "done", job.error);
        assert.equal(fs.readFileSync(scene, "utf8"), "repainted");
        assert.equal(
          fs.readFileSync(path.join(d, "versions", String(reply.version), "shotplan.js"), "utf8"),
          "repainted",
        );
        assert.match(
          reply.text,
          scenario === "no match" ? /^ok\nNo matching sound effects/ : /^ok\nSound effects failed: Log unavailable/,
        );
      }
      assert.deepEqual(getProject(id)?.sfx, sfx);
      assert.deepEqual(fs.readdirSync(sounds), ["01.wav"]);
      assert.equal(fs.readFileSync(path.join(sounds, "01.wav"), "utf8"), "original sound");
    });
  }
});

test("a failed pace report keeps the completed voice timing", async () => {
  const { voiceJob } = await import("../src/lib/projects/projectJobs");
  const { startStep } = await import("../src/lib/projects/steps");
  const id = "voice-report",
    d = dir(id);
  const p = { id, created: "", title: "Clock", topic: "Clock", seconds: 10, style: "" };
  saveProject(p);
  saveSettings({});
  fs.mkdirSync(path.join(d, "story_panel"));
  fs.writeFileSync(path.join(d, "story_panel/script.json"), "{}");
  fs.writeFileSync(path.join(d, "scenario"), "missing-list");
  fs.writeFileSync(path.join(d, "narration.txt"), "A clock ticks.");
  const job = startStep(id, "voice", (log, step) => voiceJob({ id, p, body: {}, base: "", log, step }));
  for (let i = 0; i < 500 && job.status === "running"; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(job.status, "done", job.error);
  assert.equal(getProject(id)?.stage, "voice");
  assert.ok(fs.existsSync(path.join(d, "words.json")));
  assert.match(job.log.join("\n"), /English word list/);
});

test("card poster requests cannot write into a project during an agent turn", async (t) => {
  const { chromium } = await import("playwright"),
    { makePoster } = await import("../src/lib/scene/render");
  const folder = dir("busy-poster"),
    poster = path.join(folder, "poster.jpg");
  fs.mkdirSync(path.join(folder, "scene"), { recursive: true });
  fs.writeFileSync(path.join(folder, "scene/shotplan.js"), "");
  fs.writeFileSync(path.join(folder, "project.json"), '{"id":"busy-poster","style":""}');
  let launches = 0;
  t.mock.method(chromium, "launch", async () => {
    launches++;
    return {
      close() {},
      newPage: async () => ({
        route() {},
        once() {},
        async goto() {},
        async waitForFunction() {},
        async evaluate(s: unknown) {
          if (s === "window.FRAMES") return 30;
          if (String(s).includes("window.__edit.shot")) return "data:image/jpeg;base64,AA==";
          return null;
        },
      }),
    };
  });
  const ffmpeg = path.join(bin, "ffmpeg");
  fs.writeFileSync(
    ffmpeg,
    `#!${process.execPath}
if (!process.argv.includes("-version")) require("node:fs").writeFileSync(process.argv.at(-1), "resized");
`,
    { mode: 0o755 },
  );
  t.after(() => fs.rmSync(ffmpeg, { force: true }));
  await makePoster("busy-poster", "http://localhost", () => false);
  assert.equal(launches, 0);
  let checks = 0;
  await makePoster("busy-poster", "http://localhost", () => ++checks === 1);
  assert.equal(checks, 2);
  assert.equal(fs.existsSync(poster), false);
  await makePoster("busy-poster", "http://localhost", () => true);
  assert.equal(fs.readFileSync(poster, "utf8"), "resized");
});

test("a fresh poster bypasses a slow queued capture", async (t) => {
  const { chromium } = await import("playwright"),
    { makePoster } = await import("../src/lib/scene/render");
  for (const id of ["slow-poster", "fresh-poster"]) {
    fs.mkdirSync(path.join(dir(id), "scene"), { recursive: true });
    fs.writeFileSync(path.join(dir(id), "scene/shotplan.js"), "");
    fs.writeFileSync(path.join(dir(id), "project.json"), JSON.stringify({ id, style: "" }));
  }
  const file = path.join(dir("fresh-poster"), "poster.jpg");
  fs.writeFileSync(file, "cached");
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  t.mock.method(chromium, "launch", async () => ({
    close() {},
    async newPage() {
      await blocked;
      throw new Error("capture released");
    },
  }));
  const slow = assert.rejects(makePoster("slow-poster", "http://localhost"), /capture released/);
  try {
    assert.equal(
      await Promise.race([
        makePoster("fresh-poster", "http://localhost"),
        new Promise((resolve) => setImmediate(() => resolve("still queued"))),
      ]),
      file,
    );
  } finally {
    release();
    await slow;
  }
});

test("a scene module error releases the poster queue without waiting for readiness", async (t) => {
  const { chromium } = await import("playwright"),
    { makePoster } = await import("../src/lib/scene/render");
  const { EventEmitter } = await import("node:events");
  let closed = false;
  const page = Object.assign(new EventEmitter(), {
    route() {},
    async goto() {
      page.emit("pageerror", new Error("Missing scene dependency"));
    },
    async waitForFunction() {
      throw new Error("Unexpected timeout");
    },
  });
  t.mock.method(chromium, "launch", async () => ({
    close() {
      closed = true;
    },
    newPage: async () => page,
  }));
  const folder = dir("broken-poster");
  fs.mkdirSync(path.join(folder, "scene"), { recursive: true });
  fs.writeFileSync(path.join(folder, "scene/shotplan.js"), "");
  fs.writeFileSync(path.join(folder, "project.json"), '{"id":"broken-poster","style":""}');
  await assert.rejects(makePoster("broken-poster", "http://localhost"), /Missing scene dependency/);
  assert.ok(closed);
});

test("scene generation saves the Codex thread and carries direction into fresh review and repair calls", async (t) => {
  const { chromium } = await import("playwright"),
    { checkScene } = await import("../src/lib/scene/sceneBrowser"),
    { generateScene, improveScene } = await import("../src/lib/scene/scene"),
    { sceneTiming } = await import("../src/lib/scene/sceneVersions");
  const sceneErrors: string[] = [];
  let directed = false,
    cameraLoads = 0;
  const seekValues: number[] = [];
  t.mock.method(chromium, "launch", async () => ({
    close() {},
    newPage: async () => ({
      route() {},
      on() {},
      goto() {},
      waitForFunction: async () => {},
      evaluate: async (s: string | (() => unknown), arg: { frame?: number } | unknown[]) => {
        if (typeof s === "function") {
          if (Array.isArray(arg)) {
            cameraLoads++;
            return;
          }
          if ("columns" in arg) return "data:image/jpeg;base64,AA==";
          if ("overlaps" in arg) return JSON.stringify([{ a: "bell", b: "rope", at: [0, 1, 2] }]);
          return JSON.stringify(
            arg.frame == null
              ? {
                  frames: 300,
                  payoff: 270,
                  effects: [],
                  text: [],
                  targets: [],
                  direction: {
                    events: [
                      {
                        id: "ring",
                        subject: "bell",
                        from: 30,
                        contact: 42,
                        to: 55,
                        sound: { at: "start", name: "rope creak" },
                      },
                    ],
                  },
                }
              : { pixels: Array(4096).fill(seekValues.shift() ?? 50), boxes: [] },
          );
        }
        if (s === "window.META?.direction !== undefined") return directed;
        if (s === "window.SCENE_ERROR || null") return sceneErrors.shift() ?? null;
        return s === "window.FRAMES"
          ? 300
          : s.includes("window.blocked")
            ? [0, 0]
            : s.includes("window.__edit.shot")
              ? "data:image/jpeg;base64,AA=="
              : null;
      },
    }),
  }));
  saveSettings({ defaultAgent: "codex", agents });
  fs.mkdirSync(path.join(cwd, "scene"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "scene", "words.js"), "");
  const base = dir("example");
  fs.mkdirSync(path.join(base, "scene"), { recursive: true });
  saveProject({ id: "example", title: "Example" } as import("../src/lib/core/server").Project);
  for (const file of ["shotplan.js", "words.js", "other.txt"])
    fs.writeFileSync(path.join(base, "scene", file), "export const plan = {};");
  fs.mkdirSync(path.join(base, "versions", "1"), { recursive: true });
  fs.writeFileSync(
    path.join(base, "versions", "1", "shotplan.js"),
    "const font = 'ReviewedFace'; ctx.set('SecretSet'); const colour = '#124578';",
  );
  fs.writeFileSync(path.join(base, "versions", "1", "fonts.js"), "SecretSet");
  fs.writeFileSync(path.join(base, "versions", "1", "timing.js"), "private timing");
  fs.writeFileSync(path.join(base, "versions.json"), JSON.stringify({ current: 2, list: [{ n: 1 }, { n: 2 }] }));
  const project = {
    id,
    created: "",
    title: "Clock",
    topic: "Clock",
    seconds: 25,
    style: "",
    look: {
      source: "remix" as const,
      baseVideo: "example",
      sourceVersion: 1,
      inherit: { fonts: true, characters: false, colours: false, captions: false, camera: false, layout: false },
    },
  };
  await generateScene(project, "http://example.invalid", () => {});
  assert.deepEqual(getProject(id)?.sceneSession, { agent: "codex", id: "scene-thread" });
  assert.deepEqual(
    spendsOf(id)
      .slice(-2)
      .map((r) => r.what),
    ["scene:build", "scene:review"],
  );
  const [build, review] = calls().slice(-2);
  assert.match(build.prompt, /Remix only.*[\s\S]*ReviewedFace/);
  assert.doesNotMatch(build.prompt, /SecretSet|124578|BASE ANIMATION|reuse everything/);
  assert.ok(!build.prompt.includes(ROOT) && !fs.readdirSync(cwd).some((name) => name.startsWith("examples-")));
  assert.ok(build.prompt.includes(path.resolve(build.cwd, "../../kit/stage.js")));
  assert.match(build.prompt, /Temporary reviewed helpers are in the current project folder/);
  const helper = build.prompt.match(/^\.\/examples-[\w-]+\/fonts\.js$/m)?.[0];
  assert.ok(helper);
  const { deniedRead } = await import("../src/lib/agents/jail");
  const command = (path: string) =>
    JSON.stringify({ type: "item.completed", item: { type: "command_execution", command: "ls " + path } });
  assert.equal(deniedRead(command(helper), id), false);
  const folder = path.basename(path.dirname(helper));
  for (const prefix of ["../../", "../.././"]) {
    assert.equal(deniedRead(command(prefix + folder), id), true);
  }
  for (const { args } of [build, review]) {
    assert.equal(args[args.indexOf("--sandbox") + 1], "workspace-write");
    assert.ok(args.includes(agents.codex.animationModel) && args.includes("web_search=disabled"));
    assert.ok(!args.includes("resume"));
  }
  assert.ok(!build.args.includes("--ephemeral"));
  assert.ok(review.args.includes("--ephemeral"));
  assert.equal(review.args.filter((a) => a === "-i").length, 2);
  assert.match(review.prompt, /images are attached/);
  assert.doesNotMatch(review.prompt, /Open every still|Read each image/);
  assert.equal(cameraLoads, 1);
  assert.equal(sceneTiming(id).audio, undefined);

  directed = true;
  sceneErrors.push("", "missing mesh in scene/props.js:21\nmissing mesh in scene/props.js:21");
  await improveScene(project, "http://example.invalid", 1, () => {});
  const [improve, fix] = calls().slice(-2);
  assert.match(improve.prompt, /Advisory measurements[\s\S]*1.4s ring has no planned contact sound/);
  assert.match(improve.prompt, /t000000\.jpg.*t0001\.4\.jpg.*t000009\.jpg.*t009\.97\.jpg/);
  assert.equal(cameraLoads, 3);
  assert.deepEqual(sceneTiming(id).audio?.cues, [
    { eventId: "ring", name: "rope creak", frame: 30, seconds: 1, syncOffset: 0 },
  ]);
  seekValues.push(50, 150, 50, 150);
  assert.match((await checkScene("http://example.invalid", id)).join("\n"), /Seeking back.*repeatedly/);
  assert.match(fix.prompt, /Start in scene\/props.js/);
  assert.equal(fix.prompt.match(/missing mesh/g)?.length, 1);
  for (const [call, cap] of [
    [build, 6200],
    [review, 3100],
    [improve, 4000],
    [fix, 1800],
  ] as const)
    assert.ok(call.prompt.length <= cap, `Prompt length ${call.prompt.length} exceeded ${cap}`);
  assert.match(build.prompt, /Frame the subject first.*light follow the action.*anticipation.*follow-through/);
  assert.match(build.prompt, /kit\/direction\.js.*track\(.*follow\(.*stagger\(/);
  assert.match(build.prompt, /focusTrack\(.*frameSubject\(/);
  assert.match(build.prompt, /Optional plan\.direction.*events/);
  for (const { prompt } of [review, improve, fix]) assert.doesNotMatch(prompt, /kit\/direction\.js|plan\.direction/);
  assert.match(build.prompt, /sound cues in shotplan\.js.*start, peak speed or contact/);
  assert.match(build.prompt, /stable ids.*sound:.*syncOffset/);
  assert.match(build.prompt, /direction\.silences/);
  for (const { prompt } of [build, review, improve, fix]) {
    assert.match(prompt, /facts, story structure and chosen style/);
    assert.match(prompt, /each beat's movement, lighting, camera and sound cues together on the actual WORDS timings/);
  }
  for (const { prompt } of [review, improve]) {
    assert.match(prompt, /Advisory only.*framing and light.*anticipation and follow-through.*sound cues.*contact/);
    assert.doesNotMatch(prompt, /Plan each beat/);
  }

  const { editScene } = await import("../src/lib/scene/scene");
  let reply = "";
  const run = { agent: "codex" as const, model: agents.codex.animationModel, effort: "low" };
  sceneErrors.push("missing material");
  await editScene(
    id,
    "http://example.invalid",
    { text: "Make the clock blue", t: 0, images: [] },
    run,
    () => {},
    () => {},
    () => {},
  );
  for (const { prompt } of [review, improve, fix, ...calls().slice(-2)]) {
    assert.match(prompt, /ReviewedFace/);
    assert.doesNotMatch(prompt, /SecretSet|124578|Temporary reviewed helpers/);
  }
  assert.match(last().prompt, /missing material/);
  assert.ok(calls().at(-2)!.prompt.length < 4000);
  for (const { prompt } of calls().slice(-2))
    assert.doesNotMatch(prompt, /each beat's movement|Advisory only|kit\/direction\.js|plan\.direction/);

  await assert.rejects(
    editScene(
      id,
      "http://example.invalid",
      { text: "runtime", t: 0, images: [] },
      run,
      () => {},
      () => {},
      (_, text) => {
        reply = text;
      },
    ),
    /jail violation/,
  );
  assert.match(reply, /Failed: .*index.html/);
  assert.equal(spendsOf(id).at(-1)?.what, "chat");
  assert.ok(last().args.includes("workspace-write"));
  assert.ok(!fs.existsSync(last().cwd));
  const hands = (text: string) =>
    editScene(
      id,
      "http://example.invalid",
      { text, t: 0, images: [] },
      run,
      () => {},
      () => {},
      (_, answer, version) => {
        reply = answer;
        assert.equal(!!version, text === "hands");
      },
    );
  await hands("hands");
  assert.match(reply, /\nSkipped changes to scene\/hands\.md\.$/);
  assert.ok(!fs.existsSync(path.join(cwd, "scene/hands.md")));
  sceneErrors.push(...Array(4).fill("bad hands"));
  await assert.rejects(hands("hands broken"), /still fails after 3 fixes/);
  assert.match(reply, /^Failed: .*still fails/);

  const { suggestBrief } = await import("../src/lib/script/brief");
  directed = false;
  for (const agent of ["codex", "claude"] as const) {
    const { story } = await storyRun("lite", agent, "clean", project.look);
    const writer = story.find((call) => call.prompt.includes("Methods as JSON specs"))!;
    await suggestBrief(project, null, "A clock ticks.");
    const suggestion = last();
    await generateScene(project, "", () => {});
    const [generated, reviewed] = calls().slice(-2);
    assert.match(generated.prompt, /Temporary reviewed helpers/);
    assert.match(reviewed.prompt, /Inspect every tile/);
    if (agent === "claude") assert.match(reviewed.prompt, /Read each image once: .*sheet-1.*sheet-2/);
    assert.doesNotMatch(reviewed.prompt, /Temporary reviewed helpers/);
    await assert.rejects(generateScene({ ...project, styleNotes: "Mock failure" }, "", () => {}));
    const failed = last();
    assert.ok(!fs.readdirSync(cwd).some((name) => name.startsWith("examples-")));
    for (const call of [writer, suggestion, generated, reviewed, failed]) {
      assert.equal(call.agent, agent);
      assert.match(call.prompt, /ReviewedFace/);
      assert.doesNotMatch(call.prompt, /SecretSet|124578|private timing|Remix the whole/);
    }
    assert.match(failed.prompt, /Temporary reviewed helpers/);
  }
});

test("clean reviews stop after one call, changes use the round limit, and retries resume unfinished reviews", async (t) => {
  const { chromium } = await import("playwright"),
    { generateScene } = await import("../src/lib/scene/scene");
  let checks = 0,
    broken = false,
    blocked = false;
  t.mock.method(chromium, "launch", async () => ({
    close() {},
    newPage: async () => ({
      route() {},
      on() {},
      goto() {
        checks++;
      },
      async waitForFunction() {},
      evaluate: async (s: string | (() => unknown)) =>
        typeof s === "function" || s.includes("window.__edit.shot")
          ? "data:image/jpeg;base64,AA=="
          : s === "window.SCENE_ERROR || null" && broken
            ? "missing mesh"
            : s.includes("window.META?.payoff")
              ? 270
              : s === "window.FRAMES"
                ? 300
                : s.includes("window.blocked")
                  ? [blocked ? 1 : 0, 0]
                  : null,
    }),
  }));
  const id = "review-budget",
    project = { id, created: "", title: "Clock", topic: "Clock", seconds: 10, style: "" };
  const cwd = dir(id);
  fs.mkdirSync(path.join(cwd, "scene"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "scene", "words.js"), "export const WORDS = [];");
  saveSettings({ defaultAgent: "codex", agents });
  const run = async (scenario: string, labels: string[], reviewRounds?: 1 | 2) => {
    fs.writeFileSync(path.join(cwd, "scenario"), scenario);
    const start = fs.existsSync(trace) ? calls().length : 0,
      n = checks;
    const result = generateScene(project, "http://example.invalid", () => {}, reviewRounds);
    if (scenario.startsWith("fail")) await assert.rejects(result, /Codex failed/);
    else await result;
    assert.deepEqual(
      spendsOf(id)
        .slice(-labels.length)
        .map((r) => r.what),
      labels.map((l) => "scene:" + l),
    );
    assert.ok(checks - n >= 2, "load and visual checks also run on a retry");
    const batch = calls().slice(start);
    assert.equal(batch.length, labels.length + Number(scenario.startsWith("fail")));
    for (const call of batch.filter((c) => c.prompt.includes("Inspect every tile"))) {
      assert.ok(call.args.includes("--ephemeral"));
      assert.equal(call.args.filter((a) => a === "-i").length, 2);
      assert.ok(call.prompt.length <= (blocked ? 4100 : 3000));
      assert.match(call.prompt, /sheet-1.jpg: .*t000009.jpg/);
    }
  };
  await run("clean", ["build", "review"]);
  await run("changes", ["build", "review", "review"]);
  assert.match(last().prompt, /Recheck changes in scene.*lighting.js/);
  await run("fail-second", ["build", "review"]);
  await run("clean", ["review"]);
  assert.match(last().prompt, /review\/round-2/);
  await run("fail-review", ["build"]);
  fs.writeFileSync(path.join(cwd, "narration.txt"), "A new start");
  await run("clean", ["build", "review"]);
  await run("fail-review", ["build"]);
  fs.writeFileSync(path.join(cwd, "scene", "user.js"), "export const changed = true;");
  await run("clean", ["build", "review"]);
  broken = true;
  await assert.rejects(
    generateScene(project, "http://example.invalid", () => {}),
    /still fails after 3 fixes/,
  );
  assert.deepEqual(
    spendsOf(id)
      .slice(-4)
      .map((x) => x.what),
    ["scene:build", "scene:fix", "scene:fix", "scene:fix"],
  );
  broken = false;
  blocked = true;
  await run("clean", ["review"]);
  assert.match(last().prompt, /blocked.txt/);
  // Nine picture samples and ten blocking probes coincide at 2.5s and 7.5s.
  const measurements = fs.readFileSync(path.join(cwd, "review/round-1/blocked.txt"), "utf8").split("\n");
  assert.equal(measurements.length, 17);
  assert.equal(new Set(measurements).size, 17);

  await run("fail-notes", ["build"]);
  const logs: string[] = [];
  fs.writeFileSync(path.join(cwd, "scenario"), "clean");
  const start = calls().length;
  await generateScene(project, "http://example.invalid", (line) => logs.push(line));
  assert.equal(calls().length, start + 1);
  assert.deepEqual(
    logs.filter((line) => line.includes("Skipped changes")),
    ["Skipped changes to scene/hands.md."],
  );
  assert.ok(!fs.existsSync(path.join(cwd, "scene/hands.md")));

  await t.test("one round caps fresh and resumed reviews unless the build overrides it", async () => {
    assert.equal((await put({ reviewRounds: 1 })).status, 200);
    await run("changes", ["build", "review"]);
    await run("fail-review", ["build"]);
    await run("changes", ["review"]);
    assert.match(last().prompt, /review\/round-1/);

    await run("fail-second", ["build", "review"], 2);
    const before = calls().length;
    await generateScene(project, "http://example.invalid", () => {});
    assert.equal(calls().length, before, "round two is now past the limit");
    assert.equal((await import("../src/lib/scene/sceneVersions")).sceneTiming(id).duration, 10);
  });
});

test("staged Codex edits and in-place Claude edits protect the project and shared app", async () => {
  const cwd = dir("jail-test"),
    logs: string[] = [];
  const run = (prompt: string, agent: "codex" | "claude" = "codex") =>
    agentCall("animation", { what: "chat", cwd, jail: true, prompt, agent, log: (line) => logs.push(line) });
  const file = (name: string) => path.join(cwd, name);
  const read = (name: string) => fs.readFileSync(file(name), "utf8");
  for (const d of ["scene", "edit", "../../kit", "../../lib"]) fs.mkdirSync(file(d), { recursive: true });
  for (const name of ["scene/index.html", "scene/words.js", "../../kit/stage.js"])
    fs.writeFileSync(file(name), "original");
  await run("allowed");
  assert.equal(read("scene/shotplan.js"), "blue");
  const { args, cwd: staged } = last();
  assert.equal(args[args.indexOf("--sandbox") + 1], "workspace-write");
  assert.ok(!args.some((x) => x.includes("permissions.animation") || x.includes(ROOT)));
  assert.ok(args.includes("sandbox_workspace_write.network_access=false"));
  assert.ok(!staged.startsWith(ROOT) && !fs.existsSync(path.resolve(staged, "../..")));
  for (const style of ["paper", "other"]) {
    fs.mkdirSync(file("../../styles/" + style), { recursive: true });
    fs.writeFileSync(file("../../styles/" + style + "/sample.js"), "original");
  }
  fs.writeFileSync(file("snap.png"), "image");
  await agentCall("animation", {
    what: "chat",
    cwd,
    jail: true,
    agent: "codex",
    styleFolder: "paper",
    prompt: "inspect",
    images: [file("snap.png")],
  });
  assert.equal(last().args[last().args.indexOf("-i") + 1], "snap.png");
  assert.ok(
    args.some(
      (x) => x.startsWith("developer_instructions") && x.includes("scene/index.html") && x.includes("scene/words.js"),
    ),
  );
  await run("outputs");
  assert.equal(read("edit/request.json"), "{}");
  assert.equal(read("narration.txt"), "Updated");
  for (const agent of ["claude", "codex"] as const) {
    await assert.rejects(run("runtime", agent), /jail violation.*index.html/);
    assert.equal(read("scene/index.html"), "original");
  }
  await assert.rejects(run("outside"), /jail violation.*stray.js/);
  assert.ok(!fs.existsSync(file("../stray.js")));
  await assert.rejects(run("kit"), /jail violation.*stage.js/);
  assert.equal(read("../../kit/stage.js"), "original");
  assert.ok(logs.includes("[jail] reverted kit/stage.js"));
  await assert.rejects(run("read"), /denied file read/);
  await assert.rejects(run("stderr"), /denied file read/);
  await assert.rejects(run("multiple"), /jail violation/);
  for (const name of ["scene/AGENTS.md", ".claude", "project.json", "../../lib/example.ts"])
    assert.ok(!fs.existsSync(file(name)));
  assert.equal(read("scene/words.js"), "original");
  await assert.rejects(run("link"), /jail violation/);
  assert.ok(!fs.lstatSync(file("scene/link.js"), { throwIfNoEntry: false }));
  await assert.rejects(run("touch"), /jail violation/);
  await assert.rejects(run("replace"), /jail violation/);
  assert.equal(read("scene/shotplan.js"), "blue");
  assert.equal(read("scene/index.html"), "original");
  assert.equal(read("../../kit/stage.js"), "original");
  await assert.rejects(run("mixed"), /jail violation.*payload.txt.*denied file read/);
  assert.equal(read("scene/index.html"), "original");
  assert.ok(!fs.existsSync(file("scene/payload.txt")) && !fs.existsSync(last().cwd));
  assert.equal(read("scene/shotplan.js"), "blue", "a denied read rejects even the allowed edit");
  await run("library");
  assert.equal(read("scene/shotplan.js"), "library");
  for (const agent of ["claude", "codex"] as const) {
    logs.length = 0;
    await run("notes", agent);
    assert.equal(read("scene/shotplan.js"), "hands");
    assert.ok(!fs.existsSync(file("scene/hands.md")));
    assert.deepEqual(
      logs.filter((line) => line.includes("Skipped changes")),
      ["Skipped changes to scene/hands.md."],
    );
    await run("protected", agent);
    assert.equal(read("scene/shotplan.js"), "protected edit");
    assert.equal(read("scene/index.html"), "original");
    assert.equal(read("scene/words.js"), "original");
    assert.ok(!fs.existsSync(file("AGENTS.md")));
    assert.ok(
      logs.some((line) => ["scene/index.html", "scene/words.js", "AGENTS.md"].every((name) => line.includes(name))),
    );
  }
  await run("remove");
  assert.ok(!fs.existsSync(file("scene/shotplan.js")));
  const count = calls().length;
  await assert.rejects(
    agentCall("animation", {
      what: "chat",
      cwd,
      jail: true,
      agent: "codex",
      prompt: "ok",
      images: ["../../outside.png"],
    }),
    /rejected an image/,
  );
  assert.equal(calls().length, count);
});

test("a change in tracked private names still rejects the edit", async (t) => {
  const { verifyCodexRun } = await import("../src/lib/agents/jail");
  const root = path.join(fs.realpathSync(tmp), "tracked-test"),
    project = path.join(root, "projects/video");
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(path.join(root, ".git"));
  t.after(() => fs.rmSync(path.join(bin, "git")));
  fs.writeFileSync(
    path.join(bin, "git"),
    `#!${process.execPath}
if (process.argv.at(-1) === "data/" && require("node:fs").existsSync(".git/tracked")) console.log("data/private");
`,
    { mode: 0o700 },
  );
  await assert.rejects(
    verifyCodexRun(root, project, [], undefined, async (_, workspace) => {
      fs.writeFileSync(path.join(workspace.cwd, "scene/main.js"), "edited");
      fs.writeFileSync(path.join(root, ".git/tracked"), "");
    }),
    /tracked private file names/,
  );
  assert.ok(!fs.existsSync(path.join(project, "scene/main.js")));
});

test("a failed staged turn restores direct changes in the original app and cleans up", async () => {
  const { verifyCodexRun } = await import("../src/lib/agents/jail");
  const project = dir("direct-test"),
    target = path.join(project, "scene/shotplan.js");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, "original");
  let stage = "";
  await assert.rejects(
    verifyCodexRun(ROOT, project, [], undefined, async (_, workspace) => {
      stage = workspace.root;
      fs.writeFileSync(target, "bypassed staging");
      throw new Error("failed turn");
    }),
    /jail violation.*shotplan.js/,
  );
  assert.equal(fs.readFileSync(target, "utf8"), "original");
  assert.ok(stage && !fs.existsSync(stage));
});

test("Antigravity runs agy on stdin with denied tools, structured data, usage and the staged jail", async () => {
  const agy = path.join(bin, "agy");
  fs.writeFileSync(
    agy,
    `#!${process.execPath}
const fs = require("node:fs"), args = process.argv.slice(2);
if (args[0] === "--version") { console.log("1.6.1"); process.exit(0); }
if (args.join(" ") === "login --status") { console.error("Error: not signed in"); process.exit(1); }
const prompt = JSON.parse(fs.readFileSync(0, "utf8")).message.content;
fs.appendFileSync(process.env.TRACE, JSON.stringify({agent:"agy", args, prompt, cwd:process.cwd()}) + "\\n");
const tool = parameters => console.log(JSON.stringify({event:"step_update",step_update:{step_type:"tool",state:"ACTIVE",tool_name:"read_file",tool_info:{parameters,output:"settings.local.json"}}}));
if (prompt.endsWith("allowed")) { tool({path:"scene/shotplan.js"}); fs.writeFileSync("scene/shotplan.js", "gemini"); }
if (prompt.endsWith("runtime")) fs.writeFileSync("scene/index.html", "changed");
if (prompt.endsWith("notes")) {
  fs.writeFileSync("scene/shotplan.js", "hands");
  fs.writeFileSync("scene/hands.md", "notes");
}
if (prompt.endsWith("private")) {
  fs.writeFileSync("scene/shotplan.js", "rejected");
  tool({path:"../../settings.local.json"});
}
if (prompt.endsWith("denied")) { console.log(JSON.stringify({event:"result",result:{status:"SUCCESS",response:"",denied_actions:[{action:"write_file"}]}})); process.exit(0); }
const bad = prompt.endsWith("fail");
console.log(JSON.stringify({event:"result",result:{conversation_id:"g1",status:bad?"ERROR":"SUCCESS",response:bad?"":"Edited [env.js](file:///tmp/stage/scene/env.js#L1)",error:bad?"Quota reached":undefined,
  structured_output:args.includes("--json-schema")?{a:1}:undefined,usage:{input_tokens:10,output_tokens:5,thinking_tokens:3,cache_read_tokens:4,total_tokens:15}}}));
process.exit(bad ? 3 : 0);
`,
    { mode: 0o700 },
  );
  saveSettings({ defaultAgent: "gemini" });
  const flag = (name: string) => last().args[last().args.indexOf(name) + 1];
  const deny = () => JSON.parse(flag("--settings")).permissions.deny as string[];
  const r = await agentCall("script", {
    what: "script:judge",
    cwd,
    tools: "",
    schema: { type: "object" },
    prompt: "ok",
  });
  assert.deepEqual([r.data, r.session], [{ a: 1 }, { agent: "gemini", id: "g1" }]);
  assert.deepEqual([flag("--model"), flag("--effort"), flag("--mode")], ["gemini-helium", "low", "accept-edits"]);
  for (const rule of ["command(*)", "mcp(*)", "read_url(*)", "write_file(*)", "read_file(*)"])
    assert.ok(deny().includes(rule), rule);
  assert.ok(!last().cwd.startsWith(ROOT) && !fs.existsSync(last().cwd));
  const { kind, units, ctx, cached, output } = spendsOf(id).at(-1)!;
  assert.deepEqual([kind, units, ctx, cached, output], ["gemini", 19, 14, 4, 5]);

  const project = dir("gemini-jail"),
    scene = (name: string) => path.join(project, "scene", name);
  for (const d of [path.join(project, "scene"), path.join(ROOT, "kit")]) fs.mkdirSync(d, { recursive: true });
  for (const name of ["index.html", "words.js"]) fs.writeFileSync(scene(name), "original");
  const edit = (prompt: string) => agentCall("animation", { what: "chat", cwd: project, jail: true, prompt });
  assert.equal((await edit("allowed")).text, "Edited env.js"); // no link into the staged copy
  assert.equal(fs.readFileSync(scene("shotplan.js"), "utf8"), "gemini");
  assert.ok(flag("--model") === "gemini-4-neon" && deny().includes("command(*)") && !deny().includes("write_file(*)"));
  assert.ok(!last().cwd.startsWith(ROOT));
  await assert.rejects(edit("runtime"), /jail violation.*index.html/);
  assert.equal(fs.readFileSync(scene("index.html"), "utf8"), "original");
  await edit("notes");
  assert.ok(!fs.existsSync(scene("hands.md")));
  await assert.rejects(edit("private"), /denied file read/);
  assert.equal(fs.readFileSync(scene("shotplan.js"), "utf8"), "hands");
  await assert.rejects(edit("fail"), /Quota reached/);
  await assert.rejects(edit("denied"), /does not allow: write_file/);
  const { checkConnection } = await import("../src/lib/agents/connection");
  assert.equal((await checkConnection("gemini", true)).status, "Not signed in");
  fs.rmSync(agy);
  assert.equal((await checkConnection("gemini", true)).status, "Not installed");
  await assert.rejects(edit("allowed"), /Could not start Antigravity\. Install the Google Antigravity CLI/);
});

test("the audit recognizes denied paths without treating command output as a read request", async () => {
  const { deniedRead } = await import("../src/lib/agents/jail");
  const event = (command: string, aggregated_output = "") =>
    JSON.stringify({ type: "item.completed", item: { type: "command_execution", command, aggregated_output } });
  for (const name of [
    ".env",
    "../../.env.test",
    "../../data/app.db",
    "../neighbor/scene/index.html",
    "../../three/.env",
    "/app/projects/elsewhere/text",
    "..\\..\\settings.local.json",
  ]) {
    assert.ok(deniedRead(event("cat " + name), id), name);
  }
  for (const name of [
    "scene/env.js",
    "../../three/build",
    "../../jsm/a.js",
    "../../geo/world.json",
    "../../kit/stage.js",
    "../../styles/example/example.js",
    cwd + "/scene/words.js",
  ])
    assert.ok(!deniedRead(event("cat " + name, "Example: settings.local.json"), id), name);
});

test("a job keeps its agent for subsequent helpers and honours a chat override", async () => {
  const { startJob, defaultAgentName } = await import("../src/lib/core/server");
  for (const agent of ["codex", "claude"] as const) {
    const other = agent === "codex" ? "claude" : "codex";
    for (const chat of [false, true]) {
      saveSettings({ defaultAgent: chat ? other : agent });
      const done = Promise.withResolvers<void>();
      const job = startJob(
        id,
        chat ? "chat" : "scene",
        async () => {
          try {
            await Promise.resolve();
            assert.equal(defaultAgentName(), agent === "codex" ? "Codex" : "Claude");
            for (const what of ["helper:music", "helper:brief", "helper:sfx-plan"]) {
              await agentCall("animation", { what, cwd, tools: "", prompt: "ok" });
              assert.equal(last().agent, agent);
            }
            done.resolve();
          } catch (error) {
            done.reject(error);
          }
        },
        chat ? agent : undefined,
      );
      saveSettings({ defaultAgent: other });
      await done.promise;
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(job.status, "done");
    }
  }
});

test("connection routes probe without a prompt and run one tool-free call only on request", async () => {
  const { POST } = await import("../src/app/api/settings/connection/route");
  const check = (agent: string, test: unknown) =>
    POST(
      new Request("http://localhost/", {
        method: "POST",
        body: JSON.stringify({ agent, test }),
      }),
    );
  assert.equal((await check("other", true)).status, 400);
  assert.equal((await check("codex", "true")).status, 400);
  for (const agent of ["codex", "claude"]) {
    const count = calls().length;
    const status = await (await check(agent, false)).json();
    assert.deepEqual(status, { status: "Ready", version: "1.2.3", path: path.join(bin, agent) });
    assert.equal(calls().length, count);
    const tested = await (await check(agent, true)).json();
    assert.match(tested.message, /passed/);
    assert.equal(calls().length, count + 1);
    const call = last();
    assert.equal(call.agent, agent);
    assert.equal(call.prompt, "Reply with just OK.");
    if (agent === "codex") {
      assert.ok(call.args.includes("read-only") && call.args.includes("shell_tool"));
    } else assert.equal(call.args[call.args.indexOf("--tools") + 1], "");
  }
});

test("Inspiration and script repairs receive the brand's context", async (t) => {
  const brand = await import("../src/lib/core/brand"),
    { POST } = await import("../src/app/api/tools/ideas/route");
  t.after(() => brand.setBrandKit({ colors: [], about: "" }));
  saveSettings({ defaultAgent: "codex" });
  for (const about of ["", "Blue notebook readers"]) {
    brand.setBrandKit({ colors: [], about });
    const response = await POST(
      new Request("http://localhost/api/tools/ideas", {
        method: "POST",
        body: JSON.stringify({ theme: "Clocks" }),
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(last().prompt.includes("Blue notebook readers"), !!about);
  }
  const { story, labels } = await storyRun("lite", "codex", "repair");
  const revised = await storyRun("lite", "codex", "wrong");
  assert.match(revised.story.at(-1)!.prompt, /Blue notebook readers/);
  for (const name of ["script:facts", "script:writer:full", "script:writer:gate-fix"])
    assert.match(story[labels.indexOf(name)].prompt, /Blue notebook readers/);
});

test("reference analysis uses the default agent's animation model and its own effort", async () => {
  const { describeReferences } = await import("../src/lib/styles/styleNotes");
  const png = "data:image/png;base64," + Buffer.from("89504e470d0a1a0a00", "hex").toString("base64");
  for (const agent of ["claude", "codex"] as const) {
    saveSettings({
      defaultAgent: agent,
      agents: { ...agents, [agent]: { ...agents[agent], referenceEffort: "medium" } },
    });
    await describeReferences([png], "").catch(() => {}); // the fake CLI returns no description
    const { args, agent: ran } = last();
    assert.equal(ran, agent);
    assert.ok(args.includes(agents[agent].animationModel));
    assert.ok(args.includes(agent === "claude" ? "medium" : "model_reasoning_effort=medium"));
  }
});

test("the app works inside a folder called Projects", async () => {
  const { deniedRead } = await import("../src/lib/agents/jail"),
    root = "/Users/me/Projects/tools/animation-studio",
    read = (file_path: string) => deniedRead(JSON.stringify({ file_path }), "pen", root);
  for (const ok of ["", "/kit/stage.js", "/projects/pen/scene/env.js", "/styles/x-ray/example/env.js"])
    assert.equal(read(root + ok), false, ok);
  for (const no of [
    "/projects/other/scene/env.js",
    "/data/app.db",
    "/settings.local.json",
    "/.env.local",
    "-2/kit/a.js",
  ])
    assert.equal(read(root + no), true, no);
  const win = JSON.stringify({ file_path: "C:\\Projects\\tools\\studio\\projects\\pen\\words.json" });
  assert.equal(deniedRead(win, "pen", "C:\\Projects\\tools\\studio"), false);
});
