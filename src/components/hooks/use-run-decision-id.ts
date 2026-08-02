"use client";

import { useEffect, useState } from "react";
import { getJSON } from "@/components/lib/fetcher";
import type { Decision, Purchase, RunDetail } from "@/components/lib/types";

/**
 * Resolves the decisionId for a just-completed run so the console can fetch its full
 * receipt. None of a run's own events carry decisionId directly for every verdict, so this
 * follows the shortest reliable path per verdict:
 *   block    -> the incident-recording "error" event's data.decisionId (always present)
 *   approve  -> the purchaseId from the run's prava_charge event, resolved against
 *               /api/ledger (Purchase rows carry decisionId); if execution failed before a
 *               purchase row could be written (e.g. a Prava outage), falls back to any
 *               event carrying data.decisionId directly
 *   escalate -> /api/inbox, matched by runId (Decision rows carry both)
 * Best-effort: if resolution fails, callers just don't get a receipt — the trace replay
 * is the primary content either way.
 */
export function useRunDecisionId(runId: string, verdict: string, detail: RunDetail | null): string | null {
  // Tagged with the run it was resolved for, so a new run's stale id is never returned and
  // we never have to setState synchronously inside the effect (which cascades renders).
  const [resolved, setResolved] = useState<{ forRunId: string; decisionId: string } | null>(null);

  useEffect(() => {
    if (!detail) return;
    let cancelled = false;
    const commit = (id: string) => {
      if (!cancelled) setResolved({ forRunId: runId, decisionId: id });
    };

    async function resolve() {
      if (verdict === "block") {
        const hit = detail!.events.find((e) => e.kind === "error" && typeof e.data?.decisionId === "string");
        if (hit) commit(hit.data!.decisionId as string);
        return;
      }
      if (verdict === "approve") {
        const chargeHit = detail!.events.find((e) => typeof e.data?.purchaseId === "string");
        const purchaseId = chargeHit?.data?.purchaseId as string | undefined;
        if (purchaseId) {
          const ledger = await getJSON<Purchase[]>("/api/ledger");
          if (cancelled) return;
          const purchase = ledger.find((p) => p.id === purchaseId);
          if (purchase) {
            commit(purchase.decisionId);
            return;
          }
        }
        // No purchase row (execution failed before one could be written) — fall back to
        // any event carrying decisionId directly, same shape as the block path.
        const errorHit = detail!.events.find((e) => typeof e.data?.decisionId === "string");
        if (errorHit) commit(errorHit.data!.decisionId as string);
        return;
      }
      if (verdict === "escalate") {
        const inbox = await getJSON<Decision[]>("/api/inbox");
        if (cancelled) return;
        const decision = inbox.find((d) => d.runId === runId);
        if (decision) commit(decision.id);
      }
    }

    resolve().catch(() => {
      /* best-effort, see doc comment */
    });
    return () => {
      cancelled = true;
    };
  }, [runId, verdict, detail]);

  return resolved?.forRunId === runId ? resolved.decisionId : null;
}
