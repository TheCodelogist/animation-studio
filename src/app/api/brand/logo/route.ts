// The logo of the brand kit, for the app's own pages.
import fs from "node:fs";
import path from "node:path";
import { logoFile } from "@/lib/core/brand";

const TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
export async function GET() {
  const f = logoFile();
  if (!f) return new Response("no logo", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(f)), {
    headers: { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream", "cache-control": "no-cache" },
  });
}
