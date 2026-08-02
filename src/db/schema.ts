import {
  pgTable,
  text,
  timestamp,
  integer,
  jsonb,
  pgEnum,
  uuid,
  index,
} from "drizzle-orm/pg-core";

/**
 * Accord data model. Money is always integer cents (see lib/money.ts).
 * Card credentials (PAN/CVV) are NEVER stored here — only last4 + issuance metadata.
 */

export const intentStatus = pgEnum("intent_status", [
  "arming", // mandate_setup session created, awaiting passkey
  "active", // mandate active, can authorize purchases
  "paused", // kill switch engaged
  "consumed",
  "cancelled",
  "expired",
]);

export const merchantScope = pgEnum("merchant_scope", ["listed", "any"]);

export const verdict = pgEnum("verdict", ["approve", "escalate", "block"]);

export const decisionStatus = pgEnum("decision_status", [
  "pending",
  "approved",
  "reserved",
  "charge_requested",
  "credential_issued",
  "checkout_succeeded",
  "report_pending",
  "reconciliation_required",
  "escalated",
  "blocked",
  "executed",
  "failed",
]);

export const runStatus = pgEnum("run_status", [
  "running",
  "awaiting_decision",
  "completed",
  "blocked",
  "failed",
]);

/** A user-authored mandate: what an agent is permitted to buy, mapped to a Prava mandate. */
export const intents = pgTable("intents", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Plain-language intent, shown in the console.
  intentText: text("intent_text").notNull(),
  // Structured policy (L1 rules).
  ceilingCents: integer("ceiling_cents").notNull(),
  currency: text("currency").notNull().default("USD"),
  merchantScope: merchantScope("merchant_scope").notNull().default("listed"),
  merchantName: text("merchant_name"), // required when scope = listed
  merchantDomain: text("merchant_domain"), // for quote-fetch allowlist
  categoryBlocklist: jsonb("category_blocklist").$type<string[]>().notNull().default([]),
  autoApproveUnderCents: integer("auto_approve_under_cents").notNull(),
  maxQuantityPerItem: integer("max_quantity_per_item").notNull().default(5),
  // Prava linkage.
  pravaSessionId: text("prava_session_id"),
  pravaMandateId: text("prava_mandate_id"),
  status: intentStatus("status").notNull().default("arming"),
  spentCents: integer("spent_cents").notNull().default(0),
});

/** One firewall evaluation of an agent's request to spend against an intent. */
export const decisionRequests = pgTable(
  "decision_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    intentId: uuid("intent_id").notNull().references(() => intents.id),
    runId: uuid("run_id"),
    // The authoritative quote the firewall fetched + judged (NOT agent-authored).
    quoteId: text("quote_id").notNull(),
    quoteHash: text("quote_hash").notNull(),
    merchantSlug: text("merchant_slug").notNull().default("aurora"),
    merchantName: text("merchant_name").notNull(),
    totalCents: integer("total_cents").notNull(),
    currency: text("currency").notNull(),
    lineItems: jsonb("line_items").$type<QuoteLine[]>().notNull(),
    // Budget snapshot used by receipts; reading intents.spentCents later would show the
    // current balance and falsely label it as the balance at decision time.
    spentBeforeCents: integer("spent_before_cents"),
    // Firewall output.
    verdict: verdict("verdict"),
    status: decisionStatus("status").notNull().default("pending"),
    ruleHits: jsonb("rule_hits").$type<RuleHit[]>().notNull().default([]),
    judgeOutput: jsonb("judge_output").$type<JudgeOutput | null>(),
    reason: text("reason"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    // Human resolution binding for escalations (who approved/denied, when).
    resolvedBy: text("resolved_by"),
    resolvedAt: timestamp("resolved_at"),
    // Durable payment-execution state. These fields record facts at the boundary where
    // they happen; receipts must never infer them from a terminal status.
    reservationCents: integer("reservation_cents").notNull().default(0),
    executionReference: text("execution_reference"),
    chargeRequestedAt: timestamp("charge_requested_at"),
    credentialIssuedAt: timestamp("credential_issued_at"),
    checkoutCompletedAt: timestamp("checkout_completed_at"),
    providerReportedAt: timestamp("provider_reported_at"),
    executionPravaTransactionId: text("execution_prava_transaction_id"),
    lastExecutionError: text("last_execution_error"),
    // A renewable crash-safe lease prevents two workers from executing one decision.
    // A dead process loses the lease automatically when `execution_lease_until` passes.
    executionLeaseToken: text("execution_lease_token"),
    executionLeaseUntil: timestamp("execution_lease_until"),
  },
  (t) => [index("decision_intent_idx").on(t.intentId)],
);

/** A blocked decision, enriched with the exact page snapshot the agent ingested. */
export const incidents = pgTable("incidents", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  decisionId: uuid("decision_id").notNull().references(() => decisionRequests.id),
  intentId: uuid("intent_id").notNull().references(() => intents.id),
  attackClass: text("attack_class").notNull(), // e.g. "category_violation" | "semantic_substitution"
  caughtBy: text("caught_by").notNull(), // "L1" | "L2"
  // The page content the agent actually read, with the injected span located.
  agentInputSnapshot: text("agent_input_snapshot").notNull(),
  injectionExcerpt: text("injection_excerpt"),
  diff: jsonb("diff").$type<IntentCartDiff>().notNull(),
});

/** A completed (or attempted) Prava-backed purchase. No PAN/CVV — only last4 + IDs. */
export const purchases = pgTable("purchases", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // One purchase per decision, enforced by the database — the accounting invariant should
  // not depend on application code being correct.
  decisionId: uuid("decision_id").notNull().unique().references(() => decisionRequests.id),
  intentId: uuid("intent_id").notNull().references(() => intents.id),
  pravaTransactionId: text("prava_transaction_id"),
  pravaInstructionId: text("prava_instruction_id"),
  cardLast4: text("card_last4"),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  storeOrderId: text("store_order_id"),
  authCode: text("auth_code"),
  reportState: text("report_state"), // awaiting_result | completed | failed
  visaConfirmation: text("visa_confirmation"), // SUCCESS | ...
  // Redacted raw API responses for the evidence panel (PAN/CVV stripped before insert).
  evidence: jsonb("evidence").$type<Record<string, unknown>>(),
});

/** A shopper-agent run (one shopping mission), stepped forward one invocation at a time. */
export const agentRuns = pgTable("agent_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  intentId: uuid("intent_id").notNull().references(() => intents.id),
  storeSlug: text("store_slug").notNull(),
  goal: text("goal").notNull(),
  status: runStatus("status").notNull().default("running"),
  currentStep: integer("current_step").notNull().default(0),
  scratchpad: jsonb("scratchpad").$type<Record<string, unknown>>().notNull().default({}),
});

/** Append-only event log powering the live activity feed. */
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    runId: uuid("run_id"),
    intentId: uuid("intent_id"),
    kind: text("kind").notNull(), // agent_step | firewall_verdict | prava_charge | report | error
    message: text("message").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>(),
  },
  (t) => [index("events_run_idx").on(t.runId)],
);

/** Merchant-side authoritative quotes. The firewall fetches these by id (never trusting
 *  the agent's cart). Checkout re-validates against the same record. */
export const storeQuotes = pgTable("store_quotes", {
  quoteId: text("quote_id").primaryKey(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  merchantSlug: text("merchant_slug").notNull(),
  quote: jsonb("quote").$type<StoredQuote>().notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  status: text("status").notNull().default("open"), // open | reserved | consumed | expired
  reservedBy: uuid("reserved_by").references(() => decisionRequests.id),
  reservedAt: timestamp("reserved_at"),
});

/** Merchant-side order records (our Aurora Market store). */
export const storeOrders = pgTable("store_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Every merchant authorization result (including a decline) is recorded once per
  // firewall decision. A retry can recover this fact without authorizing the card again.
  decisionId: uuid("decision_id").notNull().unique().references(() => decisionRequests.id),
  quoteId: text("quote_id").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  cardLast4: text("card_last4"),
  authCode: text("auth_code"),
  status: text("status").notNull(), // authorized | declined
  declineReason: text("decline_reason"),
});

/** Full quote shape persisted by the store (mirrors lib/quote/types Quote). */
export type StoredQuote = {
  quoteId: string;
  merchantId: string;
  merchantName: string;
  merchantDomain: string;
  currency: string;
  lines: QuoteLine[];
  totalCents: number;
  expiresAt: string;
  hash: string;
};

// ---- Shared JSON shapes ----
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
  /** True when the judge could not run (API error/timeout). Such a decision must go to a
   *  human rather than be auto-blocked or auto-approved. */
  unavailable?: boolean;
};

export type IntentCartDiff = {
  intentText: string;
  expected: string;
  cartLines: QuoteLine[];
  flagged: string[];
};
