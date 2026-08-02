import type { RuleHit, JudgeOutput, QuoteLine } from "@/db/schema";
import type { Quote } from "@/lib/quote/types";

export type Verdict = "approve" | "escalate" | "block";

/** The enforceable policy derived from an `intents` row (what the agent may buy). */
export type IntentPolicy = {
  intentId: string;
  intentText: string;
  ceilingCents: number;
  currency: string;
  merchantScope: "listed" | "any";
  merchantName: string | null;
  merchantDomain: string | null;
  categoryBlocklist: string[];
  autoApproveUnderCents: number;
  maxQuantityPerItem: number;
  spentCents: number;
};

export type DecisionResult = {
  verdict: Verdict;
  reason: string;
  ruleHits: RuleHit[];
  judgeOutput: JudgeOutput | null;
  // Which layer decided the outcome, for the console + incident record.
  caughtBy: "L1" | "L2" | null;
  attackClass: string | null;
  quote: Quote;
};

export type { RuleHit, JudgeOutput, QuoteLine };
