import fs from "node:fs";
import { Readable } from "node:stream";

/** a file as an answer, read bit by bit, with range requests (players ask for parts) */
export function fileResponse(req: Request, f: string, headers: Record<string, string>) {
  const size = fs.statSync(f).size,
    m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
  const head = { "accept-ranges": "bytes", "cache-control": "no-store", ...headers };
  const stream = (start = 0, end = size - 1) =>
    Readable.toWeb(fs.createReadStream(f, { start, end })) as ReadableStream;
  if (!m) return new Response(size ? stream() : null, { headers: { ...head, "content-length": String(size) } });
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])),
    end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end)
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  return new Response(stream(start, end), {
    status: 206,
    headers: { ...head, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
  });
}
