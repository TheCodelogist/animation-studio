// "Inspiration": ten video ideas inside a niche, a fresh set on every press (shown ones are excluded)
import { brandContext } from "@/lib/core/brand";
import { PROJECTS } from "@/lib/core/server";
import { agentCall } from "@/lib/agents/agents";

const IDEAS = {
  type: "object",
  properties: { ideas: { type: "array", items: { type: "string" } } },
  required: ["ideas"],
};
export async function POST(req: Request) {
  const b = await req.json();
  const theme = String(b.theme ?? "")
    .trim()
    .slice(0, 200);
  if (!theme) return Response.json({ error: "Type a niche first." }, { status: 400 });
  const context = brandContext();
  const exclude: string[] = (b.exclude ?? []).slice(-30);
  try {
    const r = await agentCall<{ ideas: string[] }>("animation", {
      what: "helper:ideas",
      cwd: PROJECTS,
      tools: "",
      schema: IDEAS,
      prompt:
        `Give 10 ideas for short animated "how it works" / explainer videos in this niche: ${theme}.\n` +
        (context ? context + "\n" : "") +
        `Each idea is one line, under 90 characters, a concrete question or event a viewer knows from daily life (e.g. "Why a kettle switches itself off when the water boils"). ` +
        `Write them in the language of the niche text. Do not repeat or rephrase these: ${JSON.stringify(exclude)}`,
    });
    return Response.json({ ideas: (r.data?.ideas ?? []).slice(0, 10) });
  } catch (e) {
    return Response.json({ error: String((e as Error).message) }, { status: 500 });
  }
}
