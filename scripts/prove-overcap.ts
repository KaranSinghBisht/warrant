/**
 * Does Prava itself refuse a charge above the mandate's remaining amount?
 *
 * Warrant's L1 rules already block an over-ceiling cart long before this point, so the
 * product never asks. That makes "the provider enforces the cap too" an untested claim
 * unless we go around Warrant and ask directly — which is what this does.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/prove-overcap.ts
 */
import { PravaClient } from "../src/lib/prava/client";

const MANDATE = process.env.WARRANT_DEMO_MANDATE_ID ?? "mdt_01KZ18WP7K3H486F7VS5PZ66GH";

async function attempt(client: PravaClient, amount: string, label: string) {
  try {
    const { data } = await client.chargeMandate(MANDATE, {
      amount,
      reference: `overcap-probe-${label}-${process.hrtime()[1]}`,
    });
    if (data.transactionId) {
      await client
        .reportMandateCharge(MANDATE, data.transactionId, {
          txn_status: "DECLINED",
          txn_type: "PURCHASE",
          response_code: "05",
        })
        .catch(() => {});
    }
    return { label, amount, status: data.status, errorCode: data.errorCode, errorMessage: data.errorMessage };
  } catch (e) {
    return { label, amount, threw: (e as Error).message };
  }
}

async function main() {
  const client = new PravaClient();
  const { data: mandate } = await client.getMandate(MANDATE);
  const remaining = Number(mandate.remaining ?? "0");
  const overCap = (remaining + 500).toFixed(2);

  console.log(`mandate ${MANDATE}`);
  console.log(`approved ${mandate.approvedAmount} · spent ${mandate.spent} · remaining ${mandate.remaining}\n`);

  const over = await attempt(client, overCap, "over-cap");
  console.log(`over-cap  $${over.amount} (remaining + $500)`);
  console.log(`  status=${over.status ?? "-"} code=${over.errorCode ?? "-"} threw=${over.threw ?? "-"}`);
  if (over.errorMessage) console.log(`  ${over.errorMessage}`);

  const refused =
    Boolean(over.threw) ||
    over.status === "failed" ||
    Boolean(over.errorCode);
  const cited = `${over.threw ?? ""}${over.errorMessage ?? ""}${over.errorCode ?? ""}`.toLowerCase();
  const citesAmount = /amount|exceed|limit|cap|insufficient|remaining|balance/.test(cited);

  console.log(
    `\n${refused ? "✓ refused" : "✗ NOT refused — do not claim provider-side cap enforcement"}` +
      `${refused && !citesAmount ? "\n⚠ refused, but the reason does not mention the amount — the sandbox is currently degraded, so this run cannot distinguish a cap refusal from the outage. Re-run when healthy before citing it." : ""}`,
  );
}

main().catch((e) => {
  console.error("probe failed:", (e as Error).message);
  process.exit(1);
});
