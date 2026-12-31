// The ready-made animations. samples/ is a part of the app (in git) and never changes while it runs. When the app starts,
// each sample is copied once into projects/ (the user's own folder, not in git), where it opens, changes and renders like any
// other animation. The settings row "samples" remembers what was copied: a sample the user deletes does not come back.
import fs from "node:fs";
import path from "node:path";
import { dataDir, db } from "../core/db";
import { dir, readJSON, ROOT, type Project } from "../core/server";

export function installSamples() {
  const root = path.join(ROOT, "samples");
  if (!fs.existsSync(root)) return;
  const row = db().prepare("select value from settings where key = 'samples'").get() as { value: string } | undefined;
  const known = new Set<string>(JSON.parse(row?.value ?? "[]"));
  for (const id of fs.readdirSync(root)) {
    const sample = readJSON<Project | null>(path.join(root, id, "project.json"), null);
    if (!sample || known.has(id)) continue;
    if (!fs.existsSync(dir(id))) {
      const copy = path.join(dataDir(), "new-sample"); // moved in one step: a half copied sample is never listed
      fs.rmSync(copy, { recursive: true, force: true });
      fs.cpSync(path.join(root, id), copy, { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
      const made = new Date(sample.created); // one time for all files: nothing looks changed after the voice or the poster
      for (const f of fs.readdirSync(copy, { recursive: true }) as string[])
        fs.utimesSync(path.join(copy, f), made, made);
      fs.renameSync(copy, dir(id));
    }
    known.add(id);
  }
  db()
    .prepare("insert or replace into settings (key, value) values ('samples', ?)")
    .run(JSON.stringify([...known]));
}
