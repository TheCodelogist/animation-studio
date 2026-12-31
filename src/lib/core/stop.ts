// The Stop button. Everything a job starts (agents, hidden browsers, ffmpeg, paid requests) listens to the job's signal.
import { AsyncLocalStorage } from "node:async_hooks";
import type { ChildProcess } from "node:child_process";

export class Stopped extends Error {
  constructor() {
    super("Stopped. What was finished before is still there.");
  }
}

const job = new AsyncLocalStorage<AbortSignal>();
export const withStop = <T>(signal: AbortSignal, work: () => T) => job.run(signal, work);
/** the signal of the job this code runs in; undefined outside a job */
export const stopSignal = () => job.getStore();
export const isStopped = () => !!job.getStore()?.aborted;
export function checkStopped() {
  if (isStopped()) throw new Stopped();
}

/** runs `end` when the user stops the job; the answer takes it back */
export function onStop(end: () => void) {
  const signal = job.getStore();
  if (signal?.aborted) end();
  signal?.addEventListener("abort", end, { once: true });
  return () => signal?.removeEventListener("abort", end);
}

/** The caller still waits for "close": files are put back only when the program no longer writes to them. */
export function endOnStop<T extends ChildProcess>(p: T): T {
  let force: ReturnType<typeof setTimeout> | undefined;
  const off = onStop(() => {
    p.kill();
    force = setTimeout(() => p.kill("SIGKILL"), 5000);
  });
  p.once("close", () => {
    off();
    clearTimeout(force);
  });
  return p;
}
