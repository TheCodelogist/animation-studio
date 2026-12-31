// One record per video (table projects), its last job (jobs) and what it cost (spends), in data/app.db.
// The folder projects/<id>/ keeps the files the agents and the render work on: text, scene code, sound, pictures, video.
// A folder with a project.json and no record (a sample, or a video copied in from another folder) is read in once; from then on only
// the record counts and the old files stay as they were.
import fs from "node:fs";
import path from "node:path";
import { db } from "../core/db";
import { lookFields, normaliseLook } from "../styles/look";
import { dir, PROJECTS, readJSON } from "../core/paths";
import type { Job, Project } from "../core/server";

export type Spend = {
  at: string;
  kind: "claude" | "codex" | "gemini" | "elevenlabs";
  what: string;
  units: number;
  ctx?: number;
  cached?: number;
  output?: number;
  usd: number;
};

const withLook = (p: Project): Project => ({ ...p, ...lookFields(normaliseLook(p)) });
const stamp = () => new Date().toISOString();

// ---- records
type Fields = Record<string, string | undefined>; // every field of a record as JSON, to compare and merge them
const fieldsOf = (p: object): Fields =>
  Object.fromEntries(Object.entries(p).flatMap(([k, v]) => (v === undefined ? [] : [[k, JSON.stringify(v)]])));
const loaded = new WeakMap<Project, Fields>(); // what a record held when it was read or last saved

export const recordOf = (id: string) =>
  (db().prepare("select data from projects where id = ?").get(id) as { data: string } | undefined)?.data;
export function putRecord(id: string, data: string) {
  db()
    .prepare(
      "insert into projects (id, data, updated) values (?, ?, ?) on conflict (id) do update set data = excluded.data, updated = excluded.updated",
    )
    .run(id, data, stamp());
}
function open(data: string): Project {
  const p = withLook(JSON.parse(data));
  loaded.set(p, fieldsOf(p));
  return p;
}

export function getProject(id: string): Project | null {
  const folder = dir(id); // also refuses a bad id
  if (!fs.existsSync(folder)) return null;
  const data = recordOf(id) ?? readIn(id, folder);
  return data ? open(data) : null;
}

export function listProjects(): Project[] {
  const rows = db().prepare("select id, data from projects").all() as { id: string; data: string }[];
  const records = new Map(rows.map((r) => [r.id, r.data]));
  return fs
    .readdirSync(PROJECTS)
    .flatMap((id) => {
      const data = records.get(id) ?? readIn(id, path.join(PROJECTS, id));
      return data ? [open(data)] : [];
    })
    .sort((a, b) => b.created.localeCompare(a.created));
}

// A job and a step inside it can hold the same record: each save writes only the fields its holder changed.
export function saveProject(p: Project) {
  fs.mkdirSync(dir(p.id), { recursive: true });
  const next = fieldsOf(withLook(p)),
    was = loaded.get(p),
    stored = was && recordOf(p.id);
  let merged = next;
  if (was && stored) {
    merged = fieldsOf(withLook(JSON.parse(stored)));
    for (const key of new Set([...Object.keys(was), ...Object.keys(next)]))
      if (next[key] !== was[key]) merged[key] = next[key];
  }
  const body = Object.entries(merged).flatMap(([k, v]) => (v === undefined ? [] : [`${JSON.stringify(k)}:${v}`]));
  putRecord(p.id, `{${body.join(",")}}`);
  loaded.set(p, next);
}

/** when the record or its job last changed (ms) */
export const recordTime = (id: string) =>
  Date.parse(
    (
      db()
        .prepare(
          "select max(t) t from (select updated t from projects where id = ? union all select updated from jobs where project_id = ?)",
        )
        .get(id, id) as { t: string | null }
    ).t ?? "",
  ) || 0;

export function deleteRecord(id: string) {
  db().prepare("delete from projects where id = ?").run(id);
  db().prepare("delete from jobs where project_id = ?").run(id);
  db().prepare("delete from spends where project_id = ?").run(id);
}

// ---- jobs: the last one of every video
export function storedJob(id: string): Job | null {
  const row = db().prepare("select data from jobs where project_id = ?").get(id) as { data: string } | undefined;
  return row ? JSON.parse(row.data) : null;
}
export function saveJob(id: string, job: Job) {
  db()
    .prepare(
      "insert into jobs (project_id, data, updated) values (?, ?, ?) on conflict (project_id) do update set data = excluded.data, updated = excluded.updated",
    )
    .run(id, JSON.stringify({ ...job, log: job.log?.slice(-200) }), stamp());
}

// ---- spends: what each agent call and voice job used
function addSpend(id: string, s: Spend) {
  db()
    .prepare(
      "insert into spends (project_id, at, kind, what, units, ctx, cached, output, usd) values (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .run(id, s.at, s.kind, s.what, s.units, s.ctx ?? null, s.cached ?? null, s.output ?? null, s.usd);
}
/** null = no video yet (topic suggestions): kept apart from the totals */
export function recordSpend(id: string | null, s: Omit<Spend, "at">) {
  if (id && !fs.existsSync(path.join(PROJECTS, id))) return; // deleted while the agent worked
  addSpend(id ?? ".helpers", { at: stamp(), ...s });
}
export function spendsOf(id: string): Spend[] {
  const rows = db()
    .prepare("select at, kind, what, units, ctx, cached, output, usd from spends where project_id = ? order by id")
    .all(id);
  return rows.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)) as Spend);
}

// ---- a sample, or a folder copied in: its record starts from project.json
function readIn(id: string, folder: string) {
  const file = path.join(folder, "project.json"),
    p = readJSON<Project | null>(file, null);
  if (!p) return;
  const data = JSON.stringify(p);
  db()
    .prepare("insert into projects (id, data, updated) values (?, ?, ?)")
    .run(id, data, fs.statSync(file).mtime.toISOString());
  return data;
}
