import test from "node:test";
import assert from "node:assert/strict";
import { checkedJson, notices, withSave } from "../src/lib/browser/saveNotice";

test("save confirmation requires both HTTP success and JSON without an error", async () => {
  const check = (response: Response) => checkedJson(response, "Failed");
  await assert.rejects(check(Response.json({ error: "Invalid voice" })), /Invalid voice/);
  await assert.rejects(check(Response.json({}, { status: 403 })), /Failed/);
  await assert.rejects(check(new Response("Not JSON")), /Failed/);
  assert.deepEqual(await check(Response.json({ error: null, id: 1 })), { error: null, id: 1 });
});

test("autosaves settle once and pending success cannot overwrite a failure", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const seen: string[] = [];
  const record = (event: Event) => seen.push((event as CustomEvent<string>).detail);
  notices.addEventListener("save", record);
  t.after(() => notices.removeEventListener("save", record));
  const save = () => withSave(async () => true, true);
  await save();
  t.mock.timers.tick(300);
  await save();
  t.mock.timers.tick(300);
  assert.deepEqual(seen, []);
  t.mock.timers.tick(200);
  assert.deepEqual(seen, [""]);
  await save();
  await assert.rejects(
    withSave(async () => {
      throw new Error("Offline");
    }),
    /Offline/,
  );
  t.mock.timers.tick(1000);
  assert.deepEqual(seen, ["", "Offline"]);
});
