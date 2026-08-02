/**
 * T+0–2h HARD GATE. Validates the Prava sandbox flow end-to-end and answers the
 * open questions that decide our architecture (mandate path vs. session fallback).
 *
 * Run: pnpm validate:prava
 * Requires PRAVA_SECRET_KEY (sk_test_...) in .env.local and a Touch ID / passkey device.
 *
 * The script is intentionally verbose: it dumps every (redacted) response so we can
 * read the REAL field names the sandbox returns, since several are unverified.
 *
 * Env is loaded via node's native --env-file=.env.local (see package.json script).
 */
import { PravaClient } from "../src/lib/prava/client";
import { redact } from "../src/lib/prava/redact";
import { PravaError } from "../src/lib/prava/types";

const MERCHANT = {
  name: "Aurora Market",
  url: "https://aurora.example.com",
  country_code_iso2: "US",
};

function log(label: string, data: unknown) {
  console.log(`\n=== ${label} ===`);
  console.dir(redact(data), { depth: 6, colors: true });
}

function heading(text: string) {
  console.log(`\n\n########## ${text} ##########`);
}

async function waitForEnter(prompt: string) {
  console.log(`\n>>> ${prompt}`);
  console.log(">>> Press ENTER here once done...");
  await new Promise<void>((resolve) => {
    process.stdin.resume();
    process.stdin.once("data", () => {
      process.stdin.pause();
      resolve();
    });
  });
}

async function main() {
  const client = new PravaClient();

  heading("STEP 0 — health");
  const health = await client.health();
  log("GET /health", health.data);

  heading("STEP 1 — create mandate_setup session");
  let sessionId: string;
  let iframeUrl: string;
  try {
    const session = await client.createSession({
      user_id: "warrant-validation-user",
      user_email: (process.env.WARRANT_CARDHOLDER_EMAIL ?? "warrant-demo@example.com"),
      total_amount: "200.00",
      currency: "USD",
      purchase_context: [
        {
          merchant_details: MERCHANT,
          product_details: [{ description: "Aurora Market purchases", unit_price: "200.00", quantity: 1 }],
        },
      ],
      description: "Warrant firewall-governed purchases at Aurora Market, up to $200",
      mandate_setup: {
        intent: "mandate_setup",
        recurring_frequency: "one_time",
        merchant_scope: "listed",
        max_charges: 3,
      },
    });
    log("POST /v1/sessions (mandate_setup) — FULL RESPONSE, note field names", session.data);
    console.log("response-id:", session.responseId);
    sessionId = session.data.session_id;
    iframeUrl = session.data.iframe_url;
    console.log("\nauthorizeOnly:", session.data.authorizeOnly);
  } catch (e) {
    reportError("create mandate_setup session", e);
    return;
  }

  heading("STEP 2 — human passkey ceremony");
  console.log("\nOpen this URL in Chrome/Safari and complete card entry + OTP (from your Prava SMS) + Touch ID:");
  console.log("\n  " + iframeUrl + "\n");
  await waitForEnter("Complete the passkey approval in the browser, then come back.");

  heading("STEP 3 — discover the mandate (does it reach 'active'?)");
  let mandateId: string | undefined;
  // Try the session's payment-result first (may carry a mandate ref), then listMandates.
  try {
    const pr = await client.getPaymentResult(sessionId);
    log("GET payment-result (after passkey)", pr.data);
    mandateId = findMandateId(pr.data);
  } catch (e) {
    reportError("payment-result after passkey", e);
  }
  try {
    const mandates = await client.listMandates();
    log("GET /v1/mandates — look for an ACTIVE mandate here", mandates.data);
    if (!mandateId) mandateId = findMandateId(mandates.data);
  } catch (e) {
    reportError("listMandates", e);
  }

  if (!mandateId) {
    console.log("\n!!! Could not auto-discover mandate id. Paste it from the dumps above:");
    mandateId = (await readLine("mandate_id = ")).trim();
  }
  if (!mandateId) {
    console.log("No mandate id — stopping. (Answers Q: mandate activation path unclear.)");
    return;
  }

  try {
    const m = await client.getMandate(mandateId);
    log(`GET /v1/mandates/${mandateId} — STATUS should be 'active'`, m.data);
  } catch (e) {
    reportError("getMandate", e);
  }

  heading("STEP 4 — charge #1 (single headless charge, no passkey)");
  const charge1 = await tryCharge(client, mandateId, "49.99", "warrant-val-charge-1");

  heading("STEP 5 — charge #2 (DOES multi-charge work on one mandate?)");
  await tryCharge(client, mandateId, "19.99", "warrant-val-charge-2");

  heading("STEP 6 — over-cap charge (expect THRESHOLD_EXCEEDED / refusal)");
  await tryCharge(client, mandateId, "500.00", "warrant-val-overcap");

  heading("STEP 7 — pause mandate, then charge (expect refusal), then resume");
  try {
    const paused = await client.pauseMandate(mandateId);
    log("POST pause", paused.data);
  } catch (e) {
    reportError("pause", e);
  }
  await tryCharge(client, mandateId, "9.99", "warrant-val-after-pause");
  try {
    const resumed = await client.resumeMandate(mandateId);
    log("POST resume", resumed.data);
  } catch (e) {
    reportError("resume", e);
  }

  heading("SUMMARY");
  console.log("Charge #1 result captured:", charge1 ? "yes" : "no");
  console.log("Read the dumps above and update memory prava-api-mechanics with verified answers:");
  console.log("  - mandate reaches active? (STEP 3)");
  console.log("  - multi-charge on one mandate? (STEP 5)");
  console.log("  - over-cap refusal code? (STEP 6)");
  console.log("  - pause blocks charge? (STEP 7)");
  console.log("  - what does report-status / visa_confirmation actually confirm? (run STEP 4 report)");
  process.exit(0);
}

async function tryCharge(client: PravaClient, mandateId: string, amount: string, reference: string) {
  try {
    const res = await client.chargeMandate(mandateId, { amount, reference });
    log(`POST /v1/mandates/${mandateId}/charge amount=${amount}`, res.data);
    console.log("response-id:", res.responseId);
    const txnId = res.data.transactionId;
    const status = res.data.status;
    const gotCreds = Boolean(res.data.credentials || res.data.encrypted_payload);
    console.log(`-> status=${status} txnId=${txnId} credentials_present=${gotCreds}`);
    // If we got a chargeable credential, exercise the report endpoint to learn what
    // "completed" + visa_confirmation actually mean.
    if (txnId && status === "awaiting_result") {
      const report = await client.reportMandateCharge(mandateId, txnId, {
        txn_status: "APPROVED",
        txn_type: "PURCHASE",
        response_code: "00",
        amount_paid: amount,
      });
      log("POST charge report (APPROVED)", report.data);
    }
    return res.data;
  } catch (e) {
    reportError(`charge ${amount}`, e);
    return null;
  }
}

function findMandateId(obj: unknown): string | undefined {
  // Best-effort scan for a mandate id / mandateId field anywhere in the payload.
  let found: string | undefined;
  const visit = (v: unknown) => {
    if (found || !v || typeof v !== "object") return;
    for (const [k, val] of Object.entries(v)) {
      if (found) break;
      if ((k === "mandateId" || k === "mandate_id") && typeof val === "string") {
        found = val;
        return;
      }
      if (k === "id" && typeof val === "string" && /^(mand|mnd|mandate)_/i.test(val)) {
        found = val;
        return;
      }
      visit(val);
    }
  };
  visit(obj);
  return found;
}

function reportError(where: string, e: unknown) {
  if (e instanceof PravaError) {
    console.error(`\nXXX ${where} -> PravaError status=${e.status} code=${e.code} responseId=${e.responseId}`);
    console.error("   message:", e.message);
    console.dir(redact(e.raw), { depth: 5 });
  } else {
    console.error(`\nXXX ${where} -> ${(e as Error).message}`);
  }
}

function readLine(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once("data", (d) => {
      process.stdin.pause();
      resolve(d.toString());
    });
  });
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
