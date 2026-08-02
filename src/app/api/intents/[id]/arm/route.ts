import { armIntent } from "@/lib/prava/arm";
import { json, parseUuid, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return route(async () => {
    // Arming creates a real Prava payment session; don't let it be spammed.
    enforceRateLimit({ key: "intent-arm", limit: 6, windowMs: 60_000 });
    const { id: rawId } = await ctx.params;
    const id = parseUuid(rawId, "intent id");
    const result = await armIntent(id);
    return json(result);
  });
}
