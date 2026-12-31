// Every file a video produced, grouped by pipeline step, for the editor's Files tab.
import fs from "node:fs";
import path from "node:path";
import { deleteRecord } from "./projectStore";
import { dir } from "../core/server";

export type FileEntry = { path: string; bytes: number; mtime: string; count?: number };
const GROUPS: [string, RegExp][] = [
  ["Script", /^(FACTS\.md|SCRIPT\.md|narration\.txt|story_panel\/)/],
  ["Sound effects", /^audio\/sfx\//],
  ["Voice", /^(audio\/|words\.json)/],
  ["Scene", /^(scene\/|versions\/|versions\.json)/],
  ["Edits", /^(edit\/|chat\.json|refs\/)/],
  ["Render", /^(out\/|output(-4k)?\.mp4)/],
];
const COLLAPSE = ["out/frames", "out/frames-4k"]; // thousands of frames: one row with a count

export function listFiles(id: string) {
  const root = dir(id),
    out: FileEntry[] = [];
  const walk = (rel: string) => {
    for (const f of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${f.name}` : f.name,
        abs = path.join(root, r);
      if (f.isDirectory()) {
        if (COLLAPSE.includes(r)) {
          const names = fs.readdirSync(abs);
          out.push({
            path: r + "/",
            bytes: names.reduce((s, n) => s + fs.statSync(path.join(abs, n)).size, 0),
            mtime: fs.statSync(abs).mtime.toISOString(),
            count: names.length,
          });
        } else walk(r);
      } else {
        const st = fs.statSync(abs);
        out.push({ path: r, bytes: st.size, mtime: st.mtime.toISOString() });
      }
    }
  };
  walk("");
  const groups: Record<string, FileEntry[]> = {};
  for (const e of out.sort((a, b) => a.path.localeCompare(b.path))) {
    const g = GROUPS.find(([, re]) => re.test(e.path))?.[0] ?? "Project";
    (groups[g] ??= []).push(e);
  }
  return {
    folder: root,
    groups: ["Script", "Voice", "Scene", "Edits", "Render", "Project"]
      .filter((g) => groups[g])
      .map((g) => ({ name: g, files: groups[g] })),
  };
}

export function deleteProject(id: string) {
  fs.rmSync(dir(id), { recursive: true, force: true });
  deleteRecord(id);
}
