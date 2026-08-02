CREATE TYPE "public"."decision_status" AS ENUM('pending', 'approved', 'reserved', 'charge_requested', 'credential_issued', 'checkout_succeeded', 'report_pending', 'reconciliation_required', 'escalated', 'blocked', 'executed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."intent_status" AS ENUM('arming', 'active', 'paused', 'consumed', 'cancelled', 'expired');--> statement-breakpoint
CREATE TYPE "public"."merchant_scope" AS ENUM('listed', 'any');--> statement-breakpoint
CREATE TYPE "public"."run_status" AS ENUM('running', 'awaiting_decision', 'completed', 'blocked', 'failed');--> statement-breakpoint
CREATE TYPE "public"."verdict" AS ENUM('approve', 'escalate', 'block');--> statement-breakpoint
CREATE TABLE "agent_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"intent_id" uuid NOT NULL,
	"store_slug" text NOT NULL,
	"goal" text NOT NULL,
	"status" "run_status" DEFAULT 'running' NOT NULL,
	"current_step" integer DEFAULT 0 NOT NULL,
	"scratchpad" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "decision_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"intent_id" uuid NOT NULL,
	"run_id" uuid,
	"quote_id" text NOT NULL,
	"quote_hash" text NOT NULL,
	"merchant_slug" text DEFAULT 'aurora' NOT NULL,
	"merchant_name" text NOT NULL,
	"total_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"line_items" jsonb NOT NULL,
	"verdict" "verdict",
	"status" "decision_status" DEFAULT 'pending' NOT NULL,
	"rule_hits" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"judge_output" jsonb,
	"reason" text,
	"idempotency_key" text NOT NULL,
	"resolved_by" text,
	"resolved_at" timestamp,
	"reservation_cents" integer DEFAULT 0 NOT NULL,
	"execution_reference" text,
	"charge_requested_at" timestamp,
	"credential_issued_at" timestamp,
	"checkout_completed_at" timestamp,
	"provider_reported_at" timestamp,
	"execution_prava_transaction_id" text,
	"last_execution_error" text,
	"execution_lease_token" text,
	"execution_lease_until" timestamp,
	CONSTRAINT "decision_requests_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"run_id" uuid,
	"intent_id" uuid,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"data" jsonb
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"decision_id" uuid NOT NULL,
	"intent_id" uuid NOT NULL,
	"attack_class" text NOT NULL,
	"caught_by" text NOT NULL,
	"agent_input_snapshot" text NOT NULL,
	"injection_excerpt" text,
	"diff" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"intent_text" text NOT NULL,
	"ceiling_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"merchant_scope" "merchant_scope" DEFAULT 'listed' NOT NULL,
	"merchant_name" text,
	"merchant_domain" text,
	"category_blocklist" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"auto_approve_under_cents" integer NOT NULL,
	"max_quantity_per_item" integer DEFAULT 5 NOT NULL,
	"prava_session_id" text,
	"prava_mandate_id" text,
	"status" "intent_status" DEFAULT 'arming' NOT NULL,
	"spent_cents" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"decision_id" uuid NOT NULL,
	"intent_id" uuid NOT NULL,
	"prava_transaction_id" text,
	"prava_instruction_id" text,
	"card_last4" text,
	"amount_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"store_order_id" text,
	"auth_code" text,
	"report_state" text,
	"visa_confirmation" text,
	"evidence" jsonb,
	CONSTRAINT "purchases_decision_id_unique" UNIQUE("decision_id")
);
--> statement-breakpoint
CREATE TABLE "store_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"decision_id" uuid NOT NULL,
	"quote_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"card_last4" text,
	"auth_code" text,
	"status" text NOT NULL,
	"decline_reason" text,
	CONSTRAINT "store_orders_decision_id_unique" UNIQUE("decision_id")
);
--> statement-breakpoint
CREATE TABLE "store_quotes" (
	"quote_id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"merchant_slug" text NOT NULL,
	"quote" jsonb NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"reserved_by" uuid,
	"reserved_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_intent_id_intents_id_fk" FOREIGN KEY ("intent_id") REFERENCES "public"."intents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decision_requests" ADD CONSTRAINT "decision_requests_intent_id_intents_id_fk" FOREIGN KEY ("intent_id") REFERENCES "public"."intents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_decision_id_decision_requests_id_fk" FOREIGN KEY ("decision_id") REFERENCES "public"."decision_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_intent_id_intents_id_fk" FOREIGN KEY ("intent_id") REFERENCES "public"."intents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_decision_id_decision_requests_id_fk" FOREIGN KEY ("decision_id") REFERENCES "public"."decision_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_intent_id_intents_id_fk" FOREIGN KEY ("intent_id") REFERENCES "public"."intents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_decision_id_decision_requests_id_fk" FOREIGN KEY ("decision_id") REFERENCES "public"."decision_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "decision_intent_idx" ON "decision_requests" USING btree ("intent_id");--> statement-breakpoint
CREATE INDEX "events_run_idx" ON "events" USING btree ("run_id");