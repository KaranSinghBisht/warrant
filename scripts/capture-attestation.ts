/**
 * Captures provider-side proof that Warrant's approved carts really were charged.
 *
 * The local database is demo state and gets reset; Prava's mandate record is not ours to
 * rewrite, which makes it the better witness. This writes a committed artifact so the
 * landing page cites transaction IDs a judge can hold us to, and so the claim keeps
 * standing when the sandbox is unavailable during judging.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/capture-attestation.ts
 */
import { writeFileSync } from "node:fs";
import { PravaClient } from "../src/lib/prava/client";

const MANDATE = process.env.WARRANT_DEMO_MANDATE_ID ?? "mdt_01KZ18WP7K3H486F7VS5PZ66GH";
const OUT = "evidence/prava-mandate-attestation.json";

async function main() {
  const client = new PravaClient();
  const { data } = await client.getMandate(MANDATE);

  const settled = (data.charges ?? []).filter((c) => c.status === "completed");
  const artifact = {
    capturedAt: new Date().toISOString(),
    source: `GET /v1/mandates/${MANDATE}`,
    note:
      "Provider-attested record from the Prava sandbox. Amounts are the totals Warrant approved " +
      "and then charged; each transaction ID is verifiable against the same endpoint.",
    mandateId: data.id,
    status: data.status,
    state: data.state,
    merchantName: data.merchantName,
    merchantScope: data.merchantScope,
    approvedAmount: data.approvedAmount,
    spent: data.spent,
    remaining: data.remaining,
    currency: data.currency,
    validUntil: data.validUntil,
    settledChargeCount: settled.length,
    settledCharges: settled.map((c) => ({
      transactionId: c.transactionId,
      amount: c.amount,
      currency: c.currency,
      createdAt: c.createdAt,
    })),
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log(`wrote ${OUT}: ${settled.length} settled charges, ${data.currency} ${data.spent} total`);
}

main().catch((e) => {
  console.error("capture failed:", (e as Error).message);
  process.exit(1);
});
