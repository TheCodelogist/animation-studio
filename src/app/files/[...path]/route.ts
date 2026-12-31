// Static files for the scene page: three.js, the kit, styles, the world map data and a project's folder. Same origin as the app, so the
// editor can call the scene's window.__edit directly through the iframe.
import fs from "node:fs";
import path from "node:path";
import { ensurePeople, isPeopleFile } from "@/lib/scene/people";
import { ROOT, PROJECTS, getProject, sceneGlobals, readJSON, FONTS } from "@/lib/core/server";
import { fileResponse } from "@/lib/core/fileResponse";
import { captionEdits } from "@/lib/projects/revise";

const ROOTS: Record<string, string> = {
  three: path.join(ROOT, "node_modules/three/build"),
  jsm: path.join(ROOT, "node_modules/three/examples/jsm"),
  kit: path.join(ROOT, "kit"),
  styles: path.join(ROOT, "styles"),
  p: PROJECTS,
  geo: path.join(ROOT, "node_modules/world-atlas"), // Natural Earth country shapes (public domain) for kit/geomap.js
};
const TYPES: Record<string, string> = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".md": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".log": "text/plain; charset=utf-8",
  ".bin": "application/octet-stream",
};

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [head, ...rest] = (await params).path;
  const base = ROOTS[head];
  if (!base) return new Response("not found", { status: 404 });
  const file = path.resolve(base, ...rest);
  if (!file.startsWith(base + path.sep)) return new Response("not found", { status: 404 });
  // a scene with no saved camera edits yet: an empty list, not a 404 (the browser logs every 404 as an error)
  if (head === "p" && rest.slice(1).join("/") === "edit/camera.json" && !fs.existsSync(file))
    return Response.json(
      { version: 1, shots: [] },
      {
        headers: {
          "cache-control": "no-store",
          ...(req.headers.get("origin") === "null" ? { "access-control-allow-origin": "*" } : {}),
        },
      },
    );
  if (head === "kit" && isPeopleFile(rest) && !fs.existsSync(file)) {
    // the first scene with 3D people waits for their download
    try {
      await ensurePeople();
    } catch (e) {
      return new Response(e instanceof Error ? e.message : String(e), { status: 503 });
    }
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response("not found", { status: 404 });
  const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  // project HTML (the scene page) runs sandboxed: an opaque origin with no access to the app's API, cookies or storage.
  // Its own module scripts and files are then cross-origin requests with Origin "null"; proxy.ts only lets them through
  // when the Referer is this app, so answering them with "*" exposes nothing to other websites.
  const extra: Record<string, string> = {};
  if (head === "p" && type === "text/html") extra["content-security-policy"] = "sandbox allow-scripts";
  if (req.headers.get("origin") === "null") extra["access-control-allow-origin"] = "*";
  // Register the imported project logo with the stage, including for existing scenes.
  if (head === "p" && rest.length === 3 && rest[1] === "brand" && rest[2] === "logo.js") {
    return new Response(fs.readFileSync(file, "utf8") + "\nglobalThis.BRAND_LOGO = LOGO;\n", {
      headers: { "content-type": type, "cache-control": "no-store", ...extra },
    });
  }
  if (head === "p" && rest.length === 3 && rest[1] === "scene" && rest[2] === "index.html") {
    // this video's caption choice, read by kit/captions.js
    const c = getProject(rest[0])?.captions;
    const tw = readJSON<{ map?: unknown }>(path.join(PROJECTS, rest[0], "edit", "timewarp.json"), {}).map; // the voice at its own pace (kit/timewarp.js)
    const html = fs.readFileSync(file, "utf8");
    return new Response(
      html
        .replace("<head>", () => "<head>" + sceneGlobals(c, tw, captionEdits(rest[0])))
        .replace("</head>", FONTS + "</head>"),
      { headers: { "content-type": type, "cache-control": "no-store", ...extra } },
    );
  }
  return fileResponse(req, file, { "content-type": type, ...extra });
}
