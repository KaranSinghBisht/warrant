"use client";

import { useEffect, useState } from "react";
import { getJSON } from "@/components/lib/fetcher";
import type { DecisionReceipt } from "@/components/lib/types";

type ReceiptState = { receipt: DecisionReceipt | null; loading: boolean; error: Error | null };

/** What we've resolved so far, tagged with the id it belongs to. */
type Resolved = { forId: string; receipt: DecisionReceipt | null; error: Error | null };

/**
 * One-shot fetch of a decision's full evidence receipt (GET /api/decisions/[id]/receipt).
 * Not polled — every decision in this codebase resolves synchronously server-side, so by
 * the time a decisionId is known to the UI the outcome is already final.
 *
 * State is tagged with the id it was fetched for and the loading flag is DERIVED, so we
 * never call setState synchronously inside the effect (which would cascade renders).
 */
export function useReceipt(decisionId: string | null): ReceiptState {
  const [resolved, setResolved] = useState<Resolved | null>(null);

  useEffect(() => {
    if (!decisionId) return;
    let cancelled = false;
    getJSON<DecisionReceipt>(`/api/decisions/${decisionId}/receipt`)
      .then((receipt) => {
        if (!cancelled) setResolved({ forId: decisionId, receipt, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setResolved({
          forId: decisionId,
          receipt: null,
          error: err instanceof Error ? err : new Error("Couldn't load receipt"),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [decisionId]);

  if (!decisionId) return { receipt: null, loading: false, error: null };
  if (!resolved || resolved.forId !== decisionId) return { receipt: null, loading: true, error: null };
  return { receipt: resolved.receipt, loading: false, error: resolved.error };
}
