import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import people from "../../../kit/people/files.json";
import type { Agent } from "./chat";

const slash = (s: string) => s.replaceAll(path.sep, "/");
const runtime = ["scene/index.html", "scene/words.js"];
const outputs = ["narration.txt", "edit/request.json"];
const configuration =
  /(?:^|\/)(?:\.(?:claude|codex|agents|git|gemini|agy|antigravity)|hooks?(?:\.json)?|settings(?:\.[\w-]+)*\.json)(?:\/|$)/i;

function writable(name: string) {
  return outputs.includes(name) || (/^scene\/[^./][^/]*\.js$/.test(name) && !runtime.includes(name.toLowerCase()));
}

function privatePath(name: string) {
  return /(?:^|\/)(?:settings\.local\.json|\.env[^/]*|data)(?:\/|$)/i.test(name);
}

// Never retain tool output. A command mentioning a denied path counts as an
// attempt even if the OS blocked it. Ignore prose and the contents of safe reads.
export function deniedRead(line: string, projectId: string, root = "") {
  let activity = line;
  try {
    const event = JSON.parse(line);
    const item = event?.item ?? event;
    if (item?.type === "agent_message" && !/\b(?:read|opened|accessed)\b/i.test(item.text)) return false;
    activity = JSON.stringify(event, (key, value) => (key === "aggregated_output" ? undefined : value));
  } catch {
    /* stderr or plain text audit line */
  }
  let s = activity.replace(/\\+/g, "/");
  // The app may itself be in a folder called Projects: judge paths from the app's own folder on.
  if (root)
    s = s.replace(
      new RegExp(root.replace(/\\/g, "/").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w.-])", "gi"),
      "",
    );
  if (/(?:^|[^\w.-])(?:settings\.local\.json\b|\.env[\w.-]*|data\/)/i.test(s)) return true;
  return [...s.matchAll(/(?:^|[^\w.-])(projects|\.\.)\/+(?:\.\/+)*([\w-]+)(?=\/|["'\s]|$)/gi)].some(
    ([, parent, id]) =>
      id !== projectId && !(parent === ".." && ["kit", "styles", "three", "jsm", "geo", "projects"].includes(id)),
  );
}

type Entry = { kind: "dir" | "file" | "unsafe"; hash: string; mtime: number; mode: number; backup?: string };
type Tree = Map<string, Entry>;

// Hash large renders in bounded memory. Use copy-on-write backups where supported.
function digest(file: string, buf: Buffer) {
  const hash = createHash("sha256"),
    fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    let n;
    while ((n = fs.readSync(fd, buf)) > 0) hash.update(buf.subarray(0, n));
    return hash.digest("hex");
  } finally {
    fs.closeSync(fd);
  }
}

// Only the index, never database files or their contents. An unpacked app may
// have no git executable or index.
function trackedData(root: string) {
  if (!fs.existsSync(path.join(root, ".git"))) return;
  try {
    return createHash("sha256")
      .update(
        execFileSync("git", ["ls-files", "--cached", "-z", "--", "data/"], {
          cwd: root,
          stdio: ["ignore", "pipe", "ignore"],
        }),
      )
      .digest("hex");
  } catch {
    return;
  }
}

type Scope = "claude" | "app" | "stage";
function snapshot(root: string, project: string, scope: Scope, backup?: string) {
  if (fs.realpathSync(root) !== root) throw new Error("Animation jail requires a real workspace.");
  const staged = scope === "stage";
  const tree: Tree = new Map(),
    buf = Buffer.allocUnsafe(256 * 1024);
  const visit = (file: string) => {
    const name = slash(path.relative(root, file));
    if (!staged && [".git", ".next", "node_modules", "tsconfig.tsbuildinfo"].includes(name)) return;
    if (privatePath(name)) {
      if (staged || file.startsWith(project + path.sep) || /^(kit|styles)\//.test(name)) {
        if (backup) throw new Error("Animation jail rejected a private path in a readable folder.");
        tree.set(file, { kind: "unsafe", hash: "", mtime: 0, mode: 0 });
      }
      return;
    }
    const st = fs.lstatSync(file);
    // Don't inspect other videos. The app may be running jobs in them at the same time.
    if (!staged && path.dirname(file) === path.join(root, "projects") && file !== project && st.isDirectory()) return;
    const entry: Entry = { kind: "dir", hash: "", mtime: st.mtimeMs, mode: st.mode };
    tree.set(file, entry);
    if (st.isDirectory()) {
      for (const child of fs.readdirSync(file)) visit(path.join(file, child));
    } else if (st.isFile() && st.nlink === 1) {
      entry.kind = "file";
      entry.hash = digest(file, buf);
      if (backup) {
        entry.backup = path.join(backup, String(tree.size));
        fs.copyFileSync(file, entry.backup, fs.constants.COPYFILE_FICLONE);
      }
    } else {
      if (backup) throw new Error("Animation jail requires regular files without links: " + name);
      entry.kind = "unsafe";
    }
  };
  for (const child of fs.readdirSync(root)) visit(path.join(root, child));
  return tree;
}

// The app may download the 3D people (src/lib/scene/people.ts) while an agent works: a new file with exactly the known content is no edit.
function downloaded(root: string, file: string, entry?: Entry) {
  const name = slash(path.relative(path.join(root, "kit/people"), file));
  return entry?.kind === "file" && Object.hasOwn(people, name) && people[name as keyof typeof people] === entry.hash;
}

function changes(project: string, before: Tree, after: Tree, scope: Scope) {
  const root = path.resolve(project, "../..");
  const restore = new Set<string>(),
    edits: string[] = [];
  let unsafe = false;
  for (const file of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(file),
      now = after.get(file);
    if (
      old &&
      now &&
      old.kind === now.kind &&
      old.mode === now.mode &&
      (old.kind === "dir" || (old.hash === now.hash && old.mtime === now.mtime))
    )
      continue;
    if (scope !== "stage" && !old && downloaded(root, file, now)) continue;
    const rel = slash(path.relative(project, file));
    const regular = (!old || old.kind === "file") && (!now || now.kind === "file");
    if (scope !== "app" && regular && writable(rel) && after.get(path.dirname(file))?.kind === "dir") {
      edits.push(file);
      continue;
    }
    restore.add(file);
    // Only ordinary files and new folders can be discarded independently.
    const name = slash(path.relative(root, file));
    const extraFolder = !old && now?.kind === "dir" && !writable(rel);
    if (
      (!regular && !extraFolder) ||
      configuration.test(name) ||
      (name.startsWith("projects/") && rel.startsWith("../")) ||
      (scope === "app" && writable(rel))
    )
      unsafe = true;
  }
  return { restore, edits, unsafe };
}

function revert(before: Tree, after: Tree, restore: Set<string> | string[]) {
  // Remove children first, then rebuild parents before files. In particular,
  // unlink a replacement symlink before restoring anything below it.
  for (const file of [...restore].reverse()) {
    const now = after.get(file);
    if (now && !(before.get(file)?.kind === "dir" && now.kind === "dir"))
      fs.rmSync(file, { recursive: true, force: true });
  }
  for (const file of restore) {
    const old = before.get(file);
    if (old) {
      if (old.kind === "dir") fs.mkdirSync(file, { recursive: true });
      else fs.copyFileSync(old.backup!, file, fs.constants.COPYFILE_EXCL);
      fs.chmodSync(file, old.mode);
      fs.utimesSync(file, old.mtime / 1000, old.mtime / 1000);
    }
  }
}

function verifyRestored(before: Tree, files: Set<string>) {
  const buf = Buffer.allocUnsafe(256 * 1024);
  for (const file of files) {
    const old = before.get(file);
    const st = fs.lstatSync(file, { throwIfNoEntry: false });
    if (
      old
        ? !st?.isFile() ||
          st.nlink !== 1 ||
          st.mode !== old.mode ||
          Math.abs(st.mtimeMs - old.mtime) > 0.001 ||
          fs.realpathSync(file) !== file ||
          digest(file, buf) !== old.hash
        : st
    )
      throw new Error("Animation jail could not verify a restored file.");
  }
}

export function skippedMessage(files: Set<string>) {
  const names = [...files].slice(0, 3).map((name) => name.replace(/[\r\n]/g, " ").slice(0, 100));
  return "Skipped changes to " + names.join(", ") + (files.size > 3 ? " and " + (files.size - 3) + " more" : "") + ".";
}

export type Workspace = { cwd: string; root: string; images: string[] };

// Mirror the paths in the scene contract.
// Copy verified backups, never follow a link or recurse into a private directory.
function stageProject(root: string, project: string, stage: string, before: Tree, style?: string) {
  const cwd = path.join(stage, "projects", path.basename(project));
  const refs = ["kit"];
  if (style && /^[\w-]+$/.test(style)) refs.push("styles/" + style);
  for (const [file, entry] of before) {
    const name = slash(path.relative(root, file));
    const reference = refs.some((ref) => name === ref || name.startsWith(ref + "/"));
    if (!reference && file !== project && !file.startsWith(project + path.sep)) continue;
    if (name.split("/").some((part) => part.startsWith(".") || /^(?:AGENTS|CLAUDE)\.md$/i.test(part))) continue;
    // The full review draft includes unchecked Remix values. Agents receive
    // only the approved projection in their prompt and temporary helpers.
    if (file === path.join(project, "project.json")) continue;
    const dest = path.join(stage, name);
    if (entry.kind === "dir") fs.mkdirSync(dest, { recursive: true });
    else {
      fs.copyFileSync(entry.backup!, dest, fs.constants.COPYFILE_FICLONE);
      if (reference) fs.chmodSync(dest, 0o444);
    }
  }
  return cwd;
}

function applyEdits(project: string, cwd: string, edits: string[], after: Tree) {
  for (const file of edits) {
    const dest = path.join(project, path.relative(cwd, file));
    const parent = path.dirname(dest);
    const current = fs.lstatSync(dest, { throwIfNoEntry: false });
    if (fs.realpathSync(parent) !== parent || (current && (!current.isFile() || current.nlink !== 1)))
      throw new Error("Animation jail rejected an unsafe destination.");
    if (!after.has(file)) fs.unlinkSync(dest);
    else fs.copyFileSync(file, dest, fs.constants.COPYFILE_FICLONE);
  }
}

export type AuditLine = (line: string) => void;

// The caller defers its own log and usage writes until this comparison finishes.
export async function verifyCodexRun<T>(
  root: string,
  project: string,
  images: string[],
  log: ((s: string) => void) | undefined,
  run: (observe: AuditLine, workspace: Workspace) => Promise<T>,
  { agent = "codex", style, skipped }: { agent?: Agent; style?: string; skipped?: Set<string> } = {},
): Promise<T> {
  if (
    path.dirname(project) !== path.join(root, "projects") ||
    fs.realpathSync(project) !== project ||
    !/^[a-z0-9-]+$/.test(path.basename(project)) ||
    !fs.statSync(project).isDirectory()
  )
    throw new Error("Animation jail requires a real project folder.");
  // Both output directories must be real directories before taking the snapshot.
  for (const dir of ["edit", "scene"]) {
    const folder = path.join(project, dir);
    const stat = fs.lstatSync(folder, { throwIfNoEntry: false });
    if (!stat) fs.mkdirSync(folder);
    else if (!stat.isDirectory()) throw new Error("Animation jail requires real output directories.");
  }
  const tmp = fs.realpathSync(os.tmpdir());
  if (tmp === root || tmp.startsWith(root + path.sep))
    throw new Error("Animation jail needs a temporary directory outside the app.");
  const backup = fs.mkdtempSync(path.join(tmp, "animation-backup-"));
  let stage: string | undefined;
  try {
    const scope = agent === "claude" ? "claude" : "app";
    const before = snapshot(root, project, scope, backup),
      tracked = trackedData(root);
    if (!before.has(project)) throw new Error("Animation jail could not snapshot this project.");
    if (agent !== "claude") stage = fs.mkdtempSync(path.join(tmp, "animation-workspace-"));
    const cwd = stage ? stageProject(root, project, stage, before, style) : project;
    const initial = stage ? snapshot(stage, cwd, "stage") : before;
    // CLI image arguments are read by the client before the command sandbox.
    const attachments = images.map((input) => {
      const file = path.resolve(project, input);
      const relative = path.relative(project, file);
      if (
        !file.startsWith(project + path.sep) ||
        initial.get(path.join(cwd, relative))?.kind !== "file" ||
        !/\.(?:png|jpe?g|webp)$/i.test(file)
      )
        throw new Error("Animation jail rejected an image outside the project or in a protected path.");
      return relative;
    });
    let completed = false,
      denied = false,
      attempt = "";
    try {
      const result = await run(
        (line) => {
          if (denied || !deniedRead(line, path.basename(project), stage ?? root)) return;
          denied = true;
          // The command or path itself, so a stopped job can be understood. Never its output.
          try {
            const e = JSON.parse(line);
            attempt = String(e.item?.command ?? e.file_path ?? e.path ?? "").slice(0, 300);
          } catch {
            /* plain text line */
          }
        },
        { root: stage ?? root, cwd, images: attachments },
      );
      completed = true;
      return result;
    } finally {
      finish();
    }

    function finish() {
      const after = snapshot(root, project, scope);
      const real = changes(project, before, after, scope);
      const violations = [...real.restore].map((file) => slash(path.relative(root, file)));
      try {
        revert(before, after, real.restore);
        const final = stage ? snapshot(stage, cwd, "stage") : after;
        const work = stage ? changes(cwd, initial, final, "stage") : real;
        if (stage) for (const file of work.restore) violations.push(slash(path.relative(stage, file)));
        if (tracked !== trackedData(root))
          throw new Error("Animation jail detected a change in tracked private file names. Check the Git index.");
        const changed = work.edits.some((file) => initial.get(file)?.hash !== final.get(file)?.hash);
        if (denied || real.unsafe || work.unsafe || (completed && violations.length && !changed))
          throw new Error(
            "Animation jail violation." +
              (violations.length ? " Blocked changes to " + violations.slice(0, 5).join(", ") + "." : "") +
              (denied ? " Detected a denied file read or attempt." : ""),
          );
        if (real.restore.size) verifyRestored(before, real.restore);
        if (stage) {
          applyEdits(project, cwd, work.edits, final);
          fs.rmSync(stage, { force: true, recursive: true });
          if (fs.lstatSync(stage, { throwIfNoEntry: false }))
            throw new Error("Animation jail could not remove its workspace.");
          stage = undefined;
        }
      } catch (error) {
        // Roll back in-place edits and any partially copied files before retrying a failed restore.
        const current = snapshot(root, project, scope);
        const rollback = changes(project, before, current, "claude");
        revert(before, current, rollback.edits);
        revert(before, current, rollback.restore);
        for (const name of violations) log?.("[jail] reverted " + name);
        if (attempt) log?.("[jail] denied: " + attempt);
        throw error;
      }
      if (!violations.length) return;
      const names = violations.map((name) => name.replace("projects/" + path.basename(project) + "/", ""));
      if (completed && skipped) {
        for (const name of names) skipped.add(name);
      } else {
        try {
          log?.(skippedMessage(new Set(names)));
        } catch {
          // A log failure must not replace the agent's error or undo its edits.
        }
      }
    }
  } finally {
    try {
      if (stage) fs.rmSync(stage, { force: true, recursive: true });
    } finally {
      fs.rmSync(backup, { force: true, recursive: true });
    }
  }
}
