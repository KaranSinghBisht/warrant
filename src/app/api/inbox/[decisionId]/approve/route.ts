import { approveDecision } from "@/lib/inbox/service";
import { json, parseUuid, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

/**
 * The operator identity is NOT taken from the request — the authenticated single-tenant
 * operator is stamped server-side (see OPERATOR_LABEL). Accepting a client-supplied name would make
 * the "approved by" record meaningless.
 */
export async function POST(_req: Request, ctx: { params: Promise<{ decisionId: string }> }) {
  return route(async () => {
    const { decisionId: rawDecisionId } = await ctx.params;
    const decisionId = parseUuid(rawDecisionId, "decision id");
    enforceRateLimit({ key: `inbox-approve:${decisionId}`, limit: 5, windowMs: 60_000 });
    const purchase = await approveDecision(decisionId);
    return json(purchase);
  });
}
