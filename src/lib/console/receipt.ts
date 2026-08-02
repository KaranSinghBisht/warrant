import { db, schema } from "@/db/client";
import { eq } from "drizzle-orm";
import { centsToDecimalString } from "@/lib/money";
import { POLICY_VERSION } from "@/lib/firewall/policy";

/**
 * A decision receipt: the complete, inspectable record of ONE firewall decision —
 * what was authorized, what was requested, what each layer decided, and whether a
 * payment credential was ever requested from Prava.
 *
 * This exists so the enforcement claim is auditable rather than asserted. The most
 * important field is `credential.pravaChargeRequested`: for a blocked cart it is
 * false, which is the whole security property in one boolean.
 */
export type DecisionReceipt = Record<string, unknown>;

export async function buildReceipt(decisionId: string): Promise<DecisionReceipt | null> {
  const decision = await db.query.decisionRequests.findFirst({
    where: eq(schema.decisionRequests.id, decisionId),
  });
  if (!decision) return null;

  const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, decision.intentId) });
  const purchases = await db.query.purchases.findMany({
    where: eq(schema.purchases.decisionId, decisionId),
  });
  const incidents = await db.query.incidents.findMany({
    where: eq(schema.incidents.decisionId, decisionId),
  });
  const purchase = purchases[0];
  const incident = incidents[0];

  return {
    receiptVersion: "1.0",
    policyVersion: POLICY_VERSION,
    decision: {
      id: decision.id,
      at: decision.createdAt,
      verdict: decision.verdict,
      status: decision.status,
      reason: decision.reason,
      execution: {
        reference: decision.executionReference,
        reservedAmount: centsToDecimalString(decision.reservationCents),
        chargeRequestedAt: decision.chargeRequestedAt,
        credentialIssuedAt: decision.credentialIssuedAt,
        checkoutCompletedAt: decision.checkoutCompletedAt,
        providerReportedAt: decision.providerReportedAt,
        lastError: decision.lastExecutionError,
      },
    },
    authorized: intent
      ? {
          mandateText: intent.intentText,
          ceiling: centsToDecimalString(intent.ceilingCents),
          spentAtDecision:
            decision.spentBeforeCents === null ? null : centsToDecimalString(decision.spentBeforeCents),
          currency: intent.currency,
          merchantScope: intent.merchantScope,
          merchantName: intent.merchantName,
          categoryBlocklist: intent.categoryBlocklist,
          autoApproveUnder: centsToDecimalString(intent.autoApproveUnderCents),
          maxQuantityPerItem: intent.maxQuantityPerItem,
          pravaMandateId: intent.pravaMandateId,
        }
      : null,
    requested: {
      quoteId: decision.quoteId,
      // The hash binds every field any layer judged — economics AND the labels
      // (category/description/merchant) the rules and the judge read.
      quoteHash: decision.quoteHash,
      merchant: decision.merchantName,
      total: centsToDecimalString(decision.totalCents),
      currency: decision.currency,
      lines: decision.lineItems.map((l) => ({
        productId: l.productId,
        description: l.description,
        category: l.category,
        quantity: l.quantity,
        unitPrice: centsToDecimalString(l.unitPriceCents),
      })),
    },
    enforcement: {
      l1RuleHits: decision.ruleHits,
      l2Judge: decision.judgeOutput
        ? {
            model: process.env.OPENAI_MODEL ?? "unknown",
            match: decision.judgeOutput.match,
            confidence: decision.judgeOutput.confidence,
            mismatchedItems: decision.judgeOutput.mismatchedItems,
            rationale: decision.judgeOutput.rationale,
            unavailable: decision.judgeOutput.unavailable ?? false,
          }
        : null,
      humanResolution: decision.resolvedBy
        ? { resolvedBy: decision.resolvedBy, resolvedAt: decision.resolvedAt }
        : null,
      incident: incident
        ? { id: incident.id, attackClass: incident.attackClass, caughtBy: incident.caughtBy }
        : null,
    },
    credential: {
      // Conservative boundary facts, never inferred from a verdict or terminal status.
      // chargeRequestedAt is stamped before invoking the provider, so an interruption can
      // over-report an attempt but can never incorrectly claim zero after execution began.
      pravaChargeRequested: Boolean(decision.chargeRequestedAt),
      credentialIssued: Boolean(decision.credentialIssuedAt),
      state: decision.credentialIssuedAt
        ? "MINTED_SINGLE_USE"
        : decision.status === "reconciliation_required" || decision.chargeRequestedAt
          ? decision.status === "failed"
            ? "ISSUANCE_FAILED"
            : "OUTCOME_UNKNOWN"
          : decision.verdict === "escalate" && decision.status === "escalated"
            ? "AWAITING_HUMAN"
            : "DOES_NOT_EXIST",
      amount: purchase ? centsToDecimalString(purchase.amountCents) : null,
      cardLast4: purchase?.cardLast4 ?? null,
      pravaTransactionId: purchase?.pravaTransactionId ?? null,
      reportState: purchase?.reportState ?? null,
      pravaReportAccepted: purchase?.visaConfirmation ?? null,
      merchantAuthCode: purchase?.authCode ?? null,
    },
    trustBoundary: {
      real_pravaSandbox: [
        "mandate creation (passkey)",
        "one-time credential issuance",
        "charge refusals (over-cap, paused mandate)",
        "outcome reporting",
      ],
      real_warrantEnforcement: ["quote binding", "L1 rules", "L2 intent judge", "issuance gating"],
      simulated_disclosed: ["Aurora Market storefront", "final acquiring authorization"],
      note: "Accord's claim is proven at the credential-issuance boundary: a blocked cart never triggers a Prava charge request. No claim is made about independent card acceptance or settlement.",
    },
  };
}
