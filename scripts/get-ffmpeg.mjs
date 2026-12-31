// Runs after "npm install": downloads ffmpeg, the separate program that joins the pictures and the sound of a video.
// These builds are plain GPL 3. Others (such as the one ffmpeg-static has for Apple Silicon) contain "nonfree" parts, which nobody may pass on.
// A new version: change RELEASE and copy the sums from the release page.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const RELEASE = "https://github.com/shaka-project/static-ffmpeg-binaries/releases/download/n8.1.2-2/";
const BUILDS = {
  "darwin-arm64": ["ffmpeg-osx-arm64", "bae78d9849a6e99eadcc83872f4de68adbd149d0847290bbada612d25c12f15e"],
  "darwin-x64": ["ffmpeg-osx-x64", "241c8d5718ceb8b6741887cc13b70cf2b07bf5393356407c83fafe798d0b0930"],
  "linux-arm64": ["ffmpeg-linux-arm64", "6e7b1d7d1aa8c35e3fedd78a140aa0968717aeb7386ecfb0ee00773d9f0a4503"],
  "linux-x64": ["ffmpeg-linux-x64", "9eac5b2b5076db5ff853a6fa0dcd6b8de7d0cac8481eadda6c47cd935825f1ee"],
  "win32-x64": ["ffmpeg-win-x64.exe", "e86f2793c73ae6ab4256428a7b5a75a3d323fcd743a7272a948e77f916a87da0"],
};
BUILDS["win32-arm64"] = BUILDS["win32-x64"]; // Windows on ARM runs x64 programs

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/.ffmpeg"),
  file = path.join(folder, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"),
  build = BUILDS[`${process.platform}-${process.arch}`],
  sum = (bytes) => createHash("sha256").update(bytes).digest("hex");
if (!build)
  console.warn("No ready-made ffmpeg for this computer: install ffmpeg yourself, the app uses the one on the PATH.");
else if (!fs.existsSync(file) || sum(fs.readFileSync(file)) !== build[1]) {
  const r = await fetch(RELEASE + build[0], { signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`ffmpeg could not be downloaded: HTTP ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (sum(bytes) !== build[1]) throw new Error("The downloaded ffmpeg is not the expected file. Try again.");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(file + ".part", bytes, { mode: 0o755 });
  fs.renameSync(file + ".part", file);
}
