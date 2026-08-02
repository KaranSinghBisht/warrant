"use client";

import { Fragment, useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { Timestamp } from "@/components/shared/Timestamp";
import { CredentialStateChip } from "@/components/shared/CredentialStateChip";
import { VisaConfirmationBadge } from "@/components/ledger/VisaConfirmationBadge";
import { EvidenceViewer } from "@/components/ledger/EvidenceViewer";
import { credentialStateFromPurchase } from "@/components/lib/credential";
import { truncateMiddle } from "@/components/lib/text";
import { cn } from "@/components/lib/cn";
import type { Purchase } from "@/components/lib/types";

export function LedgerRow({ purchase }: { purchase: Purchase }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = () => setExpanded((e) => !e);

  return (
    <Fragment>
      <tr onClick={toggle} className="cursor-pointer border-b border-warrant-border transition-colors hover:bg-warrant-surface-raised">
        <td className="px-4 py-3">
          <Timestamp iso={purchase.createdAt} className="text-xs" />
        </td>
        <td className="px-4 py-3 text-sm text-warrant-text-primary">{purchase.merchantName}</td>
        <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-warrant-text-primary">
          {formatMoney(purchase.amountCents, purchase.currency)}
        </td>
        <td className="px-4 py-3 font-mono text-xs text-warrant-text-secondary">
          {purchase.cardLast4 ? `···· ${purchase.cardLast4}` : "—"}
        </td>
        <td className="px-4 py-3 font-mono text-xs text-warrant-text-secondary">{purchase.authCode ?? "—"}</td>
        <td className="px-4 py-3">
          <CredentialStateChip state={credentialStateFromPurchase(purchase)} />
        </td>
        <td className="px-2 py-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggle();
            }}
            aria-expanded={expanded}
            aria-label={expanded ? "Hide evidence" : "Show evidence"}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-warrant-text-tertiary transition-colors hover:bg-warrant-surface-overlay hover:text-warrant-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-150", expanded && "rotate-180")} aria-hidden="true" />
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-warrant-border bg-warrant-surface-base/40">
          <td colSpan={7} className="space-y-3 px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <VisaConfirmationBadge visaConfirmation={purchase.visaConfirmation} reportState={purchase.reportState} />
                {purchase.pravaTransactionId && (
                  <span className="font-mono text-xs text-warrant-text-tertiary" title={purchase.pravaTransactionId}>
                    txn {truncateMiddle(purchase.pravaTransactionId, 10, 4)}
                  </span>
                )}
              </div>
              <a
                href={`/api/decisions/${purchase.decisionId}/receipt`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-warrant-text-secondary underline-offset-2 hover:text-warrant-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold rounded"
              >
                View decision receipt →
              </a>
            </div>
            <EvidenceViewer evidence={purchase.evidence} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}
