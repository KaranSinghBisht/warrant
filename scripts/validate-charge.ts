/**
 * Validates the mandate CHARGE mechanic against the now-active demo mandate, and answers
 * the load-bearing question: does one mandate allow multiple charges, or is one_time
 * single-use? Uses a tiny $1 charge to minimize budget use.
 * Run: pnpm tsx --env-file=.env.local scripts/validate-charge.ts
 */
import { PravaClient } from "../src/lib/prava/client";
import { redact, last4 } from "../src/lib/prava/redact";

const MANDATE = "mdt_01KZ168RGV9HG95RZBJ2RJBBXV";

async function mandateState(client: PravaClient, label: string) {
  const { data } = await client.getMandate(MANDATE);
  const d = data as Record<string, unknown>;
  console.log(`  [${label}] status=${d.status} spent=${d.spent ?? "?"} remaining=${d.remaining} chargeCount=${d.chargeCount ?? "?"}`);
}

async function main() {
  const client = new PravaClient();
  console.log("== before ==");
  await mandateState(client, "pre");

  console.log("\n== charge #1 ($1.00) ==");
  const { data: c1, responseId } = await client.chargeMandate(MANDATE, { amount: "1.00", reference: "warrant-val-1" });
  console.log("  responseId:", responseId);
  console.log("  status:", c1.status, "| fetchStatus:", c1.fetchStatus, "| txnId:", c1.transactionId);
  console.log("  credentials present:", Boolean(c1.credentials), "| last4:", last4(c1.credentials?.token));
  console.log("  errorCode:", c1.errorCode, "| errorMessage:", c1.errorMessage);
  console.log("  FULL (redacted):", JSON.stringify(redact(c1)).slice(0, 300));

  if (c1.transactionId && c1.status === "awaiting_result") {
    console.log("\n== report charge #1 (APPROVED) ==");
    const { data: r1 } = await client.reportMandateCharge(MANDATE, c1.transactionId, {
      txn_status: "APPROVED",
      txn_type: "PURCHASE",
      authorization_code: "AUTH-VAL001",
      response_code: "00",
      amount_paid: "1.00",
    });
    console.log("  report status:", r1.status, "| visa_confirmation:", r1.visa_confirmation);
    console.log("  FULL:", JSON.stringify(r1).slice(0, 300));
  }

  console.log("\n== after charge #1 ==");
  await mandateState(client, "post1");

  console.log("\n== charge #2 ($1.00) — DOES MULTI-CHARGE WORK? ==");
  const { data: c2 } = await client.chargeMandate(MANDATE, { amount: "1.00", reference: "warrant-val-2" });
  console.log("  status:", c2.status, "| credentials:", Boolean(c2.credentials), "| errorCode:", c2.errorCode, c2.errorMessage);
  if (c2.transactionId && c2.status === "awaiting_result") {
    await client.reportMandateCharge(MANDATE, c2.transactionId, { txn_status: "APPROVED", txn_type: "PURCHASE", response_code: "00", amount_paid: "1.00" });
    console.log("  reported charge #2");
  }
  await mandateState(client, "post2");

  console.log("\n== over-cap charge ($500 > $400) — expect refusal ==");
  const { data: c3 } = await client.chargeMandate(MANDATE, { amount: "500.00", reference: "warrant-val-overcap" });
  console.log("  status:", c3.status, "| errorCode:", c3.errorCode, "| errorMessage:", c3.errorMessage);

  console.log("\nDONE — read the states above. active after 2 charges = multi-charge OK.");
  process.exit(0);
}
main().catch((e) => {
  console.error("validate-charge failed:", (e as Error).message);
  const raw = (e as { raw?: unknown }).raw;
  if (raw) console.log(JSON.stringify(raw, null, 2));
  process.exit(1);
});
