/**
 * Does pausing the mandate actually stop Prava, or only stop Warrant?
 *
 * In the product, Warrant refuses a paused intent before it ever calls the provider — which
 * is correct behaviour but means the demo never shows the provider's own refusal. So this
 * script deliberately bypasses Warrant and calls Prava directly, in three steps:
 *
 *   1. charge while active   — establish the baseline error, if any
 *   2. pause, then charge    — the provider's answer with no Warrant in the path
 *   3. resume, then charge   — confirm the pause was the cause and leave the mandate usable
 *
 * A different error in step 2 than in steps 1 and 3 is provider-side enforcement.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/prove-kill-switch.ts
 */
import { PravaClient } from "../src/lib/prava/client";

const MANDATE = process.env.WARRANT_DEMO_MANDATE_ID ?? "mdt_01KZ18WP7K3H486F7VS5PZ66GH";

type Probe = { phase: string; status?: string; errorCode?: string; errorMessage?: string; threw?: string };

async function charge(client: PravaClient, phase: string): Promise<Probe> {
  try {
    const { data } = await client.chargeMandate(MANDATE, {
      amount: "1.00",
      reference: `killswitch-probe-${phase}-${process.hrtime()[1]}`,
      purchase_context: [
        {
          merchant_details: { name: "Aurora Market", url: "https://aurora-market.example.com", country_code_iso2: "US" },
          product_details: [{ description: "Probe", unit_price: "1.00", quantity: 1, product_id: "probe" }],
        },
      ],
    });
    // A probe that somehow succeeds must not inflate the mandate's spend.
    if (data.transactionId) {
      await client
        .reportMandateCharge(MANDATE, data.transactionId, {
          txn_status: "DECLINED",
          txn_type: "PURCHASE",
          response_code: "05",
        })
        .catch(() => {});
    }
    return { phase, status: data.status, errorCode: data.errorCode, errorMessage: data.errorMessage };
  } catch (e) {
    return { phase, threw: (e as Error).message };
  }
}

async function main() {
  const client = new PravaClient();
  const results: Probe[] = [];

  results.push(await charge(client, "active-before"));

  await client.pauseMandate(MANDATE);
  const paused = await client.getMandate(MANDATE);
  console.log(`mandate status after pause: ${paused.data.status} / ${paused.data.state}`);
  results.push(await charge(client, "paused"));

  await client.resumeMandate(MANDATE);
  const resumed = await client.getMandate(MANDATE);
  console.log(`mandate status after resume: ${resumed.data.status} / ${resumed.data.state}\n`);
  results.push(await charge(client, "active-after"));

  for (const r of results) {
    console.log(
      `${r.phase.padEnd(14)} status=${r.status ?? "-"} code=${r.errorCode ?? "-"} threw=${r.threw ?? "-"}`,
    );
    if (r.errorMessage) console.log(`${" ".repeat(15)}${r.errorMessage}`);
  }

  const [before, whilePaused, after] = results;
  const signature = (p: Probe) => `${p.status ?? ""}|${p.errorCode ?? ""}|${p.threw ?? ""}`;
  const enforced = signature(whilePaused) !== signature(before) || signature(whilePaused) !== signature(after);
  console.log(
    `\n${enforced ? "✓ PROVIDER-SIDE ENFORCEMENT OBSERVED" : "✗ no difference while paused — do not claim provider-side enforcement"}`,
  );
}

main().catch((e) => {
  console.error("probe failed:", (e as Error).message);
  process.exit(1);
});
