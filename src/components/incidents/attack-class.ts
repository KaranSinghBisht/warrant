import { humanize } from "@/components/lib/text";
import type { QuoteLine } from "@/components/lib/types";

/** "category_violation" -> "Category violation" */
export function humanizeAttackClass(attackClass: string): string {
  return humanize(attackClass);
}

/**
 * A cart line is "flagged" if it's referenced in the judge's `mismatchedItems`. The judge
 * only ever sees line descriptions (never productId — see judge.ts's buildUserMessage), so
 * match case-insensitively against description first, with productId as a defensive fallback.
 */
export function isLineFlagged(line: QuoteLine, flagged: string[]): boolean {
  const description = line.description.toLowerCase();
  const productId = line.productId.toLowerCase();
  return flagged.some((f) => {
    const needle = f.toLowerCase().trim();
    if (!needle) return false;
    return needle === productId || description.includes(needle) || needle.includes(description);
  });
}
