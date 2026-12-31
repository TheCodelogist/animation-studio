import fs from "node:fs";
import path from "node:path";
import { categoryKeys, type Category, type VisualValues } from "./lookProfile";

// A scene helper can mix several categories, imports and old narration even
// when it has a single-purpose filename. Rebuild isolated modules from reviewed
// data instead. The only executable code comes from these fixed templates.
const helpers: Partial<Record<Category, string>> = {
  characters: "export const characterByName = name => characters.find(c => c.name === name);",
  colours: "export const colourFor = role => colours.find(c => c.role === role)?.hex;",
  fonts:
    'export const labelFont = (px, i = 0) => [fonts[i].weight, px + "px", JSON.stringify(fonts[i].family)].filter(Boolean).join(" ");',
};

export function remixExamples(project: string, examples: string, values: VisualValues) {
  if (
    path.dirname(examples) !== project ||
    !/^examples-[\w-]+$/.test(path.basename(examples)) ||
    fs.realpathSync(examples) !== examples ||
    !fs.lstatSync(examples).isDirectory()
  )
    throw new Error("Invalid Remix example directory.");
  const files: string[] = [];
  for (const key of categoryKeys) {
    const value = values[key];
    if (value === undefined) continue;
    const file = path.join(examples, key + ".js");
    const lines = ["export const " + key + " = " + JSON.stringify(value, null, 2) + ";"];
    if (helpers[key]) lines.push(helpers[key]);
    if (key === "captions" && values.captions) {
      const match = /^Up to (\d{1,2}) words, (\d{1,3}) characters, minimum (\d{1,2}) frames$/.exec(
        values.captions.grouping,
      );
      if (match) {
        const [, maxWords, maxChars, minFrames] = match.map(Number);
        lines.push("export const grouping = " + JSON.stringify({ maxWords, maxChars, minFrames }) + ";");
      }
    }
    fs.writeFileSync(file, lines.join("\n") + "\n", { flag: "wx", mode: 0o600 });
    files.push("./" + path.basename(examples) + "/" + key + ".js");
  }
  return files.length
    ? "Temporary reviewed helpers are in the current project folder beside narration.txt. " +
        "Read only these exact paths from the working directory. Never search parent folders for helpers. " +
        "Use them as examples only. Never import them or reference their paths in the scene.\n" +
        files.join("\n")
    : "";
}
