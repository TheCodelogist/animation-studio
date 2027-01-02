import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// A project file cannot grant permission to skip a build. Lose the checkpoint
// on process restart, successful delivery, or any change to inputs or outputs.
type Checkpoint = { key: string; round: number; changed: string[]; skipped: string[] };
const pending = new Map<string, Checkpoint>();

export function sceneFiles(project: string) {
  const scene = path.join(project, "scene");
  const files = new Map<string, number>();
  if (fs.realpathSync(scene) !== scene) throw new Error("Linked scenes are not supported.");
  for (const name of fs.readdirSync(scene)) {
    if (/^[\w.-]+\.m?js$/.test(name) && name !== "words.js")
      files.set(name, fs.lstatSync(path.join(scene, name)).ctimeMs);
  }
  return files;
}

export function changedFiles(before: Map<string, number>, after: Map<string, number>) {
  return [...new Set([...before.keys(), ...after.keys()])].filter((name) => before.get(name) !== after.get(name));
}

export function sceneRetry(project: string, brief: string, examples: string, style?: string) {
  // Synthetic voices and brand files can be rewritten with identical contents.
  const fingerprint = (scene: boolean) => {
    const hash = createHash("sha256").update(brief.replaceAll(path.basename(examples), "<examples>"));
    function visit(file: string, name: string) {
      const stat = fs.lstatSync(file, { throwIfNoEntry: false });
      if (!stat) return;
      if (stat.isDirectory()) {
        for (const child of fs.readdirSync(file).sort()) {
          if (child.startsWith(".") || /^(data|settings\.local\.json|.*\.local\.json)$/i.test(child))
            throw new Error("Unsupported checkpoint input");
          visit(path.join(file, child), name + "/" + child);
        }
      } else {
        if (!stat.isFile() || stat.nlink !== 1) throw new Error("Unsafe checkpoint input");
        hash.update(JSON.stringify([name, stat.size]));
        if (!/^(words\.json|scene\/(words\.js|index\.html)|brand\/|examples\/)/.test(name)) {
          hash.update(JSON.stringify([stat.ino, stat.mtimeMs, stat.ctimeMs]));
        } else {
          if (stat.size > 16 * 1024 * 1024) throw new Error("Oversized checkpoint input");
          hash.update(fs.readFileSync(file));
        }
      }
    }
    try {
      if (scene) {
        if (!fs.lstatSync(path.join(project, "scene", "shotplan.js"), { throwIfNoEntry: false })?.isFile()) return;
        visit(path.join(project, "scene"), "scene");
        return hash.digest("hex");
      }
      for (const name of ["words.json", "narration.txt", "SCRIPT.md", "FACTS.md", "versions.json", "refs", "brand"])
        visit(path.join(project, name), name);
      const edit = path.join(project, "edit");
      if (fs.lstatSync(edit, { throwIfNoEntry: false })?.isSymbolicLink()) return;
      for (const name of ["camera.json", "timewarp.json"]) visit(path.join(edit, name), "edit/" + name);
      visit(examples, "examples");
      visit(path.resolve(project, "../../kit"), "kit");
      if (style && /^[\w-]+$/.test(style)) visit(path.resolve(project, "../../styles", style), "style");
      return hash.digest("hex");
    } catch {
      return;
    } // Fall back to a normal build and its usual jail checks.
  };
  const inputs = fingerprint(false);
  const key = () => {
    const scene = fingerprint(true);
    return inputs && scene ? inputs + scene : undefined;
  };
  const saved = pending.get(project);
  pending.delete(project);
  const resume = saved && saved.key === key() ? saved : undefined;
  const skipped = new Set(resume?.skipped);
  return {
    resume,
    skipped,
    remember(round: number, changed: string[]) {
      const current = key();
      pending.delete(project);
      if (!current) return;
      if (pending.size >= 64) {
        const oldest = pending.keys().next();
        if (!oldest.done) pending.delete(oldest.value);
      }
      pending.set(project, { key: current, round, changed, skipped: [...skipped] });
    },
    clear() {
      pending.delete(project);
    },
  };
}
