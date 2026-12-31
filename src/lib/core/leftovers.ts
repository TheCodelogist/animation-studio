// An agent outlives an app that crashed or was closed, and would go on changing a scene that is already put back.
// Every agent leaves its process number in data/agents/ while it runs; the next start of the app ends those still there.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, type ChildProcess } from "node:child_process";
import { endOnStop } from "./stop";

const folder = () => path.join(process.cwd(), "data", "agents");

export function trackAgent<T extends ChildProcess>(p: T, name: string): T {
  if (!p.pid) return p; // it did not start: the caller hears "error"
  const file = path.join(folder(), String(p.pid));
  fs.mkdirSync(folder(), { recursive: true });
  fs.writeFileSync(file, `${process.pid} ${name}`);
  p.once("close", () => fs.rmSync(file, { force: true }));
  return endOnStop(p);
}

/** shortcut: uses `ps`, so on Windows a leftover agent ends by itself; add tasklist when that is a problem there */
export function stopLeftovers() {
  for (const pid of fs.existsSync(folder()) ? fs.readdirSync(folder()) : []) {
    const file = path.join(folder(), pid),
      [app, name] = fs.readFileSync(file, "utf8").split(" ");
    let now = "";
    try {
      now = execFileSync("ps", ["-o", "ppid=,command=", "-p", pid], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      /* it has ended */
    }
    if (now && now.split(/\s+/)[0] === app) continue; // its app still runs
    if (name && now.includes(name))
      try {
        process.kill(Number(pid), "SIGKILL");
      } catch {
        /* it has just ended */
      }
    fs.rmSync(file, { force: true });
  }
}
