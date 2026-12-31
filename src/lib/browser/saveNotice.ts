export async function checkedJson(response: Response, fallback: string) {
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || result.error)
    throw new Error(typeof result?.error === "string" && result.error.trim() ? result.error : fallback);
  return result;
}

export const notices = new EventTarget();
let pending: ReturnType<typeof setTimeout> | undefined;
let revision = 0;

// A later edit cancels any pending success, including one still in flight.
export async function withSave<T>(write: () => Promise<T>, settle = false) {
  const current = ++revision;
  clearTimeout(pending);
  try {
    const result = await write();
    const saved = () => notices.dispatchEvent(new CustomEvent("save", { detail: "" }));
    if (current === revision) {
      if (settle) pending = setTimeout(saved, 450);
      else saved();
    }
    return result;
  } catch (error) {
    clearTimeout(pending);
    notices.dispatchEvent(
      new CustomEvent("save", { detail: error instanceof Error ? error.message : "Could not save" }),
    );
    throw error;
  }
}

// Match the API's { error } convention so callers can retain inline feedback.
export function saveJson(url: string, init: RequestInit, settle = false) {
  return withSave(async () => checkedJson(await fetch(url, init), "Could not save"), settle).catch((error) => ({
    error: error instanceof Error ? error.message : "Could not save",
  }));
}
