// Pull only the relevant passages from the installed process at run time.
import fs from "node:fs";
import path from "node:path";
import { STORY } from "../core/server";

const read = (file: string) => fs.readFileSync(path.join(STORY, file), "utf8").replaceAll("\r\n", "\n");

function excerpt(text: string, start: string, end?: string) {
  const i = text.indexOf(start);
  const j = end ? text.indexOf(end, i + start.length) : -1;
  if (i < 0 || (end && j < 0)) throw new Error(`Missing story reference near ${start}`);
  return text.slice(i, j < 0 ? undefined : j).trim();
}

function section(file: string, title: string) {
  const text = excerpt(read(file), "## " + title);
  return text.split("\n## ")[0].trim();
}

export const promptSection = (title: string) => section("prompts.md", title);
export const flagDefinitions = () => excerpt(promptSection("Diagnosis"), "- `misleading`");
const processSection = (title: string) => section("PROCESS.md", title);
const pattern = (title: string) => section("patterns.md", title);
const craft = (...points: number[]) =>
  read("craft-rules.md")
    .split("\n")
    .filter((line) => points.includes(Number(/^(\d+)\./.exec(line)?.[1])))
    .join("\n");

export function references(step: string) {
  const format = (start: string, end?: string) => excerpt(promptSection("Item formats"), start, end);
  const hook = () => format("**Hook**", "**Story frame pitch**");
  const frame = () => format("**Story frame pitch**", "**First 10 seconds**");
  const shape = () => processSection("Script methods");
  switch (step) {
    case "facts":
      return [excerpt(processSection("1. Facts"), "Build or verify")];
    case "frames":
      return [
        shape(),
        processSection("2. Story"),
        frame(),
        pattern("Categories"),
        pattern("Skeletons"),
        craft(4, 5, 7),
      ];
    case "hooks":
      return [
        shape(),
        processSection("3. Hooks").replace(/Each hook must fit[^]*?\n\n/, "\n\n"),
        hook(),
        pattern("Openings"),
        craft(1, 2),
      ];
    case "writer:replace":
      return [shape(), hook(), frame(), excerpt(processSection("2. Story"), "**Write frames")];
    case "writer:openings":
      return [hook(), format("**First 10 seconds**", "**Full script**"), pattern("Openings"), craft(1, 2)];
    case "writer:full":
    case "writer:variants": {
      const script = processSection("6. Write");
      return [
        shape(),
        excerpt(script, "In every draft", "Write the winner"),
        promptSection("Visual planning"),
        step === "writer:full" ? excerpt(script, "Write the winner", "Then 2-3") : excerpt(script, "Then 2-3"),
        step === "writer:full" ? pattern("Middle") : format("**Full script**"),
        pattern("Endings"),
        craft(3, 8, 10, 12),
        excerpt(processSection("7. Gate"), "**Global English"),
        excerpt(read("gate.py"), "script.json:", "\n\nLimits"),
      ];
    }
    default:
      return [];
  }
}
