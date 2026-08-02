import { json, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { reconcilePendingExecutions } from "@/lib/execution/reconcile";

export async function POST() {
  return route(async () => {
    enforceRateLimit({ key: "reconciliation-run", limit: 3, windowMs: 60_000 });
    return json({ results: await reconcilePendingExecutions(20) });
  });
}
