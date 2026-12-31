import path from "node:path";
import { parse, type Node } from "acorn";
import { unwarp } from "../../../kit/timewarp.js";
import type { TimeMap } from "../sound/soundSync";

// These names are relative to source/, never to the repository. Shared modules
// must additionally be reachable from the scene entry point.
export function allowedSource(name: string) {
  if (
    name.length > 240 ||
    name
      .split("/")
      .some(
        (part) =>
          !/^[\w-][\w.-]*$/.test(part) ||
          /^(data|projects|node_modules|settings[^/]*)(\.|$)|(?:^|[-_.])(?:tokens?|secrets?|credentials?)(?:[-_.]|$)/i.test(
            part,
          ),
      )
  )
    return false;
  return /^(?:scene\/index\.html|brand\/logo\.js|(?:scene|kit|styles|jsm)\/.+\.m?js|three\/three\.(?:module|core)\.js|geo\/(?:land|countries)-(?:10|50|110)m\.json|narration\.txt|SCRIPT\.md|words\.json|audio\/(?:voice\.wav|music\.(?:wav|mp3|m4a)|sfx\/[\w-]+\.wav))$/.test(
    name,
  );
}

export function resolveImport(from: string, spec: string) {
  const name =
    spec === "three"
      ? "three/three.module.js"
      : spec.startsWith("three/addons/")
        ? "jsm/" + spec.slice("three/addons/".length)
        : /^\.\.?\//.test(spec)
          ? path.posix.join(path.posix.dirname(from), spec)
          : /^(kit|styles)\//.test(spec)
            ? spec
            : "";
  if (!allowedSource(name) || !/\.m?js$/.test(name)) throw new Error(`Unsupported import in ${from}: ${spec}`);
  return name;
}

// Parse without evaluating project code. Stage chooses optional modules at
// runtime. Keep those edges lazy until the isolated browser requests one.
export function moduleGraph(html: string, load: (name: string) => string) {
  const files = new Set<string>(),
    lazy = new Set<string>();
  function visit(name: string) {
    if (files.has(name)) return;
    files.add(name);
    const code = load(name);
    if (name.endsWith(".json")) return;
    scan(name, code);
  }
  function scan(from: string, code: string) {
    const tree = parse(code, { ecmaVersion: "latest", sourceType: "module" });
    function walk(node: Node) {
      const n = node as import("acorn").AnyNode;
      if (n.type === "ImportDeclaration" || n.type === "ExportNamedDeclaration" || n.type === "ExportAllDeclaration") {
        if (n.source) visit(resolveImport(from, String(n.source.value)));
      } else if (n.type === "ImportExpression" && n.source.type === "Literal") {
        const name = resolveImport(from, String(n.source.value));
        if (from === "kit/stage.js") lazy.add(name);
        else visit(name);
      }
      // Map helpers use import(new URL(..., import.meta.url).href), sometimes via a variable.
      if (n.type === "NewExpression" && n.callee.type === "Identifier" && n.callee.name === "URL") {
        const arg = n.arguments[0];
        if (arg?.type === "Literal" && typeof arg.value === "string" && /^(\.\.\/)+geo\//.test(arg.value)) {
          const name = arg.value.replace(/^(\.\.\/)+/, "");
          if (!allowedSource(name)) throw new Error("Unsupported map file.");
          visit(name);
        }
      }
      for (const value of Object.values(n)) {
        if (Array.isArray(value)) {
          for (const child of value) if (child?.type) walk(child);
        } else if (value?.type) walk(value);
      }
    }
    walk(tree);
  }
  for (const script of html.matchAll(/<script\b[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const src = /\bsrc=["']([^"']+)["']/.exec(script[0].split(">")[0]);
    if (src) visit(resolveImport("scene/index.html", src[1]));
    else scan("scene/index.html", script[1]);
  }
  return {
    files,
    request(name: string) {
      if (lazy.has(name)) visit(name);
      return files.has(name);
    },
  };
}

export type Chunk = { text: string; from: number; to: number };
export function subtitles(chunks: Chunk[], frames: number, map: TimeMap = null) {
  const millis = (frame: number) => Math.round(1000 * Math.max(0, Math.min(frames / 30, unwarp(map, frame / 30))));
  const time = (ms: number) => new Date(ms).toISOString().slice(11, 23).replace(".", ",");
  let out = "",
    i = 0;
  for (const c of chunks) {
    const start = millis(c.from),
      end = millis(c.to + 1); // kit's last frame is inclusive
    const text = c.text.replace(/\s+/g, " ").trim();
    if (text && end > start) out += `${++i}\n${time(start)} --> ${time(end)}\n${text}\n\n`;
  }
  return out;
}
