import { isAgent } from "@/lib/agents/chat";
import { checkConnection } from "@/lib/agents/connection";

// The same origin checks as /api/settings run in proxy.ts.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!isAgent(body?.agent) || typeof body.test !== "boolean")
    return Response.json({ error: "Choose a valid agent and check." }, { status: 400 });
  return Response.json(await checkConnection(body.agent, body.test));
}
