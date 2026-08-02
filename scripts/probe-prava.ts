/**
 * Polls Prava's credential minting until it recovers (or gives up), so we know the moment
 * the sandbox is healthy again. Uses a tiny $1 charge; a successful probe is reported to
 * Prava as DECLINED so it doesn't inflate the mandate's spend.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/probe-prava.ts
 */
import { PravaClient } from "../src/lib/prava/client";

const MANDATE = "mdt_01KZ18WP7K3H486F7VS5PZ66GH";
const ATTEMPTS = Number(process.env.PROBE_ATTEMPTS ?? 30);
const INTERVAL_MS = 60_000;

async function main() {
  const client = new PravaClient();
  for (let i = 1; i <= ATTEMPTS; i++) {
    const stamp = new Date().toISOString().slice(11, 19);
    try {
      const { data } = await client.chargeMandate(MANDATE, {
        amount: "1.00",
        reference: `probe-${i}-${stamp.replace(/:/g, "")}`,
      });
      if (data.credentials && data.status === "awaiting_result") {
        // Recovered. Void the probe charge so it doesn't count as spend.
        if (data.transactionId) {
          await client
            .reportMandateCharge(MANDATE, data.transactionId, { txn_status: "DECLINED", txn_type: "PURCHASE", response_code: "05" })
            .catch(() => undefined);
        }
        console.log(`[${stamp}] ✅ PRAVA_RECOVERED — credential minting works again (attempt ${i}).`);
        process.exit(0);
      }
      console.log(`[${stamp}] attempt ${i}/${ATTEMPTS}: still failing — ${data.errorCode ?? "?"} ${data.errorMessage ?? ""}`);
    } catch (e) {
      console.log(`[${stamp}] attempt ${i}/${ATTEMPTS}: threw — ${(e as Error).message}`);
    }
    if (i < ATTEMPTS) await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }
  console.log("⏱️ PRAVA_STILL_DOWN after all attempts — escalate to Prava support.");
  process.exit(1);
}

main().catch((e) => {
  console.error("probe failed:", e);
  process.exit(1);
});
