import Link from "next/link";
import { ChevronRight, ShieldX } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Timestamp } from "@/components/shared/Timestamp";
import { caughtByInfo } from "@/components/lib/status";
import { humanizeAttackClass } from "@/components/incidents/attack-class";
import { truncateMiddle } from "@/components/lib/text";
import type { Incident } from "@/components/lib/types";

export function IncidentListRow({ incident }: { incident: Incident }) {
  const caughtBy = caughtByInfo(incident.caughtBy);

  return (
    <Link
      href={`/console/incidents/${incident.id}`}
      className="group flex items-center justify-between gap-4 rounded-lg border border-warrant-border bg-warrant-surface-panel px-4 py-3.5 transition-colors hover:bg-warrant-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warrant-red-soft text-warrant-red">
          <ShieldX className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-warrant-text-primary">
            {humanizeAttackClass(incident.attackClass)}
          </p>
          <div className="flex min-w-0 items-center gap-2 text-xs text-warrant-text-tertiary">
            <Timestamp iso={incident.createdAt} className="shrink-0" />
            {/* The id is scan-reading texture, not essential info — drop it first on narrow screens
                rather than let it crowd the layer badge. */}
            <span aria-hidden="true" className="hidden shrink-0 sm:inline">
              ·
            </span>
            <span className="hidden truncate font-mono sm:inline">{truncateMiddle(incident.id, 8, 4)}</span>
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge tone={caughtBy.tone} className="font-mono tracking-wide uppercase">
          {caughtBy.label}
        </Badge>
        <ChevronRight
          className="h-4 w-4 text-warrant-text-tertiary transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
