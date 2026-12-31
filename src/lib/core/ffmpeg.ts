// Where ffmpeg is: the build that scripts/get-ffmpeg.mjs downloaded, else the one installed on this computer.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export function ffmpegPath() {
  const p = path.join(process.cwd(), "node_modules", ".ffmpeg", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  if (fs.existsSync(p)) return p; // the same encoders on every computer
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    /* not on PATH */
  }
  throw new Error("ffmpeg not found. Run the Start file again.");
}
