export function mmss(seconds: number) {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export async function findIdeas(
  theme: string,
  exclude: string[],
  request = fetch,
): Promise<{ ideas: string[] } | { error: string }> {
  try {
    const response = await request("/api/tools/ideas", { method: "POST", body: JSON.stringify({ theme, exclude }) });
    const result = await response.json();
    if (typeof result?.error === "string" && result.error.trim()) return { error: result.error };
    if (
      response.ok &&
      Array.isArray(result?.ideas) &&
      result.ideas.length === 10 &&
      result.ideas.every((idea: unknown) => typeof idea === "string" && idea.trim())
    ) {
      const normalized = (idea: string) => idea.trim().toLowerCase();
      const seen = new Set(exclude.map(normalized));
      const ideas = result.ideas.map(normalized);
      if (new Set(ideas).size === 10 && !ideas.some((idea: string) => seen.has(idea))) return { ideas: result.ideas };
    }
    return { error: "Could not get ten fresh ideas. Please try again." };
  } catch {
    return { error: "Could not load ideas. Check your connection and try again." };
  }
}

export const readFiles = (files: FileList | File[] | null) =>
  Promise.all(
    [...(files ?? [])].map(
      (f) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reader.onabort = () => reject(new Error("Could not read an image. Choose it again."));
          reader.readAsDataURL(f);
        }),
    ),
  );
export const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

// raw tool lines -> a sentence a non-technical user can read
export function friendly(line = "") {
  const m = /^\[(\w[\w ]*?)(?: \d+)?\]\s*(.*)$/.exec(line);
  const body = (m?.[2] ?? line).trim();
  const tool = /^· (\w+)\s*(.*)$/.exec(body);
  if (!tool) return body.length > 140 ? body.slice(0, 140) + "…" : body;
  const [, name, arg] = tool,
    file = arg.split(/[\\/]/).pop();
  if (name === "WebSearch") return `Searching the web: ${arg}`;
  if (name === "WebFetch") return "Reading a source on the web";
  if (name === "Read") return `Reading ${file}`;
  if (name === "Write" || name === "Edit") return `Writing ${file}`;
  if (name === "StructuredOutput") return "Handing in an answer";
  if (name === "Grep" || name === "Glob") return "Looking through the code";
  return "Running a check";
}
