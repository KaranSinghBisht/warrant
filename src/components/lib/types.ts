/**
 * Client-side mirrors of the Accord API contract. Kept independent of
 * `@/db/schema` so console components never import server/DB modules —
 * `createdAt` etc. arrive as ISO strings once they cross `JSON.stringify`.
 */

export type IntentStatus = "arming" | "active" | "paused" | "consumed" | "cancelled" | "expired";
export type MerchantScope = "listed" | "any";
export type Verdict = "approve" | "escalate" | "block";
export type DecisionStatus =
  | "pending"
  | "approved"
  | "reserved"
  | "charge_requested"
  | "credential_issued"
  | "checkout_succeeded"
  | "report_pending"
  | "reconciliation_required"
  | "escalated"
  | "blocked"
  | "executed"
  | "failed";
export type RunStatus = "running" | "awaiting_decision" | "completed" | "blocked" | "failed";
export type CaughtBy = "L1" | "L2";
export type EventKind = "agent_step" | "firewall_verdict" | "prava_charge" | "report" | "error" | "arm" | "control";

export type QuoteLine = {
  productId: string;
  description: string;
  category: string;
  unitPriceCents: number;
  quantity: number;
};

export type RuleHit = {
  rule: string;
  severity: "block" | "escalate";
  detail: string;
};

export type JudgeOutput = {
  match: boolean;
  confidence: number;
  mismatchedItems: string[];
  rationale: string;
} | null;

export type IntentCartDiff = {
  intentText: string;
  expected: string;
  cartLines: QuoteLine[];
  flagged: string[];
};

export type Intent = {
  id: string;
  createdAt: string;
  intentText: string;
  ceilingCents: number;
  currency: string;
  merchantScope: MerchantScope;
  merchantName: string | null;
  merchantDomain: string | null;
  categoryBlocklist: string[];
  autoApproveUnderCents: number;
  maxQuantityPerItem: number;
  pravaSessionId: string | null;
  pravaMandateId: string | null;
  status: IntentStatus;
  spentCents: number;
};

export type Decision = {
  id: string;
  createdAt: string;
  intentId: string;
  runId: string | null;
  quoteId: string;
  quoteHash: string;
  merchantSlug: string;
  merchantName: string;
  totalCents: number;
  currency: string;
  lineItems: QuoteLine[];
  spentBeforeCents: number | null;
  verdict: Verdict | null;
  status: DecisionStatus;
  ruleHits: RuleHit[];
  judgeOutput: JudgeOutput;
  reason: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  reservationCents: number;
  executionReference: string | null;
  chargeRequestedAt: string | null;
  credentialIssuedAt: string | null;
  checkoutCompletedAt: string | null;
  providerReportedAt: string | null;
  lastExecutionError: string | null;
};

export type Incident = {
  id: string;
  createdAt: string;
  decisionId: string;
  intentId: string;
  attackClass: string;
  caughtBy: CaughtBy;
  agentInputSnapshot: string;
  injectionExcerpt: string | null;
  diff: IntentCartDiff;
};

export type Purchase = {
  id: string;
  createdAt: string;
  decisionId: string;
  intentId: string;
  /** Joined from the linked decision server-side (see lib/console/queries.ts getLedger); always a string. */
  merchantName: string;
  pravaTransactionId: string | null;
  cardLast4: string | null;
  amountCents: number;
  currency: string;
  storeOrderId: string | null;
  authCode: string | null;
  reportState: string | null;
  visaConfirmation: string | null;
  evidence: Record<string, unknown> | null;
};

export type WarrantEvent = {
  id: string;
  createdAt: string;
  runId: string | null;
  intentId: string | null;
  kind: EventKind;
  message: string;
  data: Record<string, unknown> | null;
};

export type AgentRun = {
  id: string;
  createdAt: string;
  intentId: string;
  storeSlug: string;
  goal: string;
  status: RunStatus;
  currentStep: number;
  scratchpad: Record<string, unknown>;
};

export type RunDetail = {
  run: AgentRun | undefined;
  events: WarrantEvent[];
};

export type IncidentDetail = {
  incident: Incident;
  decision: Decision | undefined;
  intent: Intent | undefined;
};

export type ArmResult = { iframeUrl: string; sessionId: string };
export type ConfirmResult = { active: boolean; mandateId: string | null };
export type ControlResult = { status: string };

/**
 * The four states a payment credential can be in for one decision — the console's central
 * concept. Mirrors `credential.state` in the server's decision receipt exactly
 * (src/lib/console/receipt.ts).
 */
export type CredentialState =
  | "DOES_NOT_EXIST"
  | "AWAITING_HUMAN"
  | "MINTED_SINGLE_USE"
  | "ISSUANCE_FAILED"
  | "OUTCOME_UNKNOWN";

/**
 * The complete inspectable evidence record for one decision — GET /api/decisions/[id]/receipt.
 * Money fields here are already-formatted decimal strings (e.g. "49.99"), NOT cents, unlike
 * the rest of this file. Mirrors `buildReceipt()` in src/lib/console/receipt.ts field-for-field.
 */
export type DecisionReceipt = {
  receiptVersion: string;
  policyVersion: string;
  decision: {
    id: string;
    at: string;
    verdict: Verdict | null;
    status: DecisionStatus;
    reason: string | null;
    execution: {
      reference: string | null;
      reservedAmount: string;
      chargeRequestedAt: string | null;
      credentialIssuedAt: string | null;
      checkoutCompletedAt: string | null;
      providerReportedAt: string | null;
      lastError: string | null;
    };
  };
  authorized: {
    mandateText: string;
    ceiling: string;
    spentAtDecision: string | null;
    currency: string;
    merchantScope: MerchantScope;
    merchantName: string | null;
    categoryBlocklist: string[];
    autoApproveUnder: string;
    maxQuantityPerItem: number;
    pravaMandateId: string | null;
  } | null;
  requested: {
    quoteId: string;
    quoteHash: string;
    merchant: string;
    total: string;
    currency: string;
    lines: { productId: string; description: string; category: string; quantity: number; unitPrice: string }[];
  };
  enforcement: {
    l1RuleHits: RuleHit[];
    l2Judge: {
      model: string;
      match: boolean;
      confidence: number;
      mismatchedItems: string[];
      rationale: string;
      unavailable: boolean;
    } | null;
    humanResolution: { resolvedBy: string; resolvedAt: string | null } | null;
    incident: { id: string; attackClass: string; caughtBy: CaughtBy } | null;
  };
  credential: {
    /** Conservative security property: was provider execution initiated? The timestamp is
     *  persisted before the call, so false proves the provider boundary was never entered. */
    pravaChargeRequested: boolean;
    /** Narrower than the above: did a credential actually come back? */
    credentialIssued: boolean;
    state: CredentialState;
    amount: string | null;
    cardLast4: string | null;
    pravaTransactionId: string | null;
    reportState: string | null;
    pravaReportAccepted: string | null;
    merchantAuthCode: string | null;
  };
  trustBoundary: {
    real_pravaSandbox: string[];
    real_warrantEnforcement: string[];
    simulated_disclosed: string[];
    note: string;
  };
};
