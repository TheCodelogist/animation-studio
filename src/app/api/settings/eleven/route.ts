// What the user's ElevenLabs key can use: text-to-speech models and the account's voices (with preview clips)
import { getSettings } from "@/lib/core/server";

export async function GET(req: Request) {
  const key = getSettings().elevenKey;
  if (!key) return Response.json({ error: "Add your ElevenLabs key first." }, { status: 400 });
  const what = new URL(req.url).searchParams.get("what");
  const get = (u: string) => fetch(`https://api.elevenlabs.io${u}`, { headers: { "xi-api-key": key } });
  // ElevenLabs says why (e.g. "missing the permission models_read"): show it instead of a bare status
  const fail = async (r: Response) =>
    Response.json(
      { error: `ElevenLabs ${r.status}: ${(await r.json().catch(() => null))?.detail?.message ?? "check the key."}` },
      { status: 400 },
    );
  if (what === "models") {
    const r = await get("/v1/models");
    if (!r.ok) return fail(r);
    const l: { model_id: string; name: string; description?: string; can_do_text_to_speech?: boolean }[] =
      await r.json();
    return Response.json(
      l
        .filter((m) => m.can_do_text_to_speech)
        .map((m) => ({ id: m.model_id, name: m.name, description: m.description ?? "" })),
    );
  }
  const r = await get("/v2/voices?page_size=100");
  if (!r.ok) return fail(r);
  const j: {
    voices: {
      voice_id: string;
      name: string;
      preview_url?: string;
      labels?: Record<string, string>;
      category?: string;
    }[];
  } = await r.json();
  return Response.json(
    j.voices.map((v) => ({
      id: v.voice_id,
      name: v.name,
      preview: v.preview_url ?? "",
      tags: Object.values(v.labels ?? {})
        .slice(0, 4)
        .join(" · "),
      category: v.category ?? "",
    })),
  );
}
