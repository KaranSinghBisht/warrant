import { denyDecision } from "@/lib/inbox/service";
import { json, parseUuid, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

/** Authenticated operator identity is stamped server-side. */
export async function POST(_req: Request, ctx: { params: Promise<{ decisionId: string }> }) {
  return route(async () => {
    const { decisionId: rawDecisionId } = await ctx.params;
    const decisionId = parseUuid(rawDecisionId, "decision id");
    enforceRateLimit({ key: `inbox-deny:${decisionId}`, limit: 5, windowMs: 60_000 });
    return json(await denyDecision(decisionId));
  });
}
