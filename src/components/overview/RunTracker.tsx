"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { FeedEventRow } from "@/components/overview/FeedEventRow";
import { useRunDecisionId } from "@/components/hooks/use-run-decision-id";
import { useReceipt } from "@/components/hooks/use-receipt";
import { CredentialStateChip } from "@/components/shared/CredentialStateChip";
import { ReceiptViewer } from "@/components/shared/ReceiptViewer";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { formatCredentialDetail, type CredentialState } from "@/components/lib/credential";
import type { RunDetail } from "@/components/lib/types";

export type RunResult = {
  runId: string;
  verdict: string;
  reason: string;
  /** Set when an approved execution failed or needs reconciliation. */
  executionError?: string;
  executionOutcome?: "completed" | "definitive_failure" | "uncertain";
};

const STEP_DELAY_MS = 350;
const FIRST_STEP_DELAY_MS = 250;

/** verdict values that imply an unambiguous credential state without waiting on the receipt. */
const IMMEDIATE_STATE: Partial<Record<string, CredentialState>> = {
  block: "DOES_NOT_EXIST",
  escalate: "AWAITING_HUMAN",
};

const RESULT_LINK: Partial<Record<string, { href: string; label: string }>> = {
  approve: { href: "/console/ledger", label: "View in ledger" },
  escalate: { href: "/console/inbox", label: "Open inbox" },
  block: { href: "/console/incidents", label: "View incident report" },
};

/**
 * The agent run resolves synchronously server-side — by the time `result` exists, every
 * step already happened. This is a TRACE REPLAY, not a live feed: it reveals the real
 * event history progressively purely for readability, then hands off to the credential
 * state — the actual security claim — and the full receipt behind it (mandate, cart,
 * decision, evidence, all on this one screen).
 *
 * Callers must render this with `key={result.runId}` — a fresh mount per run is what
 * resets `revealed` to 0 for a new reveal sequence.
 */
export function RunTracker({ result, detail }: { result: RunResult; detail: RunDetail | null }) {
  const chronological = detail?.events ? [...detail.events].reverse() : [];
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    if (chronological.length === 0) return;
    const timers = chronological.map((_, i) =>
      setTimeout(() => setRevealed((n) => Math.max(n, i + 1)), FIRST_STEP_DELAY_MS + i * STEP_DELAY_MS),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.runId]);

  const decisionId = useRunDecisionId(result.runId, result.verdict, detail);
  const { receipt } = useReceipt(decisionId);
  const bannerVisible = revealed >= chronological.length;
  const isError = result.verdict === "error";
  const executionProblem = result.verdict === "approve" && Boolean(result.executionError);
  const link = executionProblem ? undefined : RESULT_LINK[result.verdict];
  const fallbackExecutionState: CredentialState =
    result.executionOutcome === "uncertain" ? "OUTCOME_UNKNOWN" : "ISSUANCE_FAILED";
  // The persisted receipt wins: checkout/report can fail after a credential was issued.
  const credentialState =
    receipt?.credential.state ?? (executionProblem ? fallbackExecutionState : IMMEDIATE_STATE[result.verdict]);
  const credentialDetail = receipt
    ? formatCredentialDetail(receipt)
    : result.executionOutcome === "uncertain"
      ? "RECONCILIATION REQUIRED · RESERVATION RETAINED"
      : executionProblem
        ? "EXECUTION FAILED DEFINITIVELY"
        : undefined;

  return (
    <div className="mt-5 space-y-3 border-t border-warrant-gold-deep pt-4">
      <div>
        <SectionLabel>Trace replay</SectionLabel>
        <p className="mt-0.5 text-[11px] text-warrant-text-tertiary">
          This run already finished server-side — these steps are replaying from its event log, not streaming live.
        </p>
      </div>

      <div className="space-y-1">
        {chronological.slice(0, revealed).map((event) => (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            <FeedEventRow event={event} />
          </motion.div>
        ))}
      </div>

      {bannerVisible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="space-y-3"
        >
          {isError ? (
            <p className="rounded-lg border border-warrant-red-border bg-warrant-red-soft px-3 py-2.5 text-xs text-warrant-text-secondary">
              Run failed — {result.reason}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {credentialState ? (
                  <CredentialStateChip state={credentialState} detail={credentialDetail} variant="hero" />
                ) : (
                  <span className="warrant-skeleton h-10 w-64 rounded-lg" aria-hidden="true" />
                )}
                {link && (
                  <Link
                    href={link.href}
                    className="text-xs font-medium text-warrant-text-secondary underline-offset-2 hover:text-warrant-text-primary hover:underline"
                  >
                    {link.label} →
                  </Link>
                )}
              </div>
              <p className="text-xs text-warrant-text-tertiary">{result.reason}</p>
              {executionProblem && (
                <p className="rounded-lg border border-warrant-amber-border bg-warrant-amber-soft px-3 py-2.5 text-xs text-warrant-text-secondary">
                  The cart was approved, but payment execution did not complete
                  {result.executionOutcome === "uncertain" ? " and must be reconciled" : ""}: {result.executionError}
                </p>
              )}
              {receipt && <ReceiptViewer receipt={receipt} />}
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}
