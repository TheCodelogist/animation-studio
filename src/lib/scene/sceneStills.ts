// Review stills: pictures across the video plus measured problems, for the agent to look at.
import fs from "node:fs";
import path from "node:path";
import { type Page } from "playwright";
import {
  overlapWarnings,
  reviewFrames,
  type ReviewPlan,
  reviewSheets,
  reviewWarnings,
  type Sample,
  sheetLayout,
} from "./directionChecks";
import { styleFolder } from "./sceneBrief";
import { applySavedCamera, launch, readPlan, sampleFrame, SceneFailure, sealed } from "./sceneBrowser";
import { dir, frameOf, type Project } from "../core/server";

// ---- visual review: stills across the video + measured problems -> the agent looks at the pictures and fixes what is wrong.
// (The first real run had a wall filling a third of the frame, roof pillars across a close-up and cropped labels: all
// invisible to the "does it load" check.)
// two rules: something touching the lens (30 % of the view within 0.6 m), or a big near object (45 % within 2 m)
async function isBlocked(page: import("playwright").Page, t: number) {
  const [a, b] = await page.evaluate<number[]>(
    `window.blocked ? [window.blocked(${t}, 0.6), window.blocked(${t}, 2)] : [0, 0]`,
  );
  if (a >= 0.3) return `${Math.round(a * 100)}% of the view is covered by something within 0.6 m of the lens`;
  if (b >= 0.45) return `${Math.round(b * 100)}% of the view is covered by something within 2 m of the lens`;
  return "";
}
const stillName = (frame: number) => `t${String(+(frame / 30).toFixed(2)).padStart(6, "0")}.jpg`;

// Composite in the sealed page. Preserve the rendered overlay and aspect ratio.
// The original JPEGs remain available for fine details such as label clipping.
async function contactSheet(page: Page, frames: number[], landscape: boolean) {
  const layout = sheetLayout(frames.length, landscape);
  const url = await page.evaluate(
    ({ frames, columns, rows, width, height }) => {
      const canvas = document.createElement("canvas");
      canvas.width = columns * width;
      canvas.height = rows * height;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      const edit = (window as unknown as { __edit: { seek(t: number): void } }).__edit;
      const gl = document.getElementById("gl") as HTMLCanvasElement;
      const overlay = document.getElementById("overlay") as HTMLCanvasElement;
      frames.forEach((f, i) => {
        edit.seek(f / 30);
        const x = (i % columns) * width,
          y = Math.floor(i / columns) * height;
        ctx.drawImage(gl, x, y, width, height);
        ctx.drawImage(overlay, x, y, width, height);
      });
      return canvas.toDataURL("image/jpeg", 0.93);
    },
    { frames, ...layout },
  );
  return Buffer.from(url.split(",")[1], "base64");
}

export async function reviewStills(p: Project, base: string, round: number) {
  const out = path.join(dir(p.id), "review", `round-${round}`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const b = await launch();
  try {
    const fr = frameOf(p),
      page = await sealed(b, base, { width: Math.round(fr.W / 2), height: Math.round(fr.H / 2) });
    await page.goto(`${base}/files/p/${p.id}/scene/index.html?review=1`);
    await page.waitForFunction("window.READY || window.SCENE_ERROR", null, { timeout: 120000 });
    const error = await page.evaluate("window.SCENE_ERROR || null");
    if (error) throw new SceneFailure(String(error));
    await applySavedCamera(page, p.id);
    const frames = await page.evaluate<number>("window.FRAMES");
    if (!Number.isSafeInteger(frames) || frames < 1 || frames > 24 * 3600 * 30)
      throw new SceneFailure("Invalid frame count");
    const n = frames / 30;
    const count = Math.max(6, Math.min(12, Math.round(n / 5)));
    const sheets: string[] = [],
      blocked: string[] = [],
      samples: Sample[] = [];
    let candidates = [
      ...new Set([0, ...Array.from({ length: count }, (_, i) => Math.floor(((i + 0.5) * frames) / count)), frames - 1]),
    ];
    let plan: ReviewPlan | undefined, payoff: number | undefined;
    try {
      plan = await readPlan(page, frames);
      if (plan) {
        const schedule = reviewFrames(plan);
        candidates = schedule.stills;
        for (const f of schedule.scan) {
          const { brightness, boxes } = await sampleFrame(page, f, plan);
          samples.push({ frame: f, brightness, boxes });
        }
      } else {
        // Legacy plans can declare a payoff without direction metadata.
        const frame = await page.evaluate<number>("window.TIMEWARP ? null : window.META?.payoff");
        if (Number.isSafeInteger(frame) && frame >= 0 && frame < frames) {
          payoff = frame;
          if (!candidates.includes(frame)) candidates.push(frame);
          candidates.sort((a, b) => a - b);
        }
      }
    } catch (e) {
      throw new SceneFailure(String(e));
    }
    const warnings = plan ? reviewWarnings(plan, samples, styleFolder(p) ?? "", p.format === "long") : [];
    const blockedFrames: number[] = [];
    for (const frame of candidates) {
      const t = frame / 30,
        why = await isBlocked(page, t);
      if (why) {
        blocked.push(`${+t.toFixed(2)}s: ${why}`);
        blockedFrames.push(frame);
      }
      const url = String(await page.evaluate(`(window.__edit.seek(${t}), window.__edit.shot())`));
      fs.writeFileSync(path.join(out, stillName(frame)), Buffer.from(url.split(",")[1], "base64"));
    }
    let clashes: string[] = [];
    if (plan) {
      const found = [];
      for (const frame of candidates.length <= 16
        ? candidates
        : Array.from({ length: 16 }, (_, i) => candidates[Math.round((i * (candidates.length - 1)) / 15)]))
        found.push({
          frame,
          found: JSON.parse(
            await page.evaluate(
              ({ overlaps }) => {
                const result = JSON.stringify(
                  (window as unknown as { __review: { overlaps(frame: number): unknown } }).__review.overlaps(overlaps),
                );
                return result.length > 32_768 ? "null" : result;
              },
              { overlaps: frame },
            ),
          ) as unknown,
        });
      clashes = overlapWarnings(found);
    }
    const groups = reviewSheets(candidates, plan ?? { payoff, events: [] }, blockedFrames);
    const tiles: string[] = [];
    for (const [i, group] of groups.entries()) {
      const name = `sheet-${i + 1}.jpg`;
      const file = path.join(out, name);
      fs.writeFileSync(file, await contactSheet(page, group, p.format === "long"));
      sheets.push(path.relative(dir(p.id), file));
      tiles.push(`${name}: ${group.map(stillName).join(", ")}`);
    }
    let guide = `Inspect every tile in order, left to right then down. Names give seconds. Zoom in by opening only uncertain originals in review/round-${round}/.\n${tiles.join("\n")}\n`;
    // a denser blocking scan (every second) catches short shots the stills miss
    const stamps = new Set(blockedFrames.map((f) => f / 30));
    for (let t = 0.5; t < n; t += 1) {
      const why = await isBlocked(page, t);
      if (why && !stamps.has(t)) blocked.push(`${t}s: ${why}`);
    }
    // A long blocked shot can produce thousands of identical measurements.
    // Keep representative timestamps inline and all measurements accessible.
    if (blocked.length) {
      const examples =
        blocked.length <= 12
          ? blocked
          : Array.from({ length: 12 }, (_, i) => blocked[Math.round((i * (blocked.length - 1)) / 11)]);
      guide += `Camera blocked at ${blocked.length} samples: ${examples.join("; ")}.\n`;
      if (examples !== blocked) {
        fs.writeFileSync(path.join(out, "blocked.txt"), blocked.join("\n"));
        guide += `All affected times: review/round-${round}/blocked.txt. Check affected spans.\n`;
      }
    }
    if (clashes.length)
      guide += `Objects passing through each other, measured ("scenery" has no name). Move, turn or shrink one so they only touch. Leave what belongs inside, like a plant in its pot:\n${clashes.slice(0, 24).join("\n")}\n`;
    return {
      sheets,
      guide: guide + advisory(warnings),
      count: candidates.length,
      blocked: blocked.length,
      timing: { duration: n, audio: plan?.audio },
    };
  } finally {
    await b.close();
  }
}

function advisory(warnings: string[]) {
  if (!warnings.length) return "";
  // Avoid filling the prompt with repeated warnings about one long hold or caption style.
  const counts = new Map<string, number>();
  const examples = warnings
    .filter((w) => {
      const key = w.replace(/^[\d.s–]+ /, "");
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts.get(key)! <= 3;
    })
    .slice(0, 32);
  return `Advisory measurements. Check against the stills and the intended style. Keep deliberate choices and saved camera holds intact.\n${examples.join("\n")}\n`;
}
