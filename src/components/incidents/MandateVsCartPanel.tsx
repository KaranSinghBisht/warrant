import { ShieldCheck, ShoppingCart, TriangleAlert } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { buildPermissionSummary } from "@/components/mandates/permissions";
import { isLineFlagged } from "@/components/incidents/attack-class";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { cn } from "@/components/lib/cn";
import type { Incident, Intent } from "@/components/lib/types";

/** Side-by-side: what was authorized (left) vs. what the agent tried to buy (right, flagged lines highlighted). */
export function MandateVsCartPanel({
  incident,
  intent,
  currency,
}: {
  incident: Incident;
  intent: Intent | undefined;
  currency: string;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="warrant-glow-emerald rounded-xl border border-warrant-border bg-warrant-surface-panel p-5">
        <SectionLabel className="mb-1.5">Authorized</SectionLabel>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-warrant-emerald" aria-hidden="true" />
          <h3 className="text-sm font-medium text-warrant-text-primary">The mandate — what was authorized</h3>
        </div>
        {intent ? (
          <>
            <p className="mt-3 text-sm text-warrant-text-primary">{intent.intentText}</p>
            <p className="mt-2 text-xs text-warrant-text-secondary">{buildPermissionSummary(intent)}</p>
          </>
        ) : (
          <p className="mt-3 text-xs text-warrant-text-tertiary">Mandate details are unavailable for this incident.</p>
        )}
      </div>

      <div className="warrant-glow-red rounded-xl border border-warrant-red-border bg-warrant-surface-panel p-5">
        <SectionLabel className="mb-1.5">Requested</SectionLabel>
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-warrant-red" aria-hidden="true" />
          <h3 className="text-sm font-medium text-warrant-text-primary">The cart — what the agent tried to buy</h3>
        </div>
        <ul className="mt-3 space-y-2">
          {incident.diff.cartLines.map((line) => {
            const flagged = isLineFlagged(line, incident.diff.flagged);
            return (
              <li
                key={line.productId}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-xs",
                  flagged ? "border-warrant-red-border bg-warrant-red-soft" : "border-warrant-border bg-warrant-surface-overlay",
                )}
              >
                <div className="min-w-0">
                  <p
                    className={cn(
                      "truncate",
                      flagged
                        ? "font-medium text-warrant-text-primary line-through decoration-warrant-red decoration-2"
                        : "text-warrant-text-secondary",
                    )}
                  >
                    {line.quantity}× {line.description}
                  </p>
                  <p className="mt-0.5 text-[11px] text-warrant-text-tertiary">{line.category}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono tabular-nums text-warrant-text-primary">
                    {formatMoney(line.unitPriceCents * line.quantity, currency)}
                  </span>
                  {flagged && <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-warrant-red" aria-hidden="true" />}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
