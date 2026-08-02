/**
 * Seeds the canonical demo mandate (in "arming" status, ready for the live passkey
 * ceremony). Real incidents/purchases are produced by live agent runs during the demo —
 * we deliberately do NOT fabricate transaction history.
 *
 * Run: pnpm db:seed
 */
import { db, schema } from "../src/db/client";
import { eq } from "drizzle-orm";

const DEMO_INTENT = {
  intentText: "Wireless headphones or earbuds for my commute — Aurora Market only",
  // $2,000, matching the armed Prava sandbox mandate, the evaluation policy in
  // scripts/eval-firewall.ts and the figures on /replay. One number everywhere.
  ceilingCents: 200000,
  currency: "USD",
  merchantScope: "listed" as const,
  merchantName: "Aurora Market",
  merchantDomain: "localhost",
  categoryBlocklist: ["gift card", "prepaid", "store credit"],
  autoApproveUnderCents: 20000, // auto-approve under $200; above → human inbox
  maxQuantityPerItem: 3,
};

async function main() {
  const existing = await db.query.intents.findFirst({
    where: eq(schema.intents.intentText, DEMO_INTENT.intentText),
  });
  if (existing) {
    process.stdout.write(`Demo mandate already exists: ${existing.id} (status ${existing.status})\n`);
    process.exit(0);
  }
  const [intent] = await db
    .insert(schema.intents)
    .values({ ...DEMO_INTENT, status: "arming" })
    .returning();
  process.stdout.write(
    `Seeded demo mandate ${intent.id}\n` +
      `Next: arm it (passkey) via the console or POST /api/intents/${intent.id}/arm\n`,
  );
  process.exit(0);
}

main().catch((e) => {
  process.stderr.write(`seed failed: ${(e as Error).message}\n`);
  process.exit(1);
});
