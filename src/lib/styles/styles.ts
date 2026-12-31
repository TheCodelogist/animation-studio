// Styles: the general ones (styles/styles.json) and the saved ones, with the example scenes the agent studies.
import fs from "node:fs";
import path from "node:path";
import { getSavedStyle, type SavedStyle, styleCopyDir } from "../core/db";
import { readJSON, ROOT } from "../core/server";
import { MY_STYLES } from "./styleGallery";

export type Style = {
  id: string;
  name: string;
  group: string;
  prompt: string;
  example?: string;
  base?: string;
  examples?: string[];
};
/** the general styles (styles/styles.json) */
export const styles = (): Style[] => readJSON(path.join(ROOT, "styles", "styles.json"), []);
/** a saved style as a Style: id "co<n>"; it builds on a general style (its prompt, examples and reference) when one is set */
export function savedStyle(c: SavedStyle): Style {
  const base = c.base ? styles().find((x) => x.id === c.base) : undefined;
  const own = fs.existsSync(styleCopyDir(c.id)) ? [styleCopyDir(c.id)] : []; // saved from a video: the copy of its scene leads
  const look =
    c.prompt ||
    (own.length
      ? "match the saved example animation exactly: its palette, shapes, line, lighting, type and motion."
      : "");
  return {
    id: `my${c.id}`,
    name: c.name,
    group: MY_STYLES,
    base: base?.id,
    examples: own,
    prompt: base
      ? `${base.prompt}\nSAVED LOOK "${c.name}" (on top of the style above; where they differ, this wins): ${look}`
      : `SAVED LOOK "${c.name}": ${look}`,
  };
}
/** a general style or a saved one ("co<n>") by id */
export function findStyle(id: string | undefined): Style | undefined {
  if (!id) return undefined;
  const m = /^my(\d+)$/.exec(id),
    c = m ? getSavedStyle(Number(m[1])) : null;
  return c ? savedStyle(c) : styles().find((x) => x.id === id);
}

// every finished base animation of a style: styles/<id>/example, example-2, ... (each new one builds on all of them)
export function exampleDirs(s?: Style): string[] {
  if (!s) return [];
  if (s.examples?.length) return [...s.examples, ...exampleDirs(s.base ? { ...s, examples: undefined } : undefined)];
  const root = path.join(ROOT, "styles", s.base ?? s.id); // a saved style uses the examples of the style it builds on
  const found = fs.existsSync(root)
    ? fs
        .readdirSync(root)
        .filter((d) => d.startsWith("example") && fs.statSync(path.join(root, d)).isDirectory())
        .sort()
    : [];
  return found.map((d) => path.join(root, d));
}
