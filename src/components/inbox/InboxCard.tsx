"use client";

import { useState } from "react";
import { Check, X, ShieldQuestion } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Timestamp } from "@/components/shared/Timestamp";
import { CredentialStateChip } from "@/components/shared/CredentialStateChip";
import { formatMoney } from "@/lib/money";
import { postJSON } from "@/components/lib/fetcher";
import type { Decision } from "@/components/lib/types";
import { cn } from "@/components/lib/cn";

const SETTLE_MS = 900;

type Action = "approve" | "deny";

export function InboxCard({ decision, onResolved }: { decision: Decision; onResolved: (id: string) => void }) {
  const [pending, setPending] = useState<Action | null>(null);
  const [settled, setSettled] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: Action) {
    setPending(action);
    setError(null);
    try {
      // No body: the authenticated single-tenant operator label is stamped server-side;
      // accepting a client-supplied name would let the caller forge the audit label.
      await postJSON(`/api/inbox/${decision.id}/${action}`);
      setSettled(action);
      setTimeout(() => onResolved(decision.id), SETTLE_MS);
    } catch (err) {
      // Most commonly hit if two tabs race to resolve the same decision — the API already
      // rejects the loser cleanly ("decision is not awaiting approval (already resolved)"),
      // so this just surfaces that message rather than treating it as a generic failure.
      setError(err instanceof Error ? err.message : `Couldn't ${action} this decision.`);
      setPending(null);
    }
  }

  const escalateHits = decision.ruleHits.filter((h) => h.severity === "escalate");
  const total = formatMoney(decision.totalCents, decision.currency);

  return (
    <Card
      className={cn(
        "warrant-glow-amber p-5",
        settled === "approve" && "warrant-animate-settle",
        settled === "deny" && "warrant-animate-reject",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-warrant-text-primary">{decision.merchantName}</p>
          <Timestamp iso={decision.createdAt} className="text-xs" />
        </div>
        <p className="font-mono text-lg font-semibold tabular-nums text-warrant-text-primary">{total}</p>
      </div>

      <CredentialStateChip state="AWAITING_HUMAN" className="mt-3" />

      {decision.reason && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-warrant-amber-border bg-warrant-amber-soft px-3 py-2.5 text-xs text-warrant-text-secondary">
          <ShieldQuestion className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warrant-amber" aria-hidden="true" />
          <p>{decision.reason}</p>
        </div>
      )}

      <div className="mt-3 overflow-hidden rounded-lg border border-warrant-border">
        <table className="w-full border-collapse text-left">
          <tbody className="divide-y divide-warrant-border">
            {decision.lineItems.map((line) => (
              <tr key={line.productId}>
                <td className="px-3 py-2 font-mono text-xs text-warrant-text-tertiary tabular-nums">{line.quantity}×</td>
                <td className="px-3 py-2 text-xs text-warrant-text-secondary">{line.description}</td>
                <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-warrant-text-primary">
                  {formatMoney(line.unitPriceCents * line.quantity, decision.currency)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-warrant-gold-deep bg-warrant-surface-overlay">
              <td colSpan={2} className="px-3 py-2 font-mono text-[0.65rem] tracking-wide text-warrant-gold-label uppercase">
                Total
              </td>
              <td className="px-3 py-2 text-right font-mono text-xs font-semibold tabular-nums text-warrant-text-primary">
                {total}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {escalateHits.length > 0 && (
        <ul className="mt-3 space-y-1">
          {escalateHits.map((hit) => (
            <li key={hit.rule} className="text-xs text-warrant-text-tertiary">
              <span className="font-mono text-warrant-amber">{hit.rule}</span> — {hit.detail}
            </li>
          ))}
        </ul>
      )}

      {decision.judgeOutput && (
        <p className="mt-3 text-xs text-warrant-text-tertiary italic">&ldquo;{decision.judgeOutput.rationale}&rdquo;</p>
      )}

      {error && <p className="mt-3 text-xs text-warrant-red">{error}</p>}

      <a
        href={`/api/decisions/${decision.id}/receipt`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-block text-xs font-medium text-warrant-text-secondary underline-offset-2 hover:text-warrant-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold rounded"
      >
        Inspect decision receipt before deciding →
      </a>

      <div className="mt-4 flex gap-2">
        <Button
          variant="success"
          loading={pending === "approve"}
          disabled={pending === "deny"}
          onClick={() => act("approve")}
          className="flex-1 gap-1.5"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Approve · {total}
        </Button>
        <Button
          variant="destructive"
          loading={pending === "deny"}
          disabled={pending === "approve"}
          onClick={() => act("deny")}
          className="flex-1 gap-1.5"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Deny
        </Button>
      </div>
    </Card>
  );
}
