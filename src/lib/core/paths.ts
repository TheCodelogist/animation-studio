// Where the files of the app are, and reading and writing them as JSON. Imports nothing of the app: everything may use it.
import fs from "node:fs";
import path from "node:path";

export const ROOT = process.cwd();
export const PROJECTS = path.join(ROOT, "projects");
export const STORY = path.join(ROOT, "story");
fs.mkdirSync(PROJECTS, { recursive: true });

export const dir = (id: string) => {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error("bad project id"); // ids come from URLs: never let one walk out of projects/
  return path.join(PROJECTS, id);
};
export const readJSON = <T>(p: string, fallback: T): T => {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return fallback;
  }
};
export const writeJSON = (p: string, v: unknown) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 1));
};
