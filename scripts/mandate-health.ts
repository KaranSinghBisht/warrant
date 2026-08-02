/**
 * Distinguishes "Prava sandbox outage" from "our mandate is exhausted/expired/revoked".
 * Both surface identically at the charge endpoint (FETCH_AGENTIC_CREDS_ERROR), so read
 * the mandate resource itself to tell them apart.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/mandate-health.ts
 */
import { PravaClient } from "../src/lib/prava/client";
import { redact } from "../src/lib/prava/redact";

const MANDATE = "mdt_01KZ18WP7K3H486F7VS5PZ66GH";

async function main() {
  const client = new PravaClient();
  const { data } = await client.getMandate(MANDATE);
  // Mandate records do not normally carry PAN/CVV, but diagnostics get pasted into
  // issues and chat logs — run everything from the provider through the same filter.
  console.log(JSON.stringify(redact(data), null, 2));
}

main().catch((e) => {
  console.error("THREW:", e);
  process.exit(1);
});
