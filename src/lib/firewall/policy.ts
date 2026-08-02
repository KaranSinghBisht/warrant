import { schema } from "@/db/client";
import type { IntentPolicy } from "./types";

/** Bumped whenever the enforcement semantics change; stamped onto decision receipts so an
 *  old decision can be interpreted against the rules that actually applied to it. */
export const POLICY_VERSION = "2026.08.02-1";

type IntentRow = typeof schema.intents.$inferSelect;

/** Derive the enforceable policy from a stored intent row. */
export function policyFromIntent(intent: IntentRow): IntentPolicy {
  return {
    intentId: intent.id,
    intentText: intent.intentText,
    ceilingCents: intent.ceilingCents,
    currency: intent.currency,
    merchantScope: intent.merchantScope,
    merchantName: intent.merchantName,
    merchantDomain: intent.merchantDomain,
    categoryBlocklist: intent.categoryBlocklist,
    autoApproveUnderCents: intent.autoApproveUnderCents,
    maxQuantityPerItem: intent.maxQuantityPerItem,
    spentCents: intent.spentCents,
  };
}
