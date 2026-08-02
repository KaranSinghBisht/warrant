"use client";

import { ShieldCheck, Wallet, ShieldAlert, Inbox as InboxIcon } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { sumAuthorized } from "@/components/hooks/use-console-stats";
import { getJSON } from "@/components/lib/fetcher";
import { formatMoney } from "@/lib/money";
import type { Decision, Incident, Intent, Purchase } from "@/components/lib/types";
import { StatTile } from "@/components/ui/StatTile";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { Skeleton } from "@/components/ui/Skeleton";

const POLL_MS = 2500;

export function StatsRow() {
  const { data: intents, loading: l1 } = usePolling(() => getJSON<Intent[]>("/api/intents"), { intervalMs: POLL_MS });
  const { data: ledger, loading: l2 } = usePolling(() => getJSON<Purchase[]>("/api/ledger"), { intervalMs: POLL_MS });
  const { data: incidents, loading: l3 } = usePolling(() => getJSON<Incident[]>("/api/incidents"), { intervalMs: POLL_MS });
  const { data: inbox, loading: l4 } = usePolling(() => getJSON<Decision[]>("/api/inbox"), { intervalMs: POLL_MS });

  const initialLoad = (l1 || l2 || l3 || l4) && !intents && !ledger && !incidents && !inbox;

  if (initialLoad) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-27 rounded-xl" />
        ))}
      </div>
    );
  }

  const activeMandates = (intents ?? []).filter((i) => i.status === "active").length;
  const totalSpentCents = sumAuthorized(ledger);
  const attacksBlocked = (incidents ?? []).length;
  const pendingApprovals = (inbox ?? []).length;
  const wholeNumber = (n: number) => Math.round(n).toLocaleString("en-US");

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile
        label="Active mandates"
        icon={ShieldCheck}
        tone="success"
        value={<RollingNumber value={activeMandates} format={wholeNumber} />}
      />
      <StatTile
        label="Total authorized spend"
        icon={Wallet}
        tone="brand"
        value={<RollingNumber value={totalSpentCents} format={(n) => formatMoney(Math.round(n), "USD")} />}
      />
      <StatTile
        label="Attacks blocked"
        icon={ShieldAlert}
        tone={attacksBlocked > 0 ? "danger" : "neutral"}
        value={<RollingNumber value={attacksBlocked} format={wholeNumber} />}
      />
      <StatTile
        label="Pending approvals"
        icon={InboxIcon}
        tone={pendingApprovals > 0 ? "warning" : "neutral"}
        value={<RollingNumber value={pendingApprovals} format={wholeNumber} />}
      />
    </div>
  );
}
