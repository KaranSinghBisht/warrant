/**
 * Smoke test for the Aurora Market storefront pipeline: issue a quote, fetch it back,
 * verify its integrity hash, and authorize a Luhn-valid test card against it.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/test-store.ts
 * Requires DATABASE_URL in .env.local (schema already pushed).
 */
import { issueQuote, getQuote } from "../src/lib/store/quotes";
import { verifyQuoteIntegrity } from "../src/lib/quote/hash";
import { authorize } from "../src/lib/store/acquirer";
import { AURORA } from "../src/lib/store/catalog";

async function main() {
  const quote = await issueQuote(AURORA.slug, [
    { productId: "aurora-anc-headphones", quantity: 1 },
  ]);
  console.log("issued quote:", quote.quoteId, "total cents:", quote.totalCents);

  const fetched = await getQuote(quote.quoteId);
  if (!fetched) throw new Error("getQuote returned null for a quote we just issued");
  console.log("fetched quote:", fetched.quoteId);

  if (!verifyQuoteIntegrity(fetched)) {
    throw new Error("quote failed integrity verification");
  }
  console.log("integrity check: OK");

  const result = authorize({
    // Universal public Visa test PAN (Luhn-valid, tied to no account) — never a real card.
    pan: "4111111111111111",
    cvv: "757",
    expMonth: 12,
    expYear: 27,
    amountCents: fetched.totalCents,
    quoteTotalCents: fetched.totalCents,
  });
  console.log("authorize result:", result);

  if (!result.approved) {
    throw new Error(`expected approval, got decline: ${result.declineReason}`);
  }

  console.log("PASS");
  process.exit(0);
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
