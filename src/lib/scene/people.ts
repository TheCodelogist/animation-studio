// The 3D people (kit/people/*.js) can be left out of a copy of the app: scripts/get-people.mjs downloads them the first time something needs them.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import files from "../../../kit/people/files.json";
import { ROOT } from "../core/server";

const missing = () => Object.keys(files).some((name) => !fs.existsSync(path.join(ROOT, "kit/people", name)));
let running: Promise<void> | undefined;

/** true for a /files/kit/ path that is one of the downloadable people modules */
export const isPeopleFile = (rest: string[]) =>
  rest.length === 2 && rest[0] === "people" && Object.hasOwn(files, rest[1]);

/** downloads the people once; everyone who asks meanwhile waits for the same download */
export async function ensurePeople(log?: (s: string) => void) {
  if (!missing()) return;
  log?.("Downloading the 3D people (up to 57 MB, only once)");
  running ??= new Promise<void>((resolve, reject) => {
    execFile(
      process.execPath,
      [path.join(ROOT, "scripts", "get-people.mjs")],
      { cwd: ROOT, timeout: 20 * 60_000 },
      (error, _out, stderr) =>
        error
          ? reject(
              new Error(
                /^Error: (.+)$/m.exec(stderr)?.[1] ??
                  /Error: (.+)/.exec(stderr)?.[1] ??
                  "Could not download the 3D people. Try again.",
              ),
            )
          : resolve(),
    );
  }).finally(() => {
    running = undefined;
  });
  await running;
}
