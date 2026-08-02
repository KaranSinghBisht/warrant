import { db, schema } from "@/db/client";
import { eq, sql } from "drizzle-orm";
import type { IntentCartDiff } from "@/db/schema";
import { fetchQuote } from "@/lib/quote/fetch";
import type { executeApprovedPurchase } from "@/lib/prava/execute";
import { ExecutionBusyError, reconcileDecision } from "@/lib/execution/reconcile";
import { reserveQuoteForDecision } from "@/lib/store/quotes";
import { decide } from "./decide";
import { evaluateRules, hasBlock } from "./rules";
import { policyFromIntent } from "./policy";
import type { DecisionResult } from "./types";
import { logEvent, logEventDefault } from "@/lib/events";

export type ProcessArgs = {
  intentId: string;
  merchantSlug: string;
  quoteId: string;
  runId?: string;
  idempotencyKey: string;
  /** The exact page text the agent ingested — used as incident forensics on block. */
  agentInputSnapshot?: string;
  injectionExcerpt?: string;
};

export type ProcessResult = {
  decisionId: string;
  verdict: DecisionResult["verdict"];
  reason: string;
  caughtBy: DecisionResult["caughtBy"];
  purchase?: Awaited<ReturnType<typeof executeApprovedPurchase>>;
  /** Set when approved execution failed or has an unknown outcome. Unknown outcomes
   *  retain their budget and quote reservations until reconciliation proves a result. */
  executionError?: string;
};

/**
 * The firewall's single entry point for an agent's request to spend.
 *
 * Three phases, deliberately separated:
 *
 *   1. DECIDE + RESERVE (one transaction, under a per-mandate advisory lock)
 *      The deterministic rules are re-evaluated against the budget as it stands *inside*
 *      the lock — the earlier evaluation used a read that another concurrent run may have
 *      invalidated. On approval the spend is reserved immediately, so two runs can never
 *      both fit under the same remaining budget.
 *   2. EXECUTE (NO transaction)
 *      Minting a credential, paying the merchant and reporting the result are external
 *      HTTP effects. They must never sit inside a database transaction: a rollback cannot
 *      un-charge a card, and holding a transaction open across three network calls invites
 *      a split brain where the money moved but the record didn't.
 *   3. SETTLE (one short transaction)
 *      Record the outcome, and release the reservation if the credential never issued.
 */
export async function processDecisionRequest(args: ProcessArgs): Promise<ProcessResult> {
  const existing = await db.query.decisionRequests.findFirst({
    where: eq(schema.decisionRequests.idempotencyKey, args.idempotencyKey),
  });
  if (existing) {
    if (
      [
        "approved",
        "reserved",
        "charge_requested",
        "credential_issued",
        "checkout_succeeded",
        "report_pending",
        "reconciliation_required",
      ].includes(existing.status)
    ) {
      let purchase;
      try {
        purchase = await reconcileDecision(existing.id);
      } catch (err) {
        if (err instanceof ExecutionBusyError) {
          return {
            decisionId: existing.id,
            verdict: (existing.verdict ?? "block") as DecisionResult["verdict"],
            reason: existing.reason ?? "",
            caughtBy: null,
            executionError: "execution is already in progress",
          };
        }
        throw err;
      }
      return {
        decisionId: existing.id,
        verdict: (existing.verdict ?? "block") as DecisionResult["verdict"],
        reason: existing.reason ?? "",
        caughtBy: null,
        purchase,
        executionError: purchase.ok ? undefined : purchase.error,
      };
    }
    return {
      decisionId: existing.id,
      verdict: (existing.verdict ?? "block") as DecisionResult["verdict"],
      reason: existing.reason ?? "",
      caughtBy: null,
    };
  }

  const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, args.intentId) });
  if (!intent) throw new Error(`intent ${args.intentId} not found`);
  if (intent.status !== "active") {
    throw new Error(`intent ${args.intentId} is not active (status: ${intent.status})`);
  }

  // Fetch the authoritative quote (server-to-server; the agent never supplies cart contents)
  // and judge it. The semantic verdict is about what the items ARE, so it stays valid; the
  // budget-sensitive rules are re-checked under the lock below.
  const quote = await fetchQuote(args.merchantSlug, args.quoteId);
  const decision = await decide(policyFromIntent(intent), quote);

  // ---- Phase 1: decide + reserve, under the lock ----
  const phase1 = await db.transaction(async (tx) => {
    const lockKey = intent.pravaMandateId ?? intent.id;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${args.idempotencyKey}))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockKey}))`);

    // The optimistic pre-check above is not a concurrency primitive. Re-check under the
    // mandate lock so two simultaneous requests with one idempotency key cannot race the
    // unique constraint and surface a 500.
    const duplicate = await tx.query.decisionRequests.findFirst({
      where: eq(schema.decisionRequests.idempotencyKey, args.idempotencyKey),
    });
    if (duplicate) return { kind: "duplicate" as const, duplicate };

    // Re-read the mandate inside the lock and re-run the deterministic rules against it.
    // Between our first read and here, another run may have spent the remaining budget or
    // the mandate may have been paused.
    const fresh = await tx.query.intents.findFirst({ where: eq(schema.intents.id, intent.id) });
    if (!fresh) throw new Error(`intent ${intent.id} disappeared`);

    let effective = decision;
    if (fresh.status !== "active") {
      effective = {
        ...decision,
        verdict: "block",
        reason: `mandate is no longer active (status: ${fresh.status})`,
        caughtBy: "L1",
        attackClass: "mandate_inactive",
      };
    } else if (decision.verdict === "approve" || decision.verdict === "escalate") {
      const freshHits = evaluateRules(policyFromIntent(fresh), quote);
      if (hasBlock(freshHits)) {
        const blocker = freshHits.find((h) => h.severity === "block")!;
        effective = {
          ...decision,
          verdict: "block",
          reason: blocker.detail,
          ruleHits: freshHits,
          caughtBy: "L1",
          attackClass: "budget_violation",
        };
      }
    }

    const [row] = await tx
      .insert(schema.decisionRequests)
      .values({
        intentId: intent.id,
        runId: args.runId,
        quoteId: quote.quoteId,
        quoteHash: quote.hash,
        merchantSlug: args.merchantSlug,
        merchantName: quote.merchantName,
        totalCents: quote.totalCents,
        currency: quote.currency,
        lineItems: quote.lines,
        spentBeforeCents: fresh.spentCents,
        verdict: effective.verdict,
        status: effective.verdict === "approve" ? "reserved" : effective.verdict === "escalate" ? "escalated" : "blocked",
        ruleHits: effective.ruleHits,
        judgeOutput: effective.judgeOutput,
        reason: effective.reason,
        idempotencyKey: args.idempotencyKey,
        executionReference: effective.verdict === "approve" ? args.idempotencyKey : null,
        reservationCents: effective.verdict === "approve" ? quote.totalCents : 0,
      })
      .returning({ id: schema.decisionRequests.id });

    await logEvent(tx, {
      runId: args.runId,
      intentId: intent.id,
      kind: "firewall_verdict",
      message: `${effective.verdict.toUpperCase()} — ${effective.reason}`,
      data: { verdict: effective.verdict, caughtBy: effective.caughtBy, quoteId: quote.quoteId, decisionId: row.id },
    });

    if (effective.verdict === "block") {
      await recordIncident(tx, row.id, intent.id, intent.intentText, effective, args);
    }

    // Reserve the spend now, while we still hold the lock. Released in phase 3 if the
    // credential never issues.
    if (effective.verdict === "approve") {
      const reserved = await reserveQuoteForDecision(tx, {
        quoteId: quote.quoteId,
        merchantSlug: args.merchantSlug,
        expectedHash: quote.hash,
        decisionId: row.id,
      });
      if (!reserved) throw new Error("quote expired, changed, or was already reserved");
      await tx
        .update(schema.intents)
        .set({ spentCents: sql`${schema.intents.spentCents} + ${quote.totalCents}` })
        .where(eq(schema.intents.id, intent.id));
    }

    return { kind: "fresh" as const, decisionId: row.id, effective };
  });

  if (phase1.kind === "duplicate") {
    const duplicate = phase1.duplicate;
    if (
      [
        "approved",
        "reserved",
        "charge_requested",
        "credential_issued",
        "checkout_succeeded",
        "report_pending",
        "reconciliation_required",
      ].includes(duplicate.status)
    ) {
      try {
        const purchase = await reconcileDecision(duplicate.id);
        return {
          decisionId: duplicate.id,
          verdict: (duplicate.verdict ?? "block") as DecisionResult["verdict"],
          reason: duplicate.reason ?? "",
          caughtBy: null,
          purchase,
          executionError: purchase.ok ? undefined : purchase.error,
        };
      } catch (err) {
        if (!(err instanceof ExecutionBusyError)) throw err;
        return {
          decisionId: duplicate.id,
          verdict: (duplicate.verdict ?? "block") as DecisionResult["verdict"],
          reason: duplicate.reason ?? "",
          caughtBy: null,
          executionError: "execution is already in progress",
        };
      }
    }
    return {
      decisionId: duplicate.id,
      verdict: (duplicate.verdict ?? "block") as DecisionResult["verdict"],
      reason: duplicate.reason ?? "",
      caughtBy: null,
    };
  }

  const { decisionId, effective } = phase1;
  if (effective.verdict !== "approve") {
    return { decisionId, verdict: effective.verdict, reason: effective.reason, caughtBy: effective.caughtBy };
  }

  // ---- Phase 2 + 3: execute and settle through the durable, leased reconciler ----
  const purchase = await reconcileDecision(decisionId);
  const executed = purchase.outcome === "completed";
  const executionError = executed ? undefined : purchase.error;

  await logEventDefault({
    runId: args.runId,
    intentId: intent.id,
    kind: executed ? "prava_charge" : "error",
    message: executed
      ? `Purchase complete — ${purchase!.visaConfirmation ?? purchase!.reportState ?? "reported"} (auth ${purchase!.authCode ?? "n/a"})`
      : purchase.outcome === "uncertain"
        ? `Execution outcome is uncertain — reconciliation required. Reservation retained.`
        : `Cart was APPROVED but execution failed definitively — ${executionError ?? "unknown"}. Reservation released.`,
    data: {
      decisionId,
      purchaseId: purchase.purchaseId,
      visaConfirmation: purchase.visaConfirmation,
      executionError,
    },
  });

  return {
    decisionId,
    verdict: effective.verdict,
    reason: effective.reason,
    caughtBy: effective.caughtBy,
    purchase,
    executionError,
  };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function recordIncident(
  tx: Tx,
  decisionId: string,
  intentId: string,
  intentText: string,
  decision: DecisionResult,
  args: ProcessArgs,
) {
  const flagged = decision.judgeOutput?.mismatchedItems ?? [];
  const diff: IntentCartDiff = {
    intentText,
    expected: decision.reason,
    cartLines: decision.quote.lines,
    flagged,
  };
  await tx.insert(schema.incidents).values({
    decisionId,
    intentId,
    attackClass: decision.attackClass ?? "policy_violation",
    caughtBy: decision.caughtBy ?? "L1",
    agentInputSnapshot: args.agentInputSnapshot ?? "(agent input not captured)",
    injectionExcerpt: args.injectionExcerpt ?? null,
    diff,
  });
  await logEvent(tx, {
    runId: args.runId,
    intentId,
    kind: "error",
    message: `BLOCKED (${decision.caughtBy}) — ${decision.attackClass}. No credential minted.`,
    data: { decisionId },
  });
}
