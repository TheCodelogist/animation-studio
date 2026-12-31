import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { describeReferences } from "../src/lib/styles/styleNotes";

const png = "data:image/png;base64," + Buffer.from("89504e470d0a1a0a00", "hex").toString("base64");
type Ask = NonNullable<Parameters<typeof describeReferences>[2]>;

test("references are analyzed from a temporary folder, with the user's wishes kept", async () => {
  let cwd = "";
  const answer =
    (description: unknown): Ask =>
    async (_role, o) => {
      cwd = o.cwd;
      assert.equal(o.images?.length, 2);
      assert.ok(o.images.every((f) => fs.existsSync(f)));
      assert.match(o.prompt, /thick outlines/);
      assert.match(o.prompt, /Characters:/);
      return { text: "", data: { description } as never, session: { agent: "claude", id: "" } };
    };
  assert.equal(await describeReferences([png, png], "thick outlines", answer(" Warm paper. ")), "Warm paper.");
  assert.equal(fs.existsSync(cwd), false);
  assert.equal((await describeReferences([png, png], "thick outlines", answer("x".repeat(12000)))).length, 10000);
  await assert.rejects(describeReferences([png, png], "thick outlines", answer(3)), /no description/);
  assert.equal(fs.existsSync(cwd), false);
});

test("missing, malformed and too many references never reach the agent", async () => {
  const ask: Ask = async () => {
    throw new Error("agent called");
  };
  await assert.rejects(describeReferences([], "", ask), /Add a style reference/);
  await assert.rejects(describeReferences(undefined, "", ask), /Invalid reference/);
  await assert.rejects(describeReferences(["data:text/html;base64,AAAA"], "", ask), /Invalid reference image/);
  await assert.rejects(describeReferences(Array(7).fill(png), "", ask), /up to 6/);
});
