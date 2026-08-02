import { formatMoney } from "@/lib/money";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { cn } from "@/components/lib/cn";

/** Spent/ceiling bar + rolling numbers. Shared by the overview and mandate cards. */
export function BudgetEnvelope({
  spentCents,
  ceilingCents,
  currency,
  className,
}: {
  spentCents: number;
  ceilingCents: number;
  currency: string;
  className?: string;
}) {
  const rawPct = ceilingCents > 0 ? (spentCents / ceilingCents) * 100 : 0;
  const pct = Math.min(100, rawPct);
  const overBudget = spentCents > ceilingCents;
  // A resource gauge, not a verdict — gold by default. Amber/red still take over as the
  // envelope nears or exceeds its ceiling, since those genuinely warrant attention.
  const barTone = overBudget ? "bg-warrant-red" : pct > 80 ? "bg-warrant-amber" : "bg-warrant-gold";
  const pctTone = overBudget ? "text-warrant-red" : pct > 80 ? "text-warrant-amber" : "text-warrant-text-tertiary";

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-warrant-surface-overlay">
        <div
          className={cn("h-full rounded-full transition-[width] duration-500 ease-out", barTone)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-warrant-text-secondary">
          <RollingNumber
            value={spentCents}
            format={(n) => formatMoney(Math.round(n), currency)}
            className="text-warrant-text-primary"
          />{" "}
          spent
        </span>
        <span className="text-warrant-text-tertiary">
          of {formatMoney(ceilingCents, currency)} ·{" "}
          <span className={cn("font-mono tabular-nums", pctTone)}>{Math.round(rawPct)}%</span>
        </span>
      </div>
    </div>
  );
}
