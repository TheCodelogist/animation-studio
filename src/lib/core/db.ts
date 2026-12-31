// The app's database: one SQLite file (data/app.db) through Node's built-in node:sqlite - no extra package, no server.
// Holds the settings with the brand kit (src/lib/core/brand.ts) and the saved styles.
// Also one record per video, its last job and its costs (src/lib/projects/projectStore.ts); the files of a video stay in projects/<id>/.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ROOT } from "./paths";

/** the database file; its folder also keeps logos, saved styles and backups. Read late: tests set APP_DB after importing */
const dbFile = () => process.env.APP_DB ?? path.join(ROOT, "data", "app.db");
export const dataDir = () => path.dirname(dbFile());

const g = globalThis as unknown as { __db?: DatabaseSync; __dbShape?: string };

const SCHEMA = `
create table if not exists settings (key text primary key, value text not null);
create table if not exists projects (id text primary key, data text not null, updated text not null);
create table if not exists jobs (project_id text primary key, data text not null, updated text not null);
create table if not exists spends (id integer primary key, project_id text not null, at text not null, kind text not null, what text not null,
  units real not null, ctx real, cached real, output real, usd real not null);
create index if not exists spends_project on spends (project_id);
create table if not exists saved_styles (id integer primary key, name text not null, base text not null default '',
  prompt text not null default '', created text not null, video text);
`;

export function db() {
  if (g.__db) {
    // this file changed under a running server: dev reloads keep the open connection
    if (g.__dbShape !== SCHEMA) g.__db.exec(SCHEMA);
    g.__dbShape = SCHEMA;
    return g.__db;
  }
  const file = dbFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const d = new DatabaseSync(file);
  // for this user of the computer only. SQLite gives its -wal and -shm files the same rights
  if (file !== ":memory:")
    for (const f of [file, file + "-wal", file + "-shm"]) if (fs.existsSync(f)) fs.chmodSync(f, 0o600);
  d.exec("pragma journal_mode = wal;");
  d.exec(SCHEMA);
  g.__db = d;
  g.__dbShape = SCHEMA;
  return d;
}

export const now = () => new Date().toISOString();

// ---- saved styles: a name, an optional general style it builds on, its own description, and (when saved from a video) the
// video it came from, whose scene was copied (styleCopyDir).
export type SavedStyle = {
  id: number;
  name: string;
  base: string;
  prompt: string;
  created: string;
  video: string | null;
};
export const listSavedStyles = () =>
  db().prepare("select * from saved_styles order by name collate nocase").all() as SavedStyle[];
/** where a style saved from a video keeps its copy of that video's scene (git-ignored data/) */
const stylesRoot = () => path.join(dataDir(), "styles");
export const styleCopyDir = (id: number) => path.join(stylesRoot(), `my${id}`, "example");
export const getSavedStyle = (id: number) =>
  (db().prepare("select * from saved_styles where id = ?").get(id) as SavedStyle | undefined) ?? null;
type StyleFields = { id?: number; name: string; base: string; prompt: string; video?: string | null };
export function saveStyle(f: StyleFields) {
  const name = f.name.trim().slice(0, 60),
    prompt = f.prompt.trim().slice(0, 4000),
    base = f.base.trim().slice(0, 64);
  if (!name) throw new Error("Give the style a name.");
  const video = f.id ? getSavedStyle(f.id)?.video : f.video;
  if (!prompt && !base && !video) throw new Error("Describe the look, or pick a general style it builds on.");
  if (f.id) {
    if (
      !Number(
        db()
          .prepare("update saved_styles set name = ?, base = ?, prompt = ? where id = ?")
          .run(name, base, prompt, f.id).changes,
      )
    )
      throw new Error("No such style.");
    return f.id;
  }
  return Number(
    db()
      .prepare("insert into saved_styles (name, base, prompt, created, video) values (?, ?, ?, ?, ?)")
      .run(name, base, prompt, now(), f.video ?? null).lastInsertRowid,
  );
}

// Stage the complete scene before changing the row. Keep the previous example until SQLite commits.
export function saveStyleSnapshot(fields: StyleFields, copy: (dir: string) => void) {
  const d = db();
  fs.mkdirSync(stylesRoot(), { recursive: true });
  const work = fs.mkdtempSync(path.join(stylesRoot(), ".save-"));
  const staged = path.join(work, "example"),
    previous = path.join(work, "previous");
  let committed = false;
  try {
    copy(staged);
    d.exec("begin immediate");
    let destination = "",
      promoted = false,
      createdFolder = false;
    try {
      const id = saveStyle(fields);
      destination = styleCopyDir(id);
      createdFolder = !!fs.mkdirSync(path.dirname(destination), { recursive: true });
      if (fs.existsSync(destination)) fs.renameSync(destination, previous);
      fs.renameSync(staged, destination);
      promoted = true;
      d.exec("commit");
      committed = true;
      return id;
    } catch (error) {
      if (promoted) fs.renameSync(destination, staged);
      if (fs.existsSync(previous)) fs.renameSync(previous, destination);
      if (createdFolder) fs.rmdirSync(path.dirname(destination));
      throw error;
    } finally {
      if (!committed) d.exec("rollback");
    }
  } finally {
    // If restoring the old example itself failed, leave its backup intact.
    if (committed || !fs.existsSync(previous)) {
      try {
        fs.rmSync(work, { recursive: true, force: true });
      } catch {
        /* Cleanup cannot undo a committed save. */
      }
    }
  }
}
