// Prefer the saved copy, example or reference still before scanning project posters.
import fs from "node:fs";
import path from "node:path";
import { findStyle } from "@/lib/styles/styles";
import { styleCopyDir } from "@/lib/core/db";
import { ROOT, dir, listProjects } from "@/lib/core/server";

function stillOf(id: string): string | null {
  const s = findStyle(id);
  if (!s) return null;
  const m = /^my(\d+)$/.exec(id),
    cands: string[] = [];
  if (m) cands.push(path.join(styleCopyDir(Number(m[1])), "poster.jpg"));
  const root = path.join(ROOT, "styles", s.base ?? s.id);
  const reference = path.join(root, "reference", "preview.webp");
  if (id.startsWith("newgen-") && fs.existsSync(reference)) return reference;
  if (fs.existsSync(root))
    for (const d of fs
      .readdirSync(root)
      .filter((x) => x.startsWith("example"))
      .sort())
      cands.push(path.join(root, d, "preview.jpg"), path.join(root, d, "poster.jpg"));
  cands.push(reference);
  const still = cands.find((f) => fs.existsSync(f));
  if (still) return still;
  const p = listProjects().find((x) => x.style === id && fs.existsSync(path.join(dir(x.id), "poster.jpg")));
  return p ? path.join(dir(p.id), "poster.jpg") : null;
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const f = stillOf(id);
  if (!f) return new Response("no still", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(f)), {
    headers: {
      "content-type": f.endsWith(".webp") ? "image/webp" : "image/jpeg",
      "cache-control": /^my\d+$/.test(id) ? "private, no-store" : "private, max-age=3600",
    },
  });
}
