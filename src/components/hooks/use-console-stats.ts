"use client";

import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Decision, Incident, Intent, Purchase } from "@/components/lib/types";

const POLL_MS = 2500;

export type ConsoleStats = {
  activeMandates: number;
  totalSpentCents: number;
  attacksBlocked: number;
  pendingApprovals: number;
  /** True only until every one of the four polls has resolved at least once. */
  loading: boolean;
};

/**
 * The four headline numbers shown in both the mobile StatsRow and the persistent
 * xl+ LiveRail. Pulled into one hook so the two surfaces can never drift.
 */
export function useConsoleStats(): ConsoleStats {
  const { data: intents, loading: l1 } = usePolling(() => getJSON<Intent[]>("/api/intents"), { intervalMs: POLL_MS });
  const { data: ledger, loading: l2 } = usePolling(() => getJSON<Purchase[]>("/api/ledger"), { intervalMs: POLL_MS });
  const { data: incidents, loading: l3 } = usePolling(() => getJSON<Incident[]>("/api/incidents"), { intervalMs: POLL_MS });
  const { data: inbox, loading: l4 } = usePolling(() => getJSON<Decision[]>("/api/inbox"), { intervalMs: POLL_MS });

  const loading = (l1 || l2 || l3 || l4) && !intents && !ledger && !incidents && !inbox;

  return {
    activeMandates: (intents ?? []).filter((i) => i.status === "active").length,
    // Only completed purchases count as authorized spend — a failed credential issuance
    // moved no money, and showing it as spend would misstate the mandate's real position.
    totalSpentCents: sumAuthorized(ledger),
    attacksBlocked: (incidents ?? []).length,
    pendingApprovals: (inbox ?? []).length,
    loading,
  };
}

export function sumAuthorized(ledger: Purchase[] | null | undefined): number {
  return (ledger ?? [])
    .filter((p) => p.reportState === "completed")
    .reduce((sum, p) => sum + p.amountCents, 0);
}
