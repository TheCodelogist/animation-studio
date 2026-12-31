// A copy of the database once a day, in data/backup/: app-2027-01-31.db. The newest seven stay; other files there are left alone.
import fs from "node:fs";
import path from "node:path";
import { dataDir, db } from "./db";

const KEEP = 7,
  OURS = /^app-\d{4}-\d{2}-\d{2}\.db$/;

export function backupDaily(day = new Date().toISOString().slice(0, 10)) {
  const folder = path.join(dataDir(), "backup"),
    file = path.join(folder, `app-${day}.db`),
    part = file + ".part";
  if (fs.existsSync(file)) return;
  try {
    fs.mkdirSync(folder, { recursive: true });
    fs.rmSync(part, { force: true });
    db().prepare("vacuum into ?").run(part); // a whole, consistent copy while the app works
    fs.chmodSync(part, 0o600);
    fs.renameSync(part, file);
    const old = fs.readdirSync(folder).filter((f) => OURS.test(f));
    for (const f of old.sort().slice(0, -KEEP)) fs.rmSync(path.join(folder, f));
  } catch (e) {
    console.error("[backup] The daily backup of the database failed:", e);
  }
}
