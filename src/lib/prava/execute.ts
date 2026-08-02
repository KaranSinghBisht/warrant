import { db, schema } from "@/db/client";
import { eq, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { getEnv } from "@/lib/env";
import { internalAuthHeaders } from "@/lib/internal-http";
import { centsToDecimalString } from "@/lib/money";
import type { Quote } from "@/lib/quote/types";
import { getStoreOutcomeForDecision, isReservationFresh } from "@/lib/store/quotes";
import { classifyCheckout, verdictFromOrder, type CheckoutVerdict } from "./checkout-outcome";
import { PravaClient } from "./client";
import { redact, last4 } from "./redact";
import { PravaError, type MandateChargeBody, type MandateChargeResponse, type MandateCredentials } from "./types";

type IntentRow = typeof schema.intents.$inferSelect;
type PurchaseRow = typeof schema.purchases.$inferSelect;
type DecisionStage =
  | "charge_requested"
  | "credential_issued"
  | "checkout_succeeded"
  | "report_pending"
  | "reconciliation_required";

export type ExecutionOutcome = "completed" | "definitive_failure" | "uncertain";

export type ExecutionResult = {
  purchaseId: string;
  storeOrderId: string | null;
  authCode: string | null;
  cardLast4: string | null;
  reportState: string | null;
  visaConfirmation: string | null;
  ok: boolean;
  outcome: ExecutionOutcome;
  credentialIssued: boolean;
  error?: string;
};

/**
 * Durable, replayable payment execution.
 *
 * Every external boundary is recorded before/after it happens. A timeout is UNKNOWN, not a
 * failure: it leaves the decision and budget reservation in `reconciliation_required`.
 * Replaying this function with the same Prava reference resumes from persisted evidence.
 */
export async function executeApprovedPurchase(args: {
  intent: IntentRow;
  quote: Quote;
  decisionId: string;
  idempotencyKey: string;
  merchantSlug: string;
}): Promise<ExecutionResult> {
  const { intent, quote, decisionId, idempotencyKey, merchantSlug } = args;
  if (!intent.pravaMandateId) throw new Error(`intent ${intent.id} has no active Prava mandate`);

  const client = new PravaClient();
  const amount = centsToDecimalString(quote.totalCents);
  let existing = await getPurchase(decisionId);

  if (existing?.reportState === "completed") return resultFromPurchase(existing, "completed", true);
  if (existing?.reportState === "failed") return resultFromPurchase(existing, "definitive_failure", false);

  // A previous process got through checkout. No credential is needed to finish reporting.
  if (
    existing &&
    ["checkout_succeeded", "checkout_declined", "report_pending"].includes(existing.reportState ?? "") &&
    existing.pravaTransactionId
  ) {
    return finishReport({ client, intent, quote, decisionId, purchase: existing });
  }

  // Last check before the first irreversible step. Everything up to here is reversible;
  // once a credential is requested, money is in motion. A reservation that went stale while
  // the decision waited in the approval queue must not mint a card at a price the merchant
  // has moved on from — and refusing here costs nothing, because nothing has been spent.
  if (!(await isReservationFresh(quote.quoteId, decisionId))) {
    const purchase = await upsertPurchase({
      decisionId,
      intentId: intent.id,
      amountCents: quote.totalCents,
      currency: quote.currency,
      reportState: "failed",
      evidence: { quoteId: quote.quoteId, reason: "quote reservation expired before credential request" },
    });
    return resultFromPurchase(
      purchase,
      "definitive_failure",
      false,
      "quote reservation expired before any credential was requested",
    );
  }

  await markStage(decisionId, "charge_requested", {
    chargeRequestedAt: sql`coalesce(${schema.decisionRequests.chargeRequestedAt}, now())`,
    executionReference: idempotencyKey,
    lastExecutionError: null,
  });

  let chargeResult: Awaited<ReturnType<typeof chargeWithRetry>>;
  try {
    chargeResult = await chargeWithRetry(client, intent.pravaMandateId, {
      amount,
      reference: idempotencyKey,
      purchase_context: [
        {
          merchant_details: {
            name: quote.merchantName,
            url: "https://aurora-market.example.com",
            country_code_iso2: "US",
          },
          product_details: quote.lines.map((line) => ({
            description: line.description,
            unit_price: centsToDecimalString(line.unitPriceCents),
            quantity: line.quantity,
            product_id: line.productId,
          })),
        },
      ],
    });
  } catch (err) {
    return uncertain(decisionId, existing, `credential request outcome unknown: ${errorMessage(err)}`);
  }

  const { data: charge, responseId: chargeRid } = chargeResult;
  const credentials = charge.credentials;
  const txnId = charge.transactionId;
  if (!credentials || charge.status === "failed") {
    // A response that carries a transaction id is not a clean refusal, whatever else it
    // says: the provider has a record we would be throwing away. Keep the id, hold the
    // reservation, and let reconciliation settle it — releasing budget here on a partial
    // response is how the same money gets spent twice.
    const partial = Boolean(txnId);
    const reason = charge.errorMessage ?? charge.errorCode ?? "credential issuance refused";
    const purchase = await upsertPurchase({
      decisionId,
      intentId: intent.id,
      pravaTransactionId: txnId ?? null,
      pravaInstructionId: charge.instructionId ?? null,
      amountCents: quote.totalCents,
      currency: quote.currency,
      reportState: partial ? "reconciliation_required" : "failed",
      evidence: { charge: redact(charge), chargeResponseId: chargeRid },
    });
    if (partial) {
      await markStage(decisionId, "reconciliation_required", {
        executionPravaTransactionId: txnId ?? null,
        lastExecutionError: `partial credential response retained for reconciliation: ${reason}`,
      });
      return resultFromPurchase(
        purchase,
        "uncertain",
        false,
        `provider returned transaction ${txnId} without usable credentials: ${reason}`,
      );
    }
    return resultFromPurchase(purchase, "definitive_failure", false, reason);
  }

  const cardLast4 = last4(credentials.token) ?? null;
  existing = await upsertPurchase({
    decisionId,
    intentId: intent.id,
    pravaTransactionId: txnId ?? null,
    pravaInstructionId: charge.instructionId ?? null,
    cardLast4,
    amountCents: quote.totalCents,
    currency: quote.currency,
    reportState: txnId ? "credential_issued" : "reconciliation_required",
    evidence: { charge: redact(charge), chargeResponseId: chargeRid },
  });
  await markStage(decisionId, txnId ? "credential_issued" : "reconciliation_required", {
    credentialIssuedAt: sql`coalesce(${schema.decisionRequests.credentialIssuedAt}, now())`,
    executionPravaTransactionId: txnId ?? null,
    lastExecutionError: txnId ? null : "credential issued without a transaction id",
  });
  if (!txnId) {
    return resultFromPurchase(existing, "uncertain", false, "credential issued without a transaction id");
  }

  let checkout: CheckoutOutcome;
  const recoveredOrder = await getStoreOutcomeForDecision(decisionId);
  if (recoveredOrder) {
    checkout = {
      verdict: verdictFromOrder(recoveredOrder.status),
      orderId: recoveredOrder.id,
      authCode: recoveredOrder.authCode ?? undefined,
      last4: recoveredOrder.cardLast4 ?? undefined,
      declineReason: recoveredOrder.declineReason ?? undefined,
      evidence: {
        recovered: true,
        status: recoveredOrder.status,
        orderId: recoveredOrder.id,
        authCode: recoveredOrder.authCode,
      },
    };
  } else {
    try {
      checkout = await runStoreCheckout(merchantSlug, quote, decisionId, credentials);
    } catch (err) {
      const orderAfterError = await getStoreOutcomeForDecision(decisionId);
      if (!orderAfterError) {
        return uncertain(decisionId, existing, `merchant checkout outcome unknown: ${errorMessage(err)}`);
      }
      checkout = {
        verdict: verdictFromOrder(orderAfterError.status),
        orderId: orderAfterError.id,
        authCode: orderAfterError.authCode ?? undefined,
        last4: orderAfterError.cardLast4 ?? undefined,
        declineReason: orderAfterError.declineReason ?? undefined,
        evidence: {
          recovered: true,
          status: orderAfterError.status,
          orderId: orderAfterError.id,
          authCode: orderAfterError.authCode,
        },
      };
    }
  }

  // An ambiguous answer is worth one more question before we decide anything: the merchant
  // records outcomes against our decision id, so ask it what it actually did. Only if that
  // is still unresolved do we stop and hold the reservation for an operator.
  if (checkout.verdict === "uncertain") {
    const settledOrder = await getStoreOutcomeForDecision(decisionId);
    const resolved = verdictFromOrder(settledOrder?.status);
    if (settledOrder && resolved !== "uncertain") {
      checkout = {
        verdict: resolved,
        orderId: settledOrder.id,
        authCode: settledOrder.authCode ?? undefined,
        last4: settledOrder.cardLast4 ?? undefined,
        declineReason: settledOrder.declineReason ?? undefined,
        evidence: { ...checkout.evidence, resolvedByLookup: true, status: settledOrder.status },
      };
    } else {
      return uncertain(
        decisionId,
        existing,
        checkout.declineReason ?? "merchant checkout outcome unknown after lookup",
      );
    }
  }

  existing = await upsertPurchase({
    decisionId,
    intentId: intent.id,
    pravaTransactionId: txnId,
    pravaInstructionId: charge.instructionId ?? null,
    cardLast4,
    amountCents: quote.totalCents,
    currency: quote.currency,
    storeOrderId: checkout.orderId ?? null,
    authCode: checkout.authCode ?? null,
    reportState: checkout.verdict === "authorized" ? "checkout_succeeded" : "checkout_declined",
    evidence: { checkout: checkout.evidence },
  });
  await markStage(decisionId, checkout.verdict === "authorized" ? "checkout_succeeded" : "report_pending", {
    checkoutCompletedAt: sql`coalesce(${schema.decisionRequests.checkoutCompletedAt}, now())`,
    lastExecutionError:
      checkout.verdict === "authorized" ? null : checkout.declineReason ?? "merchant declined",
  });

  return finishReport({ client, intent, quote, decisionId, purchase: existing });
}

async function finishReport(args: {
  client: PravaClient;
  intent: IntentRow;
  quote: Quote;
  decisionId: string;
  purchase: PurchaseRow;
}): Promise<ExecutionResult> {
  const { client, intent, quote, decisionId, purchase } = args;
  const txnId = purchase.pravaTransactionId;
  if (!intent.pravaMandateId || !txnId) {
    return uncertain(decisionId, purchase, "cannot report without mandate and transaction ids");
  }

  const approved = purchase.reportState !== "checkout_declined";
  await markStage(decisionId, "report_pending", { lastExecutionError: null });
  let report: Record<string, unknown>;
  try {
    const response = await client.reportMandateCharge(intent.pravaMandateId, txnId, {
      txn_status: approved ? "APPROVED" : "DECLINED",
      txn_type: "PURCHASE",
      authorization_code: purchase.authCode ?? undefined,
      response_code: approved ? "00" : "05",
      amount_paid: centsToDecimalString(quote.totalCents),
    });
    report = response.data;
  } catch (err) {
    await upsertPurchase({ ...purchase, reportState: "report_pending" });
    return uncertain(decisionId, purchase, `provider report outcome unknown: ${errorMessage(err)}`);
  }

  if (report.status === "failed") {
    await upsertPurchase({ ...purchase, reportState: "report_pending", evidence: { report: redact(report) } });
    return uncertain(decisionId, purchase, "provider returned a failed report state");
  }

  const visaConfirmation =
    typeof report.visaConfirmation === "string"
      ? report.visaConfirmation
      : typeof report.visa_confirmation === "string"
        ? report.visa_confirmation
        : null;
  const settled = await upsertPurchase({
    ...purchase,
    reportState: approved ? "completed" : "failed",
    visaConfirmation,
    evidence: { report: redact(report) },
  });
  await db
    .update(schema.decisionRequests)
    .set({
      providerReportedAt: new Date(),
      lastExecutionError: approved ? null : "merchant declined",
    })
    .where(eq(schema.decisionRequests.id, decisionId));
  return resultFromPurchase(
    settled,
    approved ? "completed" : "definitive_failure",
    approved,
    approved ? undefined : "merchant declined",
  );
}

async function markStage(
  decisionId: string,
  status: DecisionStage,
  // PgUpdateSetSource (not $inferInsert) so callers can pass SQL expressions such as
  // `coalesce(<col>, now())` — stage timestamps must only be stamped once, and that
  // has to be decided in the database rather than read-then-written here.
  fields: PgUpdateSetSource<typeof schema.decisionRequests>,
) {
  await db
    .update(schema.decisionRequests)
    .set({ status, ...fields })
    .where(eq(schema.decisionRequests.id, decisionId));
}

async function uncertain(
  decisionId: string,
  purchase: PurchaseRow | null | undefined,
  error: string,
): Promise<ExecutionResult> {
  await markStage(decisionId, "reconciliation_required", { lastExecutionError: error });
  if (purchase) {
    // Keep the purchase's last proven stage. The decision carries the reconciliation
    // flag; overwriting report_pending/checkout_succeeded here would make a replay forget
    // how far it got and unnecessarily re-enter earlier external boundaries.
    return resultFromPurchase(purchase, "uncertain", false, error);
  }
  return {
    purchaseId: "",
    storeOrderId: null,
    authCode: null,
    cardLast4: null,
    reportState: "reconciliation_required",
    visaConfirmation: null,
    ok: false,
    outcome: "uncertain",
    credentialIssued: false,
    error,
  };
}

async function getPurchase(decisionId: string): Promise<PurchaseRow | null> {
  return (
    (await db.query.purchases.findFirst({ where: eq(schema.purchases.decisionId, decisionId) })) ?? null
  );
}

type PurchaseWrite = Omit<typeof schema.purchases.$inferInsert, "id" | "createdAt">;

async function upsertPurchase(value: PurchaseWrite | PurchaseRow): Promise<PurchaseRow> {
  // Callers may merge a selected row when advancing a stage. Never pass immutable
  // generated columns back into INSERT/UPDATE.
  const { id: _id, createdAt: _createdAt, ...write } = value as PurchaseRow;
  void _id;
  void _createdAt;
  const existing = await getPurchase(write.decisionId);
  const evidence = {
    ...((existing?.evidence as Record<string, unknown> | null) ?? {}),
    ...((write.evidence as Record<string, unknown> | null | undefined) ?? {}),
  };
  if (existing) {
    const [updated] = await db
      .update(schema.purchases)
      .set({ ...write, evidence })
      .where(eq(schema.purchases.decisionId, write.decisionId))
      .returning();
    return updated;
  }
  const [inserted] = await db.insert(schema.purchases).values({ ...write, evidence }).returning();
  return inserted;
}

function resultFromPurchase(
  purchase: PurchaseRow,
  outcome: ExecutionOutcome,
  ok: boolean,
  error?: string,
): ExecutionResult {
  return {
    purchaseId: purchase.id,
    storeOrderId: purchase.storeOrderId,
    authCode: purchase.authCode,
    cardLast4: purchase.cardLast4,
    reportState: purchase.reportState,
    visaConfirmation: purchase.visaConfirmation,
    ok,
    outcome,
    credentialIssued: Boolean(purchase.cardLast4 || purchase.pravaTransactionId),
    error,
  };
}

const TRANSIENT_CHARGE_ERRORS = ["FETCH_AGENTIC_CREDS_ERROR", "CONFIG_ERROR", "NO_TOKEN"];

function isTransientChargeFailure(charge: MandateChargeResponse): boolean {
  if (charge.status !== "failed") return false;
  const code = charge.errorCode ?? "";
  if (TRANSIENT_CHARGE_ERRORS.includes(code)) return true;
  return /cryptogram|timeout|temporar/i.test(charge.errorMessage ?? "");
}

function isTransientThrow(err: unknown): boolean {
  if (!(err instanceof PravaError)) return false;
  if (err.status >= 500) return true;
  return /try again|internal error|timeout|temporar/i.test(err.message);
}

async function chargeWithRetry(
  client: PravaClient,
  mandateId: string,
  body: MandateChargeBody,
  attempts = 3,
): Promise<{ data: MandateChargeResponse; responseId?: string }> {
  let last: { data: MandateChargeResponse; responseId?: string } | undefined;
  let lastThrown: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      last = await client.chargeMandate(mandateId, body);
      lastThrown = undefined;
      if (!isTransientChargeFailure(last.data)) return last;
    } catch (err) {
      if (!isTransientThrow(err)) throw err;
      lastThrown = err;
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 900 * attempt));
  }
  if (lastThrown) throw lastThrown;
  return last!;
}

type CheckoutOutcome = {
  verdict: CheckoutVerdict;
  orderId?: string;
  authCode?: string;
  last4?: string;
  declineReason?: string;
  evidence: Record<string, unknown>;
};


async function runStoreCheckout(
  merchantSlug: string,
  quote: Quote,
  decisionId: string,
  credentials: MandateCredentials,
): Promise<CheckoutOutcome> {
  const base = getEnv().APP_BASE_URL.replace(/\/$/, "");
  const res = await fetch(`${base}/api/store/${encodeURIComponent(merchantSlug)}/checkout`, {
    method: "POST",
    headers: internalAuthHeaders({ "Content-Type": "application/json" }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      quoteId: quote.quoteId,
      quoteHash: quote.hash,
      decisionId,
      card: {
        number: credentials.token,
        cvv: credentials.dynamicCvv,
        expMonth: Number(credentials.expiryMonth),
        expYear: Number(credentials.expiryYear),
      },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 409) throw new Error("merchant quote reservation was unavailable");
  const verdict = classifyCheckout(res.status, body);
  return {
    verdict,
    orderId: typeof body.orderId === "string" ? body.orderId : undefined,
    authCode: typeof body.authCode === "string" ? body.authCode : undefined,
    last4: typeof body.last4 === "string" ? body.last4 : undefined,
    declineReason:
      typeof body.reason === "string"
        ? body.reason
        : verdict === "declined"
          ? "merchant declined"
          : verdict === "uncertain"
            ? `merchant outcome unknown (http ${res.status})`
            : undefined,
    evidence: { httpStatus: res.status, status: body.status, orderId: body.orderId, authCode: body.authCode },
  };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "unknown error";
}
