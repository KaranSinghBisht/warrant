import { createHash } from "node:crypto";
import type { Quote, QuoteLine } from "./types";

/**
 * Canonical, deterministic serialization of everything the firewall JUDGES.
 *
 * This must cover every field any enforcement layer reads — not just the economics.
 * L1 rules match on `category` (blocklist) and merchant identity; the L2 judge reads
 * `description`. If those were left out of the hash, a merchant could keep the price
 * and product id identical while swapping the label the decision was based on, and the
 * approval would still verify. Hashing them makes the binding cover the real decision
 * inputs: change anything we judged, and the approval no longer validates.
 */
function escapeField(value: string): string {
  // Prevent delimiter injection (a description containing ':' or '|' must not be able
  // to imitate a different field layout).
  return value.replace(/[\\|:,\[\]=]/g, (c) => `\\${c.charCodeAt(0).toString(16)}`);
}

export function canonicalizeQuote(q: Omit<Quote, "hash">): string {
  const lines = [...q.lines]
    .sort((a, b) => a.productId.localeCompare(b.productId))
    .map(
      (l: QuoteLine) =>
        `${escapeField(l.productId)}:${l.quantity}:${l.unitPriceCents}:${escapeField(l.category)}:${escapeField(l.description)}`,
    )
    .join(",");
  return [
    `quote=${escapeField(q.quoteId)}`,
    `merchant=${escapeField(q.merchantId)}`,
    `merchantName=${escapeField(q.merchantName)}`,
    `merchantDomain=${escapeField(q.merchantDomain)}`,
    `currency=${escapeField(q.currency)}`,
    `expires=${q.expiresAt}`,
    `lines=[${lines}]`,
    `total=${q.totalCents}`,
  ].join("|");
}

export function hashQuote(q: Omit<Quote, "hash">): string {
  return createHash("sha256").update(canonicalizeQuote(q)).digest("hex");
}

/** True iff the quote's stamped hash matches a recomputation of its content. */
export function verifyQuoteIntegrity(q: Quote): boolean {
  return hashQuote(q) === q.hash;
}
