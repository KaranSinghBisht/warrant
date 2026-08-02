/** Database-backed checks for quote reservation, idempotency, and receipt evidence. */
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db/client";
import { buildReceipt } from "../src/lib/console/receipt";
import { reserveQuoteForDecision } from "../src/lib/store/quotes";
import { issueQuote } from "../src/lib/store/quotes";

async function main() {
  const [intent] = await db
    .insert(schema.intents)
    .values({
      intentText: "database invariant test",
      ceilingCents: 100_000,
      currency: "USD",
      merchantScope: "listed",
      merchantName: "Aurora Market",
      categoryBlocklist: [],
      autoApproveUnderCents: 100_000,
      maxQuantityPerItem: 3,
      status: "active",
      pravaMandateId: `test-mandate-${Date.now()}`,
    })
    .returning();
  const decisionIds: string[] = [];
  const quoteIds: string[] = [];

  try {
    const quote = await issueQuote("aurora", [{ productId: "wave-earbuds-pro", quantity: 1 }]);
    quoteIds.push(quote.quoteId);
    const decisions = await db
      .insert(schema.decisionRequests)
      .values([0, 1].map((n) => ({
        intentId: intent.id,
        quoteId: quote.quoteId,
        quoteHash: quote.hash,
        merchantSlug: "aurora",
        merchantName: quote.merchantName,
        totalCents: quote.totalCents,
        currency: quote.currency,
        lineItems: quote.lines,
        verdict: "approve" as const,
        status: "approved" as const,
        idempotencyKey: `db-invariant-${Date.now()}-${n}`,
      })))
      .returning();
    decisionIds.push(...decisions.map((d) => d.id));

    const reservations = await Promise.all(
      decisions.map((decision) =>
        db.transaction((tx) => reserveQuoteForDecision(tx, {
          quoteId: quote.quoteId,
          merchantSlug: "aurora",
          expectedHash: quote.hash,
          decisionId: decision.id,
        })),
      ),
    );
    assert.equal(reservations.filter(Boolean).length, 1, "only one concurrent quote reservation may win");

    const expired = await issueQuote("aurora", [{ productId: "wave-earbuds-pro", quantity: 1 }]);
    quoteIds.push(expired.quoteId);
    await db.update(schema.storeQuotes).set({ expiresAt: new Date(0) }).where(eq(schema.storeQuotes.quoteId, expired.quoteId));
    const staleReserved = await db.transaction((tx) => reserveQuoteForDecision(tx, {
      quoteId: expired.quoteId,
      merchantSlug: "aurora",
      expectedHash: expired.hash,
      decisionId: decisions[0].id,
    }));
    assert.equal(staleReserved, false, "expired quote must fail before payment execution");

    await db
      .update(schema.decisionRequests)
      .set({ status: "failed", chargeRequestedAt: new Date(), credentialIssuedAt: null })
      .where(eq(schema.decisionRequests.id, decisions[0].id));
    const receipt = await buildReceipt(decisions[0].id);
    assert.equal((receipt?.credential as { pravaChargeRequested: boolean }).pravaChargeRequested, true);
    assert.equal((receipt?.credential as { credentialIssued: boolean }).credentialIssued, false);
    assert.equal((receipt?.credential as { state: string }).state, "ISSUANCE_FAILED");

    const writes = await Promise.allSettled([
      db.insert(schema.purchases).values({
        decisionId: decisions[0].id,
        intentId: intent.id,
        amountCents: quote.totalCents,
        currency: quote.currency,
      }),
      db.insert(schema.purchases).values({
        decisionId: decisions[0].id,
        intentId: intent.id,
        amountCents: quote.totalCents,
        currency: quote.currency,
      }),
    ]);
    assert.equal(writes.filter((r) => r.status === "fulfilled").length, 1, "one purchase per decision is DB-enforced");

    console.log("ALL DATABASE INVARIANT CHECKS PASSED");
  } finally {
    await db.delete(schema.purchases).where(eq(schema.purchases.intentId, intent.id));
    await db.delete(schema.storeOrders).where(eq(schema.storeOrders.decisionId, decisionIds[0] ?? "00000000-0000-0000-0000-000000000000"));
    for (const id of quoteIds) await db.delete(schema.storeQuotes).where(eq(schema.storeQuotes.quoteId, id));
    for (const id of decisionIds) await db.delete(schema.decisionRequests).where(eq(schema.decisionRequests.id, id));
    await db.delete(schema.events).where(eq(schema.events.intentId, intent.id));
    await db.delete(schema.intents).where(eq(schema.intents.id, intent.id));
  }
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
