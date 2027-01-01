import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { Stopped } from "../src/lib/core/stop";
import { deniedRead, verifyCodexRun, type AuditLine } from "../src/lib/agents/jail";

function setup(t: TestContext) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "edit-guard-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "projects/video");
  fs.mkdirSync(path.join(project, "scene"), { recursive: true });
  const shot = path.join(project, "scene/shotplan.js"),
    page = path.join(project, "scene/index.html");
  for (const file of [shot, page]) fs.writeFileSync(file, "original");
  const logs: string[] = [];
  const edit = (agent: "claude" | "codex", extra: (cwd: string, observe: AuditLine) => void) =>
    verifyCodexRun(
      root,
      project,
      [],
      (line) => logs.push(line),
      async (observe, { cwd }) => {
        fs.writeFileSync(path.join(cwd, "scene/shotplan.js"), "edited");
        extra(cwd, observe);
      },
      { agent, skipped: new Set() },
    );
  return { root, edit, shot, page, logs };
}

for (const agent of ["claude", "codex"] as const) {
  test(agent + " keeps allowed edits and the original error on failure or stop", async (t) => {
    const { edit, shot, page, logs } = setup(t);
    const timeout = new Error("Agent timed out");
    await assert.rejects(
      edit(agent, () => {
        throw timeout;
      }),
      (error) => error === timeout,
    );
    assert.equal(fs.readFileSync(shot, "utf8"), "edited");

    // Only the protected file changes this time. The agent's error still takes priority.
    const limit = new Error("Usage limit reached");
    await assert.rejects(
      edit(agent, (cwd) => {
        fs.writeFileSync(path.join(cwd, "scene/index.html"), "changed");
        throw limit;
      }),
      (error) => error === limit,
    );
    assert.equal(fs.readFileSync(page, "utf8"), "original");
    logs.length = 0;

    const stop = new Stopped();
    await assert.rejects(
      edit(agent, (cwd) => {
        fs.writeFileSync(path.join(cwd, "scene/shotplan.js"), "partial");
        fs.writeFileSync(path.join(cwd, "scene/index.html"), "changed");
        fs.writeFileSync(path.join(cwd, "scene/hands.md"), "notes");
        throw stop;
      }),
      (error) => error === stop,
    );
    assert.equal(fs.readFileSync(shot, "utf8"), "partial");
    assert.equal(fs.readFileSync(page, "utf8"), "original");
    assert.ok(!fs.existsSync(path.join(path.dirname(shot), "hands.md")));
    for (const name of ["scene/index.html", "scene/hands.md"]) assert.ok(logs.some((line) => line.includes(name)));

    await assert.rejects(
      edit(agent, (_, observe) => {
        observe("cat ../../settings.local.json");
        throw timeout;
      }),
      /denied file read/,
    );
    assert.equal(fs.readFileSync(shot, "utf8"), "partial");
  });

  test(agent + " rejects the entire edit on a denied path, link or tool configuration change", async (t) => {
    const { edit, shot } = setup(t);
    for (const attempt of [
      "cat ../../settings.local.json",
      "ls ../neighbor",
      "cat projects/other/scene/main.js",
      "ls ../../data/",
    ]) {
      await assert.rejects(
        edit(agent, (_, observe) => observe(attempt)),
        /denied file read/,
      );
      assert.equal(fs.readFileSync(shot, "utf8"), "original");
    }
    for (const name of [
      "scene/.env.test",
      "settings.local.json",
      "data/private.txt",
      ".claude/hooks.json",
      ".codex/config.toml",
      "settings.json",
      "scene/link.js",
    ]) {
      await assert.rejects(
        edit(agent, (cwd) => {
          const file = path.join(cwd, name);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          if (name.endsWith("link.js")) fs.symlinkSync("shotplan.js", file);
          else fs.writeFileSync(file, "bad");
        }),
        /jail violation/,
      );
      assert.equal(fs.readFileSync(shot, "utf8"), "original");
    }
  });

  test(agent + " cannot count an identical rewrite as an allowed change", async (t) => {
    const { edit, shot } = setup(t);
    await assert.rejects(
      edit(agent, (cwd) => {
        fs.writeFileSync(path.join(cwd, "scene/shotplan.js"), "original");
        fs.writeFileSync(path.join(cwd, "scene/hands.md"), "notes");
      }),
      /jail violation.*hands.md/,
    );
    assert.equal(fs.readFileSync(shot, "utf8"), "original");
    assert.ok(!fs.existsSync(path.join(path.dirname(shot), "hands.md")));
  });

  test(agent + " keeps an edit while the app and user work elsewhere", async (t) => {
    const { root, edit, shot } = setup(t);
    for (const dir of ["projects/b", "data", ".git"]) fs.mkdirSync(path.join(root, dir));
    const index = path.join(root, ".git/index");
    fs.writeFileSync(index, "before");
    await edit(agent, () => {
      fs.writeFileSync(path.join(root, "projects/b/output.tmp.mp4"), "render");
      fs.writeFileSync(path.join(root, "data/c.tmp"), "setting");
      fs.renameSync(path.join(root, "data/c.tmp"), path.join(root, "data/config.json"));
      fs.mkdirSync(path.join(root, "projects/c"));
      fs.writeFileSync(index, "after");
    });
    assert.equal(fs.readFileSync(shot, "utf8"), "edited");
    assert.equal(fs.readFileSync(path.join(root, "projects/b/output.tmp.mp4"), "utf8"), "render");
    assert.equal(fs.readFileSync(path.join(root, "data/config.json"), "utf8"), "setting");
    assert.ok(fs.statSync(path.join(root, "projects/c")).isDirectory());
    assert.equal(fs.readFileSync(index, "utf8"), "after");
  });

  test(agent + " keeps the scene only after restoring app code", async (t) => {
    const { root, edit, shot } = setup(t);
    const file = path.join(root, "app.ts");
    fs.writeFileSync(file, "original");
    await edit(agent, () => fs.writeFileSync(file, "changed"));
    assert.equal(fs.readFileSync(file, "utf8"), "original");
    assert.equal(fs.readFileSync(shot, "utf8"), "edited");
  });
}

test("a write to another project in the staged workspace rejects the edit", async (t) => {
  const { edit, shot } = setup(t);
  await assert.rejects(
    edit("codex", (cwd) => {
      const other = path.resolve(cwd, "../other");
      fs.mkdirSync(other);
      fs.writeFileSync(path.join(other, "file.txt"), "unexpected");
    }),
    /jail violation/,
  );
  assert.equal(fs.readFileSync(shot, "utf8"), "original");
});

test("ordinary Codex commands and edit text do not trigger a denied read", () => {
  const root = "/private/var/tmp/workspace";
  for (const cmd of [
    'for file in SCRIPT.md words.json; do if test -f "$file"; then cat "$file"; fi; done',
    "sed -n '/^function shower(/,$p' scene/weather.js",
    'for f in examples-X/approved/*.js; do echo "$f"; cat "$f"; done',
    "ls ../../three/build 2> /dev/null",
    "/usr/bin/env node --version > /dev/null",
    "ls /tmp /var/tmp/workspace/kit /private/var/tmp/workspace/styles",
    "printf '%s' '// Use /pattern/ here, see settings.json' >> scene/weather.js",
  ]) {
    const command = "/bin/zsh -lc " + JSON.stringify(cmd);
    const line = JSON.stringify({ type: "item.completed", item: { type: "command_execution", command } });
    assert.equal(deniedRead(line, "video", root), false, cmd);
  }
});

for (const failure of ["throws", "silently fails"]) {
  test("Claude rolls back the scene when restoration " + failure, async (t) => {
    const { edit, shot, page } = setup(t);
    const copy = fs.copyFileSync;
    let failed = false;
    t.mock.method(fs, "copyFileSync", (...args: Parameters<typeof copy>) => {
      if (args[1] !== page || failed) return copy(...args);
      failed = true;
      if (failure === "throws") throw new Error("restore failed");
      fs.writeFileSync(page, "corrupt");
    });
    await assert.rejects(
      edit("claude", () => fs.writeFileSync(page, "changed")),
      /restore failed|could not verify/,
    );
    assert.equal(fs.readFileSync(shot, "utf8"), "original");
    assert.equal(fs.readFileSync(page, "utf8"), "original");
  });
}
