// The brand kit: the name, colours, logo and description every video is made with.
import { brandKit, setBrandKit, setBrandName, setLogo } from "@/lib/core/brand";
import { defaultAgentName } from "@/lib/core/server";

export const GET = () => Response.json({ agent: defaultAgentName(), brand: brandKit() });

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  try {
    if (typeof b?.name === "string") setBrandName(b.name);
    else if (b?.brand) setBrandKit(b.brand);
    else if (b && "logo" in b) setLogo(b.logo ? String(b.logo) : null);
    else return Response.json({ error: "Nothing to change." }, { status: 400 });
    return Response.json({ ok: true, brand: brandKit() });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
