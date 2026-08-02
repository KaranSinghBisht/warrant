import type { CredentialState, Decision, DecisionReceipt, Purchase } from "@/components/lib/types";

export type { CredentialState };

/** "149.00", "USD" -> "$149.00" (decimal-string variant of lib/money's formatMoney, since
 *  receipt amounts arrive pre-formatted, not as cents). */
function formatDecimalMoney(decimal: string, currency: string): string {
  return currency === "USD" ? `$${decimal}` : `${decimal} ${currency}`;
}

/** The compact "· detail" suffix for a credential chip, derived from a full receipt —
 *  e.g. "$149.00 · SINGLE USE · ···· 4738" for a minted card. */
export function formatCredentialDetail(receipt: Pick<DecisionReceipt, "credential" | "requested">): string | undefined {
  const { credential, requested } = receipt;
  if (credential.state === "MINTED_SINGLE_USE" && credential.amount) {
    const amount = formatDecimalMoney(credential.amount, requested.currency);
    const last4 = credential.cardLast4 ? ` · ···· ${credential.cardLast4}` : "";
    return `${amount} · SINGLE USE${last4}`;
  }
  if (credential.state === "ISSUANCE_FAILED" && credential.reportState) {
    return credential.reportState.toUpperCase();
  }
  if (credential.state === "OUTCOME_UNKNOWN") return "RECONCILIATION REQUIRED";
  return undefined;
}

/** Best-effort state from a Decision alone (no purchase row available) — used on Inbox cards. */
export function credentialStateFromDecision(decision: Pick<Decision, "status">): CredentialState {
  switch (decision.status) {
    case "pending":
    case "escalated":
      return "AWAITING_HUMAN";
    case "executed":
      return "MINTED_SINGLE_USE";
    case "credential_issued":
    case "checkout_succeeded":
    case "report_pending":
      return "MINTED_SINGLE_USE";
    case "charge_requested":
    case "reconciliation_required":
      return "OUTCOME_UNKNOWN";
    case "failed":
      return "ISSUANCE_FAILED";
    case "approved":
    case "reserved":
    case "blocked":
    default:
      return "DOES_NOT_EXIST";
  }
}

/** Precise state from a Purchase row — used on Ledger rows, where a purchase always exists. */
export function credentialStateFromPurchase(purchase: Pick<Purchase, "reportState">): CredentialState {
  return purchase.reportState === "failed" ? "ISSUANCE_FAILED" : "MINTED_SINGLE_USE";
}
