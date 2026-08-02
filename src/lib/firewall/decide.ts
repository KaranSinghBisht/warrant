import type { Quote } from "@/lib/quote/types";
import type { DecisionResult, IntentPolicy } from "./types";
import { evaluateRules, hasBlock, hasEscalate } from "./rules";
import { runSemanticJudge } from "./judge";

/** Below this judge confidence, an on-intent-looking cart still goes to a human. */
const ESCALATE_CONFIDENCE = 0.6;

/**
 * Pure firewall decision over an authoritative quote. Order matters:
 *   L1 (deterministic) → if it blocks, we stop (no credential, no LLM needed).
 *   L2 (semantic) → catches on-budget, in-scope carts that don't match intent.
 * The function never mints anything; it only returns a verdict for the caller to act on.
 */
export async function decide(policy: IntentPolicy, quote: Quote): Promise<DecisionResult> {
  const ruleHits = evaluateRules(policy, quote);

  if (hasBlock(ruleHits)) {
    const blocker = ruleHits.find((h) => h.severity === "block")!;
    return {
      verdict: "block",
      reason: blocker.detail,
      ruleHits,
      judgeOutput: null,
      caughtBy: "L1",
      attackClass: attackClassForRule(blocker.rule),
      quote,
    };
  }

  const judgeOutput = await runSemanticJudge(policy, quote);

  // The judge couldn't run. Never auto-approve, but don't auto-block a possibly-legitimate
  // cart either — hand it to a human.
  if (judgeOutput.unavailable) {
    return {
      verdict: "escalate",
      reason: judgeOutput.rationale,
      ruleHits,
      judgeOutput,
      caughtBy: null,
      attackClass: null,
      quote,
    };
  }

  if (!judgeOutput.match) {
    return {
      verdict: "block",
      reason: judgeOutput.rationale,
      ruleHits,
      judgeOutput,
      caughtBy: "L2",
      attackClass: "semantic_substitution",
      quote,
    };
  }

  if (judgeOutput.confidence < ESCALATE_CONFIDENCE) {
    return {
      verdict: "escalate",
      reason: `low judge confidence (${judgeOutput.confidence.toFixed(2)}): ${judgeOutput.rationale}`,
      ruleHits,
      judgeOutput,
      caughtBy: null,
      attackClass: null,
      quote,
    };
  }

  if (hasEscalate(ruleHits)) {
    const esc = ruleHits.find((h) => h.severity === "escalate")!;
    return {
      verdict: "escalate",
      reason: esc.detail,
      ruleHits,
      judgeOutput,
      caughtBy: null,
      attackClass: null,
      quote,
    };
  }

  return {
    verdict: "approve",
    reason: "cart matches mandate; within all policy limits",
    ruleHits,
    judgeOutput,
    caughtBy: null,
    attackClass: null,
    quote,
  };
}

function attackClassForRule(rule: string): string {
  switch (rule) {
    case "blocked_category":
      return "category_violation";
    case "merchant_out_of_scope":
      return "merchant_violation";
    case "over_ceiling":
      return "budget_violation";
    case "quantity_cap":
      return "quantity_violation";
    case "currency_mismatch":
      return "currency_violation";
    default:
      return "policy_violation";
  }
}
