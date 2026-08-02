import { ShieldX } from "lucide-react";
import { Timestamp } from "@/components/shared/Timestamp";
import { CredentialStateChip } from "@/components/shared/CredentialStateChip";
import { caughtByBracket } from "@/components/lib/status";
import { humanizeAttackClass } from "@/components/incidents/attack-class";
import type { DecisionReceipt, Incident } from "@/components/lib/types";

/**
 * The hero moment of the entire product: full-bleed, unmistakable, "oh, damn." The
 * credential chip below the headline is the security claim made concrete — a blocked cart
 * doesn't just get a red label, it never reaches Prava at all. `receipt` arrives a beat
 * later (see IncidentDetailClient) — the banner reads fine without it, then the
 * charge-request count fills in as literal, fetched proof.
 */
export function BlockedBanner({ incident, receipt }: { incident: Incident; receipt?: DecisionReceipt | null }) {
  return (
    <div className="warrant-animate-reject warrant-glow-red relative overflow-hidden rounded-xl border border-warrant-red-border bg-warrant-surface-panel px-6 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-warrant-red text-white"
            style={{ boxShadow: "0 0 0 6px var(--warrant-red-soft)" }}
          >
            <ShieldX className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-warrant-text-primary sm:text-3xl">BLOCKED</p>
            <p className="text-sm text-warrant-text-secondary">No credential was minted.</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
          <span className="font-mono text-xs font-semibold tracking-wide text-warrant-red">
            {caughtByBracket(incident.caughtBy)}
          </span>
          <span className="text-sm text-warrant-text-secondary">{humanizeAttackClass(incident.attackClass)}</span>
          <Timestamp iso={incident.createdAt} className="text-xs" />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-warrant-red-border/50 pt-4">
        <CredentialStateChip state="DOES_NOT_EXIST" variant="hero" />
        {receipt && (
          <span className="font-mono text-xs text-warrant-text-secondary">
            PRAVA CHARGE REQUESTS:{" "}
            <span className="tabular-nums text-warrant-text-primary">{receipt.credential.pravaChargeRequested ? 1 : 0}</span>
          </span>
        )}
      </div>
    </div>
  );
}
