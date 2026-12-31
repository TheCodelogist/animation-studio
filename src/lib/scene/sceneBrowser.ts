// The browser check: a scene must open in a real browser, sealed off from the network, and draw the same frame every time.
import { checkStopped, onStop } from "../core/stop";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { readSample, reviewFrames, type ReviewPlan, seekError, validateReview } from "./directionChecks";
import { type Timing } from "./sceneVersions";
import { dir, readJSON } from "../core/server";

// ---- the browser check: the page must reach READY with no error
// a page of scene code may only talk to this app's file server: anything else (another site, the network) is cut off
export async function sealed(
  b: import("playwright").Browser,
  base: string,
  viewport: { width: number; height: number },
) {
  const page = await b.newPage({ viewport });
  await page.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(base + "/files/")
      ? r.continue()
      : r.abort(),
  );
  return page;
}
export async function launch() {
  checkStopped();
  const b = await open();
  onStop(() => void b.close().catch(() => {}));
  return b;
}
async function open() {
  const args = [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--use-angle=" + (process.platform === "darwin" ? "metal" : "default"),
    "--hide-scrollbars",
  ];
  try {
    return await chromium.launch({ channel: "chrome", headless: true, args });
  } catch {
    return chromium.launch({ headless: true, args });
  }
}
// The sandboxed scene cannot fetch the editor's saved holds itself.
export async function applySavedCamera(page: Page, id: string) {
  const cam = readJSON<{ shots?: unknown[] }>(path.join(dir(id), "edit", "camera.json"), {});
  await page.evaluate((shots) => {
    (window as unknown as { __edit: { shots: unknown[] } }).__edit.shots = shots;
  }, cam.shots ?? []);
}

export class SceneFailure extends Error {}

// Bound the transfer before Playwright serialises anything from the scene.
async function reviewData(page: Page, frame?: number, names?: string[]) {
  const json = await page.evaluate(
    ({ frame, names }) => {
      const { __review } = window as unknown as {
        __review: { info(): unknown; sample(frame: number, names: string[], compare: boolean): unknown };
      };
      const result = JSON.stringify(
        frame == null ? __review.info() : __review.sample(frame, names ?? [], names == null),
      );
      if (!result || result.length > (frame == null ? 2_000_000 : 32_768))
        throw new Error("Invalid or oversized review data");
      return result;
    },
    { frame, names },
  );
  return JSON.parse(json) as unknown;
}

export async function readPlan(page: Page, frames: number) {
  if (!(await page.evaluate("window.META?.direction !== undefined"))) return;
  return validateReview(await reviewData(page), frames);
}

export async function sampleFrame(page: Page, frame: number, plan: ReviewPlan) {
  const names = [
    ...new Set(
      plan.events
        .filter((e) => frame >= e.from && frame <= e.to)
        .map((e) => e.target ?? e.subject)
        .filter((name) => plan.targets.has(name)),
    ),
  ].slice(0, 16);
  return readSample(await reviewData(page, frame, names), frame, names);
}

async function checkSeeks(page: Page, plan: ReviewPlan) {
  if (plan.frames < 2) return;
  const last = plan.frames - 1,
    middle = Math.floor(last / 2);
  const anchors = new Set([middle, plan.payoff ?? plan.events[0]?.contact ?? plan.events[0]?.from ?? 0]);
  for (const f of anchors) {
    const capture = async () => readSample(await reviewData(page, f), f, []).pixels;
    const pair = async () => {
      await page.evaluate("window.__edit.seek(0)");
      const a = await capture();
      await page.evaluate(`window.__edit.seek(${f === last ? middle : last} / 30)`);
      return [a, await capture()];
    };
    const [a, b] = await pair();
    if (a.every((v, i) => v === b[i])) continue;
    const [c, d] = await pair();
    const error = seekError(f, a, b, c, d);
    if (error) throw new SceneFailure(error);
  }
}

export async function checkScene(base: string, id: string) {
  return (await inspectScene(base, id)).errors;
}

export async function inspectScene(base: string, id: string) {
  let timing: Timing = {};
  const b = await launch();
  try {
    const page = await sealed(b, base, { width: 540, height: 960 }),
      errs: string[] = [];
    page.on("pageerror", (e) => errs.push(String(e.stack ?? e)));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errs.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400 && /\.(js|json)(\?|$)/.test(r.url()) && !r.url().includes("/edit/camera.json"))
        errs.push(`${r.status()} ${r.url()}`);
    }); // a missing module, not a favicon
    await page.goto(`${base}/files/p/${id}/scene/index.html?review=1`);
    await page
      .waitForFunction("window.READY || window.SCENE_ERROR", null, { timeout: 120000 })
      .catch(() => errs.push("scene was not ready within 120 s"));
    const err = await page.evaluate("window.SCENE_ERROR || null").catch(() => null);
    if (err) errs.unshift(String(err));
    if (!errs.length) {
      // a few frames across the video must render too
      const n = await page.evaluate<number>("window.FRAMES");
      if (!Number.isSafeInteger(n) || n < 1 || n > 24 * 3600 * 30) return { errors: ["Invalid frame count"], timing };
      const probes = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.floor(k * (n - 1)));
      try {
        const plan = await readPlan(page, n);
        timing = { audio: plan?.audio, duration: n / 30 };
        if (plan) {
          await applySavedCamera(page, id);
          await checkSeeks(page, plan);
          // Check the action frames again after repairs, including the final round.
          for (const f of new Set([...probes, ...reviewFrames(plan).stills])) await sampleFrame(page, f, plan);
        } else {
          for (const f of probes)
            await page.evaluate(`window.renderAt(${f} / 30)`).catch((e) => errs.push(`frame ${f}: ${e}`));
        }
      } catch (e) {
        errs.push(String(e));
      }
    }
    return { errors: errs.slice(0, 8), timing };
  } finally {
    await b.close();
  }
}
