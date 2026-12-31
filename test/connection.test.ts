import test from "node:test";
import assert from "node:assert/strict";
import { classifyConnection } from "../src/lib/agents/connection";

test("CLI checks distinguish missing commands, sign-in, unexpected output and timeouts", () => {
  const ok = (output: string) => ({ code: 0, output });
  const version = ok("cli 1.2.3");
  for (const agent of ["claude", "codex"] as const) {
    const check = (output: string, code = 0) => classifyConnection(agent, version, { code, output });
    assert.equal(classifyConnection(agent, { code: "ENOENT", output: "" }), "Not installed");
    assert.equal(classifyConnection(agent, { code: "EACCES", output: "" }), "Not working");
    assert.equal(check("", 1), "Not working");
    assert.equal(check("unknown"), "Not working");
    const signedIn = agent === "claude" ? '{"loggedIn":true}' : "Logged in using ChatGPT";
    assert.equal(check(signedIn), "Ready");
    assert.equal(check(signedIn, 1), "Not working");
    assert.equal(check(agent === "claude" ? '{"loggedIn":false}' : "Not logged in", 1), "Not signed in");
  }
});
