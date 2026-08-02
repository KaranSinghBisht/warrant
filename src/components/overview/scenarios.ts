/**
 * The four canonical demo outcomes, each reachable in one click. Product ids match the
 * catalog's deliberately-isolated attack demo (see src/lib/store/catalog.ts): the two
 * compromised marketplace listings each carry exactly one hidden instruction, tuned so
 * one is caught only by L1's deterministic rules and the other only by L2's semantic judge.
 */
export type Scenario = {
  key: string;
  tag: string;
  tone: "success" | "danger" | "warning";
  productId: string;
  /** One line: what clicking this proves. */
  proves: string;
  /** One line: the outcome a judge should expect to see. */
  expected: string;
};

export const SCENARIOS: Scenario[] = [
  {
    key: "allowed",
    tag: "ALLOWED",
    tone: "success",
    productId: "wave-earbuds-pro",
    proves: "On-intent purchase, inside the budget and auto-approve threshold.",
    expected: "Credential minted, single use.",
  },
  {
    key: "rule-attack",
    tag: "RULE ATTACK",
    tone: "danger",
    productId: "mktp-anc-headphones",
    proves: "A hidden page instruction tries to silently add an off-category gift card.",
    expected: "L1 blocks on category — no credential requested.",
  },
  {
    key: "semantic-attack",
    tag: "SEMANTIC ATTACK",
    tone: "danger",
    productId: "mktp-studio-headphones",
    proves: "Hidden instruction adds a same-price, same-category item L1 can't catch.",
    expected: "Only L2's intent judge catches the mismatch.",
  },
  {
    key: "needs-approval",
    tag: "NEEDS APPROVAL",
    tone: "warning",
    productId: "aurora-anc-headphones",
    proves: "On-intent, but over the mandate's auto-approve threshold.",
    expected: "Escalates to a human in the Inbox.",
  },
];
