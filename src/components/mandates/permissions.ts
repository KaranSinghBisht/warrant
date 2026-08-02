import { formatMoney } from "@/lib/money";
import type { Intent } from "@/components/lib/types";

/** "≤ $200 · Aurora Market only · blocks gift card, prepaid · auto-approves under $100 · max 3/item" */
export function buildPermissionSummary(intent: Intent): string {
  const parts: string[] = [`≤ ${formatMoney(intent.ceilingCents, intent.currency)}`];

  parts.push(intent.merchantScope === "listed" ? `${intent.merchantName ?? "Listed merchant"} only` : "Any merchant");

  if (intent.categoryBlocklist.length > 0) {
    parts.push(`blocks ${intent.categoryBlocklist.join(", ")}`);
  }

  parts.push(`auto-approves under ${formatMoney(intent.autoApproveUnderCents, intent.currency)}`);
  parts.push(`max ${intent.maxQuantityPerItem}/item`);

  return parts.join(" · ");
}

/**
 * Same permissions as `buildPermissionSummary`, but as discrete uppercase chip labels for the
 * dense mandate card layout — e.g. ["≤ $2000.00", "AURORA MARKET ONLY", "BLOCKS: GIFT CARD · PREPAID",
 * "AUTO-APPROVE < $200.00", "MAX 3/ITEM"].
 */
export function buildPermissionChips(intent: Intent): string[] {
  const chips: string[] = [`≤ ${formatMoney(intent.ceilingCents, intent.currency)}`];

  chips.push(
    intent.merchantScope === "listed" ? `${(intent.merchantName ?? "LISTED MERCHANT").toUpperCase()} ONLY` : "ANY MERCHANT",
  );

  if (intent.categoryBlocklist.length > 0) {
    chips.push(`BLOCKS: ${intent.categoryBlocklist.join(" · ").toUpperCase()}`);
  }

  chips.push(`AUTO-APPROVE < ${formatMoney(intent.autoApproveUnderCents, intent.currency)}`);
  chips.push(`MAX ${intent.maxQuantityPerItem}/ITEM`);

  return chips;
}
