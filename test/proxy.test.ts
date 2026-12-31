import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../src/proxy";

const app = "http://127.0.0.1:4800";
const ask = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  proxy(new NextRequest(app + path, { method, headers: { host: "127.0.0.1:4800", ...headers } }));

test("the app opens without a log-in, on this computer only", () => {
  assert.equal(ask("/create", { "sec-fetch-site": "none" }).status, 200);
  assert.equal(ask("/api/projects", { "sec-fetch-site": "same-origin" }).status, 200);
  assert.equal(ask("/api/projects", { origin: app, "sec-fetch-site": "same-origin" }, "POST").status, 200);
  assert.equal(ask("/api/projects", {}, "POST").status, 200, "a tool on this computer");
  for (const host of ["studio.example.com", "abc.trycloudflare.com", "192.168.1.5:4800", "127.0.0.1.example.com", ""])
    for (const path of ["/create", "/api/projects", "/files/three/a.js"])
      assert.equal(ask(path, { host }).status, 403, host + path);
});

test("another website can neither call the app, read its files nor show it in a frame", () => {
  const other = { origin: "https://example.com", "sec-fetch-site": "cross-site", referer: "https://example.com/" };
  for (const method of ["GET", "POST", "PUT"]) {
    assert.equal(ask("/api/projects", other, method).status, 403);
    assert.equal(ask("/api/projects", { "sec-fetch-site": "cross-site" }, method).status, 403);
    assert.equal(ask("/api/projects", { origin: "null" }, method).status, 403, "a sandboxed scene");
  }
  assert.equal(ask("/api/projects", { "sec-fetch-site": "none" }, "POST").status, 403);
  assert.equal(ask("/files/p/a/output.mp4", other).status, 403);
  assert.equal(ask("/files/kit/fx.js", { "sec-fetch-site": "cross-site", referer: app + "/p/a" }).status, 200);
  assert.equal(ask("/create").headers.get("content-security-policy"), "frame-ancestors 'self'");
});
