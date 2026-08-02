"use client";

import { useState } from "react";
import { Download, Gavel, Bot, ShieldCheck, ShoppingCart, Gauge } from "lucide-react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { EvidenceViewer } from "@/components/ledger/EvidenceViewer";
import { truncateMiddle } from "@/components/lib/text";
import { cn } from "@/components/lib/cn";
import type { DecisionReceipt } from "@/components/lib/types";

/**
 * The console's mental model made literal: AUTHORIZED (the mandate + envelope) →
 * REQUESTED (the authoritative cart) → ENFORCED (Accord's decision + evidence). Renders
 * one decision receipt end to end. Does NOT render the credential-state hero itself —
 * callers own that placement (see CredentialStateChip) since it needs to lead different
 * screens differently.
 */
export function ReceiptViewer({ receipt, className }: { receipt: DecisionReceipt; className?: string }) {
  const [showRaw, setShowRaw] = useState(false);
  const { authorized, requested, enforcement, credential, decision } = receipt;
  const downloadHref = `/api/decisions/${decision.id}/receipt?download=1`;

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="warrant-glow-emerald rounded-lg border border-warrant-border bg-warrant-surface-raised p-4">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-warrant-emerald" aria-hidden="true" />
            <SectionLabel>Authorized</SectionLabel>
          </div>
          {authorized ? (
            <>
              <p className="mt-2 text-sm text-warrant-text-primary">{authorized.mandateText}</p>
              <p className="mt-1.5 font-mono text-xs text-warrant-text-tertiary">
                ceiling {formatAmount(authorized.ceiling, authorized.currency)} · spent at decision{" "}
                {authorized.spentAtDecision === null
                  ? "unavailable"
                  : formatAmount(authorized.spentAtDecision, authorized.currency)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-warrant-text-tertiary">Mandate details unavailable.</p>
          )}
        </div>

        <div className="warrant-glow-red rounded-lg border border-warrant-border bg-warrant-surface-raised p-4">
          <div className="flex items-center gap-1.5">
            <ShoppingCart className="h-3.5 w-3.5 text-warrant-red" aria-hidden="true" />
            <SectionLabel>Requested</SectionLabel>
          </div>
          <p className="mt-2 text-sm text-warrant-text-primary">
            {requested.merchant} · {formatAmount(requested.total, requested.currency)}
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {requested.lines.map((line) => (
              <li key={line.productId} className="font-mono text-xs text-warrant-text-tertiary">
                {line.quantity}× {line.description} — {formatAmount(line.unitPrice, requested.currency)}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 font-mono text-[0.68rem] text-warrant-text-tertiary" title={requested.quoteHash}>
            quote {truncateMiddle(requested.quoteHash, 8, 4)}
          </p>
        </div>
      </div>

      {(enforcement.l1RuleHits.length > 0 || enforcement.l2Judge || enforcement.humanResolution) && (
        <div className="rounded-lg border border-warrant-border bg-warrant-surface-raised p-4">
          <div className="flex items-center gap-1.5">
            <Gavel className="h-3.5 w-3.5 text-warrant-text-secondary" aria-hidden="true" />
            <SectionLabel>Enforced</SectionLabel>
          </div>
          <div className="mt-2 space-y-2">
            {enforcement.l1RuleHits.map((hit) => (
              <p key={hit.rule} className="text-xs text-warrant-text-tertiary">
                <span className={cn("font-mono", hit.severity === "block" ? "text-warrant-red" : "text-warrant-amber")}>
                  {hit.rule}
                </span>{" "}
                — {hit.detail}
              </p>
            ))}
            {enforcement.l2Judge && (
              <p className="flex items-start gap-1.5 text-xs text-warrant-text-tertiary">
                <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  L2 judge ({enforcement.l2Judge.model}) ·{" "}
                  <span className="font-mono tabular-nums">{Math.round(enforcement.l2Judge.confidence * 100)}%</span>{" "}
                  confidence — &ldquo;{enforcement.l2Judge.rationale}&rdquo;
                </span>
              </p>
            )}
            {enforcement.humanResolution && (
              <p className="text-xs text-warrant-text-tertiary">
                Resolved by <span className="font-mono">{enforcement.humanResolution.resolvedBy}</span>
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-warrant-gold-deep pt-3">
        <p className="flex items-center gap-1.5 font-mono text-xs text-warrant-text-tertiary">
          <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
          PRAVA CHARGE REQUESTS: <span className="tabular-nums text-warrant-text-primary">{credential.pravaChargeRequested ? 1 : 0}</span>
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="text-xs font-medium text-warrant-text-secondary underline-offset-2 hover:text-warrant-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold rounded"
          >
            {showRaw ? "Hide raw receipt" : "View raw receipt"}
          </button>
          <a
            href={downloadHref}
            className="flex items-center gap-1.5 text-xs font-medium text-warrant-text-secondary hover:text-warrant-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold rounded"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download receipt
          </a>
        </div>
      </div>

      {showRaw && (
        <EvidenceViewer
          evidence={receipt as unknown as Record<string, unknown>}
          title="Decision receipt [ full record · raw json ]"
        />
      )}
    </div>
  );
}

function formatAmount(decimal: string, currency: string): string {
  return currency === "USD" ? `$${decimal}` : `${decimal} ${currency}`;
}
