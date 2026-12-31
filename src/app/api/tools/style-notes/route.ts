import { MAX_NOTES } from "@/lib/projects/referenceImages";
import { describeReferences } from "@/lib/styles/styleNotes";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  try {
    return Response.json({
      description: await describeReferences(b?.refs, String(b?.notes ?? "").slice(0, MAX_NOTES)),
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
