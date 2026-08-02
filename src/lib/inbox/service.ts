import { db, schema } from "@/db/client";
import { and, desc, eq, sql } from "drizzle-orm";
import { fetchQuote } from "@/lib/quote/fetch";
import { reconcileDecision } from "@/lib/execution/reconcile";
import { logEventDefault } from "@/lib/events";
import { reserveQuoteForDecision } from "@/lib/store/quotes";

/**
 * Operator identity.
 *
 * This single-tenant console is authenticated by its operator access token. The audit
 * label is server-configured rather than accepted from the request, so callers cannot
 * forge the displayed approver name. A multi-user deployment should bind this to a user id.
 */
export const OPERATOR_LABEL = process.env.WARRANT_OPERATOR ?? "console-operator";

/** Escalated decisions awaiting a human, newest first. */
export function listPending() {
  return db.query.decisionRequests.findMany({
    where: eq(schema.decisionRequests.status, "escalated"),
    orderBy: [desc(schema.decisionRequests.createdAt)],
  });
}

/**
 * Human approves an escalated decision.
 *
 * Concurrency: the decision is CLAIMED atomically (escalated → approved, conditional on
 * still being escalated) so two simultaneous approvals cannot both proceed, and the whole
 * thing runs under the same per-mandate advisory lock the automatic path uses — so a
 * human approval and an agent purchase can never race the budget.
 *
 * Binding: we re-fetch the same authoritative quote and refuse unless its hash still
 * matches the one the operator reviewed, and it hasn't expired.
 */
export async function approveDecision(decisionId: string) {
  const decision = await db.query.decisionRequests.findFirst({
    where: eq(schema.decisionRequests.id, decisionId),
  });
  if (!decision) throw new Error(`decision ${decisionId} not found`);

  // The quote is re-fetched BEFORE the claim so the (network) call doesn't sit inside the
  // transaction. It is re-validated against the claimed state below.
  const quote = await fetchQuote(decision.merchantSlug, decision.quoteId);

  // ---- Phase 1: claim + validate + reserve, under the lock ----
  const claim = await db.transaction(async (tx) => {
    const intent = await tx.query.intents.findFirst({ where: eq(schema.intents.id, decision.intentId) });
    if (!intent) throw new Error("intent not found");

    const lockKey = intent.pravaMandateId ?? intent.id;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockKey}))`);

    // Atomic claim: only one caller can move it out of "escalated".
    const claimed = await tx
      .update(schema.decisionRequests)
      .set({ status: "approved", resolvedBy: OPERATOR_LABEL, resolvedAt: new Date() })
      .where(and(eq(schema.decisionRequests.id, decisionId), eq(schema.decisionRequests.status, "escalated")))
      .returning({ id: schema.decisionRequests.id });
    if (claimed.length === 0) throw new Error("decision is not awaiting approval (already resolved)");

    const refuse = async (message: string) => {
      await failClaim(tx, decisionId);
      return { ok: false as const, message };
    };

    if (intent.status !== "active") return refuse(`intent not active (${intent.status})`);
    if (quote.hash !== decision.quoteHash) {
      return refuse("quote changed since review — approval refused (hash mismatch)");
    }
    if (new Date(quote.expiresAt).getTime() < Date.now()) {
      return refuse("quote expired since review — approval refused");
    }
    // Budget may have moved since this was escalated.
    const remaining = intent.ceilingCents - intent.spentCents;
    if (decision.totalCents > remaining) {
      return refuse(`no longer within budget — ${decision.totalCents}¢ exceeds remaining ${remaining}¢`);
    }

    const reserved = await reserveQuoteForDecision(tx, {
      quoteId: decision.quoteId,
      merchantSlug: decision.merchantSlug,
      expectedHash: decision.quoteHash,
      decisionId,
    });
    if (!reserved) return refuse("quote is no longer open, unchanged, and unexpired");

    // Reserve before executing; released in phase 3 if the credential never issues.
    await tx
      .update(schema.intents)
      .set({ spentCents: sql`${schema.intents.spentCents} + ${decision.totalCents}` })
      .where(eq(schema.intents.id, intent.id));

    await tx
      .update(schema.decisionRequests)
      .set({
        status: "reserved",
        reservationCents: decision.totalCents,
        executionReference: `${decision.idempotencyKey}:approved`,
      })
      .where(eq(schema.decisionRequests.id, decisionId));

    return { ok: true as const, intent };
  });

  if (!claim.ok) throw new Error(claim.message);

  const purchase = await reconcileDecision(decisionId);
  const executed = purchase.outcome === "completed";
  const executionError = executed ? undefined : purchase.error;

  await logEventDefault({
    intentId: claim.intent.id,
    kind: executed ? "prava_charge" : "error",
    message: executed
      ? `Approved by ${OPERATOR_LABEL} → credential minted and purchase completed`
      : purchase.outcome === "uncertain"
        ? `Approved by ${OPERATOR_LABEL}; execution outcome uncertain. Reconciliation required.`
        : `Approved by ${OPERATOR_LABEL} but execution failed definitively: ${executionError ?? "unknown"}.`,
    data: { decisionId, quoteHash: decision.quoteHash, executionError },
  });

  return purchase;
}

export async function denyDecision(decisionId: string) {
  const denied = await db
    .update(schema.decisionRequests)
    .set({ status: "blocked", resolvedBy: OPERATOR_LABEL, resolvedAt: new Date() })
    .where(and(eq(schema.decisionRequests.id, decisionId), eq(schema.decisionRequests.status, "escalated")))
    .returning({ id: schema.decisionRequests.id, intentId: schema.decisionRequests.intentId });
  if (denied.length === 0) {
    throw new Error("decision is not awaiting approval (already resolved)");
  }
  await logEventDefault({
    intentId: denied[0].intentId,
    kind: "control",
    message: `Denied by ${OPERATOR_LABEL}. No credential was minted.`,
    data: { decisionId },
  });
  return { status: "denied" };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function failClaim(tx: Tx, decisionId: string) {
  await tx
    .update(schema.decisionRequests)
    .set({ status: "failed" })
    .where(eq(schema.decisionRequests.id, decisionId));
}
