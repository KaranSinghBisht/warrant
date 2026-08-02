"use client";

import { formatMoney } from "@/lib/money";
import { useConsoleStats } from "@/components/hooks/use-console-stats";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { RailStatTile } from "@/components/console/RailStatTile";
import { LiveFeedList } from "@/components/console/LiveFeedList";

const wholeNumber = (n: number) => Math.round(n).toLocaleString("en-US");

/**
 * Persistent right-hand rail — visible on every console screen at xl+ (see ConsoleLayout).
 * Always mounted, hidden via CSS below xl (same convention as ConsoleSidebar's mobile nav)
 * so its polling never resets on a resize or a route change within /console.
 */
export function LiveRail() {
  const stats = useConsoleStats();

  return (
    <aside className="fixed inset-y-0 right-0 z-30 hidden w-80 flex-col border-l border-warrant-border bg-warrant-surface-panel xl:flex">
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-warrant-border px-5">
        <span className="warrant-animate-live-dot h-1.5 w-1.5 rounded-full bg-warrant-gold" aria-hidden="true" />
        <SectionLabel className="text-warrant-gold">Live activity</SectionLabel>
      </div>

      <div className="grid grid-cols-2 gap-2.5 border-b border-warrant-border p-4">
        <RailStatTile
          label="Active mandates"
          tone="success"
          value={<RollingNumber value={stats.activeMandates} format={wholeNumber} />}
        />
        <RailStatTile
          // Local drawdown only. The ledger separately shows what Prava has settled, and an
          // unqualified "Authorized spend" next to that figure reads as a contradiction.
          label="Spend this database"
          tone="brand"
          value={<RollingNumber value={stats.totalSpentCents} format={(n) => formatMoney(Math.round(n), "USD")} />}
        />
        <RailStatTile
          label="Attacks blocked"
          tone={stats.attacksBlocked > 0 ? "danger" : "neutral"}
          value={<RollingNumber value={stats.attacksBlocked} format={wholeNumber} />}
        />
        <RailStatTile
          label="Pending approvals"
          tone={stats.pendingApprovals > 0 ? "warning" : "neutral"}
          value={<RollingNumber value={stats.pendingApprovals} format={wholeNumber} />}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-4 py-3">
          <SectionLabel>Live feed</SectionLabel>
        </div>
        <div className="flex-1 overflow-y-auto">
          <LiveFeedList />
        </div>
      </div>
    </aside>
  );
}
