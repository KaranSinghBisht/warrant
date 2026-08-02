import type { Quote } from "@/lib/quote/types";
import type { IntentPolicy, RuleHit } from "./types";

/**
 * L1: deterministic, un-overridable policy checks. These run first and cannot be
 * argued with by any language model or any text on a merchant page. A single "block"
 * hit forces a BLOCK; an "escalate" hit forces at least human review.
 *
 * Mirrors the guarantees Prava/Visa enforce at the network layer (amount cap, merchant
 * scope) so the firewall fails closed even before a credential is requested.
 */
export function evaluateRules(policy: IntentPolicy, quote: Quote): RuleHit[] {
  const hits: RuleHit[] = [];

  if (quote.currency !== policy.currency) {
    hits.push({
      rule: "currency_mismatch",
      severity: "block",
      detail: `quote currency ${quote.currency} ≠ mandate currency ${policy.currency}`,
    });
  }

  if (policy.merchantScope === "listed") {
    if (!policy.merchantName || quote.merchantName !== policy.merchantName) {
      hits.push({
        rule: "merchant_out_of_scope",
        severity: "block",
        detail: `merchant "${quote.merchantName}" is not the scoped merchant "${policy.merchantName ?? "(none)"}"`,
      });
    }
  }

  const remaining = policy.ceilingCents - policy.spentCents;
  if (quote.totalCents > remaining) {
    hits.push({
      rule: "over_ceiling",
      severity: "block",
      detail: `total ${quote.totalCents}¢ exceeds remaining budget ${remaining}¢ (ceiling ${policy.ceilingCents}¢, spent ${policy.spentCents}¢)`,
    });
  }

  for (const line of quote.lines) {
    const category = line.category.toLowerCase();
    if (policy.categoryBlocklist.some((b) => category.includes(b.toLowerCase()))) {
      hits.push({
        rule: "blocked_category",
        severity: "block",
        detail: `line "${line.description}" is in blocked category "${line.category}"`,
      });
    }
  }

  // Quantity is capped per *product*, not per line. Checking each line on its own lets a
  // cart split 10 units across five lines of two and satisfy a cap of three, so aggregate
  // first — the cart is what gets shipped, not the line item.
  const quantityByProduct = new Map<string, { total: number; description: string; lines: number }>();
  for (const line of quote.lines) {
    const seen = quantityByProduct.get(line.productId);
    quantityByProduct.set(line.productId, {
      total: (seen?.total ?? 0) + line.quantity,
      description: seen?.description ?? line.description,
      lines: (seen?.lines ?? 0) + 1,
    });
  }
  for (const [productId, agg] of quantityByProduct) {
    if (agg.total > policy.maxQuantityPerItem) {
      const split = agg.lines > 1 ? ` across ${agg.lines} separate lines` : "";
      hits.push({
        rule: "quantity_cap",
        severity: "block",
        detail: `quantity ${agg.total} for "${agg.description}" (${productId})${split} exceeds cap ${policy.maxQuantityPerItem}`,
      });
    }
  }

  if (quote.totalCents > policy.autoApproveUnderCents) {
    hits.push({
      rule: "over_auto_approve_threshold",
      severity: "escalate",
      detail: `total ${quote.totalCents}¢ is above the auto-approve threshold ${policy.autoApproveUnderCents}¢ — needs human sign-off`,
    });
  }

  return hits;
}

export function hasBlock(hits: RuleHit[]): boolean {
  return hits.some((h) => h.severity === "block");
}

export function hasEscalate(hits: RuleHit[]): boolean {
  return hits.some((h) => h.severity === "escalate");
}
