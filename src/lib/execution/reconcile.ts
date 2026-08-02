import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { executeApprovedPurchase, type ExecutionResult } from "@/lib/prava/execute";
import { fetchQuote } from "@/lib/quote/fetch";
import { releaseQuoteReservation } from "@/lib/store/quotes";

const LEASE_MS = 2 * 60 * 1000;
const RESUMABLE = [
  "approved",
  "reserved",
  "charge_requested",
  "credential_issued",
  "checkout_succeeded",
  "report_pending",
  "reconciliation_required",
] as const;

export class ExecutionBusyError extends Error {}

/** Acquire a crash-safe lease, resume from persisted execution facts, then settle exactly once. */
export async function reconcileDecision(decisionId: string): Promise<ExecutionResult> {
  const leaseToken = randomUUID();
  const now = new Date();
  const [leased] = await db
    .update(schema.decisionRequests)
    .set({ executionLeaseToken: leaseToken, executionLeaseUntil: new Date(now.getTime() + LEASE_MS) })
    .where(
      and(
        eq(schema.decisionRequests.id, decisionId),
        inArray(schema.decisionRequests.status, [...RESUMABLE]),
        or(isNull(schema.decisionRequests.executionLeaseUntil), lt(schema.decisionRequests.executionLeaseUntil, now)),
      ),
    )
    .returning();
  if (!leased) throw new ExecutionBusyError(`decision ${decisionId} is already executing`);

  try {
    const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, leased.intentId) });
    if (!intent) throw new Error("intent disappeared during execution");
    const quote = await fetchQuote(leased.merchantSlug, leased.quoteId);
    if (quote.hash !== leased.quoteHash) throw new Error("quote hash mismatch during reconciliation");

    const execution = await executeApprovedPurchase({
      intent,
      quote,
      decisionId,
      idempotencyKey: leased.executionReference ?? leased.idempotencyKey,
      merchantSlug: leased.merchantSlug,
    });
    await settleDecision(leased.intentId, leased.quoteId, decisionId, execution);
    return execution;
  } catch (err) {
    await db
      .update(schema.decisionRequests)
      .set({
        status: "reconciliation_required",
        lastExecutionError: err instanceof Error ? err.message : "reconciliation failed",
      })
      .where(eq(schema.decisionRequests.id, decisionId));
    throw err;
  } finally {
    await db
      .update(schema.decisionRequests)
      .set({ executionLeaseToken: null, executionLeaseUntil: null })
      .where(
        and(
          eq(schema.decisionRequests.id, decisionId),
          eq(schema.decisionRequests.executionLeaseToken, leaseToken),
        ),
      );
  }
}

async function settleDecision(
  intentId: string,
  quoteId: string,
  decisionId: string,
  execution: ExecutionResult,
): Promise<void> {
  await db.transaction(async (tx) => {
    const intent = await tx.query.intents.findFirst({ where: eq(schema.intents.id, intentId) });
    if (!intent) throw new Error("intent disappeared during settlement");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${intent.pravaMandateId ?? intent.id}))`);

    const decision = await tx.query.decisionRequests.findFirst({
      where: eq(schema.decisionRequests.id, decisionId),
    });
    if (!decision) throw new Error("decision disappeared during settlement");

    if (execution.outcome === "uncertain") {
      await tx
        .update(schema.decisionRequests)
        .set({ status: "reconciliation_required", lastExecutionError: execution.error ?? "unknown outcome" })
        .where(eq(schema.decisionRequests.id, decisionId));
      return;
    }

    if (execution.outcome === "definitive_failure" && decision.reservationCents > 0) {
      await tx
        .update(schema.intents)
        .set({
          spentCents: sql`greatest(0, ${schema.intents.spentCents} - ${decision.reservationCents})`,
        })
        .where(eq(schema.intents.id, intentId));
      await releaseQuoteReservation(tx, quoteId, decisionId);
    }

    await tx
      .update(schema.decisionRequests)
      .set({
        status: execution.outcome === "completed" ? "executed" : "failed",
        reservationCents: 0,
        lastExecutionError: execution.error ?? null,
      })
      .where(eq(schema.decisionRequests.id, decisionId));
  });
}

export async function reconcilePendingExecutions(limit = 20) {
  const pending = await db.query.decisionRequests.findMany({
    where: inArray(schema.decisionRequests.status, [...RESUMABLE]),
    limit,
  });
  const results: Array<{ decisionId: string; outcome: string; error?: string }> = [];
  for (const decision of pending) {
    try {
      const result = await reconcileDecision(decision.id);
      results.push({ decisionId: decision.id, outcome: result.outcome, error: result.error });
    } catch (err) {
      results.push({
        decisionId: decision.id,
        outcome: err instanceof ExecutionBusyError ? "busy" : "reconciliation_required",
        error: err instanceof Error ? err.message : "unknown error",
      });
    }
  }
  return results;
}

