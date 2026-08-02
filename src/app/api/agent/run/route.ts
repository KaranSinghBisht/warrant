import { z } from "zod";
import { getIntent } from "@/lib/intents/service";
import { auroraStoreView } from "@/lib/agent/store-view";
import { runShopper } from "@/lib/agent/shopper";
import { json, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  intentId: z.uuid(),
  productId: z.string().min(1).max(120),
  goal: z.string().min(3).max(500).optional(),
});

export async function POST(req: Request) {
  return route(async () => {
    // Each run costs two model calls and (on approval) a real Prava charge against a card
    // with a daily transaction cap — bound it.
    enforceRateLimit({ key: "agent-run", limit: 12, windowMs: 60_000 });
    const { intentId, productId, goal } = bodySchema.parse(await req.json());
    const intent = await getIntent(intentId);
    if (!intent) return json({ error: "intent not found" }, 404);
    if (intent.status !== "active") {
      return json({ error: `intent is not active (status: ${intent.status})` }, 409);
    }
    const result = await runShopper({
      intentId,
      storeView: auroraStoreView(),
      productId,
      goal: goal ?? intent.intentText,
    });
    return json(result);
  });
}
