"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/lib/cn";
import { WarrantMark } from "@/components/ui/WarrantMark";
import { NAV_ITEMS, isNavActive } from "@/components/console/nav-items";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Decision } from "@/components/lib/types";
import { Badge } from "@/components/ui/Badge";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { TrustLegend } from "@/components/console/TrustLegend";

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warrant-gold-soft">
        <WarrantMark className="h-4.5 w-4.5 text-warrant-text-primary" />
      </div>
      <div>
        <p className="text-sm font-semibold tracking-tight text-warrant-text-primary">Accord</p>
        <p className="text-[11px] text-warrant-text-tertiary">Intent firewall</p>
      </div>
    </div>
  );
}

/** Persistent nav: a fixed sidebar at lg+, a horizontal scroll bar below it. One live inbox-count poll shared by both. */
export function ConsoleSidebar() {
  const pathname = usePathname();
  const { data: inbox } = usePolling(() => getJSON<Decision[]>("/api/inbox"), { intervalMs: 3000 });
  const pendingCount = inbox?.length ?? 0;

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-warrant-border bg-warrant-surface-panel lg:flex">
        <div className="px-5 py-5">
          <BrandMark />
        </div>
        <div className="px-6 pb-2">
          <SectionLabel>Console</SectionLabel>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isNavActive(pathname, item.href)}
              badgeCount={item.href === "/console/inbox" ? pendingCount : 0}
            />
          ))}
        </nav>
        <div className="border-t border-warrant-border px-5 py-4">
          <TrustLegend />
        </div>
      </aside>

      <nav className="sticky top-0 z-30 flex gap-1 overflow-x-auto border-b border-warrant-border bg-warrant-surface-panel px-3 py-2 lg:hidden">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={isNavActive(pathname, item.href)}
            badgeCount={item.href === "/console/inbox" ? pendingCount : 0}
            compact
          />
        ))}
      </nav>
    </>
  );
}

function NavLink({
  item,
  active,
  badgeCount,
  compact = false,
}: {
  item: (typeof NAV_ITEMS)[number];
  active: boolean;
  badgeCount: number;
  compact?: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={cn(
        "group relative flex shrink-0 items-center gap-3 rounded-lg text-sm transition-colors duration-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-panel",
        compact ? "px-3 py-2 whitespace-nowrap" : "px-3 py-2.5",
        active
          ? "bg-warrant-surface-raised text-warrant-gold"
          : "text-warrant-text-secondary hover:bg-warrant-surface-raised/60 hover:text-warrant-text-primary",
      )}
    >
      {active && !compact && (
        <span className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-warrant-gold" aria-hidden="true" />
      )}
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={compact ? "" : "flex-1"}>{item.label}</span>
      {badgeCount > 0 && (
        <Badge tone="warning" className="px-1.5 py-0 font-mono text-[10px] tabular-nums">
          {badgeCount}
        </Badge>
      )}
    </Link>
  );
}
