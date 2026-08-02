import { confirmMandate } from "@/lib/prava/arm";
import { json, parseUuid, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const { id: rawId } = await ctx.params;
    const id = parseUuid(rawId, "intent id");
    enforceRateLimit({ key: `intent-confirm:${id}`, limit: 30, windowMs: 60_000 });
    const mandateId = await confirmMandate(id);
    return json({ active: Boolean(mandateId), mandateId });
  });
}
