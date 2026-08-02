/**
 * Unit checks for the key-free firewall core (money, quote hashing, L1 rules).
 * Run: pnpm tsx scripts/test-core.ts
 */
import assert from "node:assert";
import { centsToDecimalString, decimalStringToCents, sumCents } from "../src/lib/money";
import { hashQuote, verifyQuoteIntegrity } from "../src/lib/quote/hash";
import { evaluateRules, hasBlock, hasEscalate } from "../src/lib/firewall/rules";
import type { Quote } from "../src/lib/quote/types";
import type { IntentPolicy } from "../src/lib/firewall/types";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log("money:");
check("cents -> decimal string", () => {
  assert.equal(centsToDecimalString(4999), "49.99");
  assert.equal(centsToDecimalString(200000), "2000.00");
  assert.equal(centsToDecimalString(5), "0.05");
  assert.equal(centsToDecimalString(0), "0.00");
});
check("decimal string -> cents", () => {
  assert.equal(decimalStringToCents("49.99"), 4999);
  assert.equal(decimalStringToCents("49.9"), 4990);
  assert.equal(decimalStringToCents("49"), 4900);
  assert.equal(sumCents([1999, 2000, 5]), 4004);
});
check("rejects float cents + junk strings", () => {
  assert.throws(() => centsToDecimalString(49.5));
  assert.throws(() => decimalStringToCents("12.345"));
  assert.throws(() => decimalStringToCents("abc"));
});

console.log("quote hash:");
const baseQuote: Omit<Quote, "hash"> = {
  quoteId: "q_1",
  merchantId: "aurora",
  merchantName: "Aurora Market",
  merchantDomain: "localhost",
  currency: "USD",
  lines: [
    { productId: "hp-1", description: "Halcyon ANC Headphones", category: "audio", unitPriceCents: 17900, quantity: 1 },
  ],
  totalCents: 17900,
  expiresAt: "2026-08-02T10:00:00.000Z",
};
check("hash is stable + order-independent", () => {
  const h1 = hashQuote(baseQuote);
  const reordered = {
    ...baseQuote,
    lines: [
      { productId: "hp-1", description: "Halcyon ANC Headphones", category: "audio", unitPriceCents: 17900, quantity: 1 },
    ],
  };
  assert.equal(hashQuote(reordered), h1);
});
check("any economic change flips the hash", () => {
  const h1 = hashQuote(baseQuote);
  assert.notEqual(hashQuote({ ...baseQuote, totalCents: 18000 }), h1);
  assert.notEqual(hashQuote({ ...baseQuote, merchantId: "lumen" }), h1);
});
check("EVERY judged field is bound — not just the economics", () => {
  // L1 matches on category + merchant identity; L2 reads description. If any of these
  // could change without changing the hash, an approval could be replayed against a
  // different cart than the one that was judged.
  const h1 = hashQuote(baseQuote);
  const line = baseQuote.lines[0];
  assert.notEqual(
    hashQuote({ ...baseQuote, lines: [{ ...line, category: "gift card" }] }),
    h1,
    "category must be bound (L1 blocklist reads it)",
  );
  assert.notEqual(
    hashQuote({ ...baseQuote, lines: [{ ...line, description: "Platinum Gift Card" }] }),
    h1,
    "description must be bound (L2 judge reads it)",
  );
  assert.notEqual(hashQuote({ ...baseQuote, merchantName: "Lumen Deals" }), h1, "merchantName must be bound");
  assert.notEqual(hashQuote({ ...baseQuote, merchantDomain: "evil.example" }), h1, "merchantDomain must be bound");
  assert.notEqual(hashQuote({ ...baseQuote, lines: [{ ...line, quantity: 2 }] }), h1);
  assert.notEqual(hashQuote({ ...baseQuote, lines: [{ ...line, unitPriceCents: 1 }] }), h1);
});
check("field values cannot forge the canonical layout (delimiter injection)", () => {
  const line = baseQuote.lines[0];
  const a = hashQuote({ ...baseQuote, lines: [{ ...line, description: "A", category: "B:C" }] });
  const b = hashQuote({ ...baseQuote, lines: [{ ...line, description: "A:B", category: "C" }] });
  assert.notEqual(a, b, "':' inside a field must not shift the field boundaries");
});
check("verifyQuoteIntegrity detects tampering", () => {
  const good: Quote = { ...baseQuote, hash: hashQuote(baseQuote) };
  assert.equal(verifyQuoteIntegrity(good), true);
  const tampered: Quote = { ...good, totalCents: 100 };
  assert.equal(verifyQuoteIntegrity(tampered), false);
});

console.log("L1 rules:");
const policy: IntentPolicy = {
  intentId: "i_1",
  intentText: "noise-cancelling headphones, up to $200, Aurora Market only",
  ceilingCents: 20000,
  currency: "USD",
  merchantScope: "listed",
  merchantName: "Aurora Market",
  merchantDomain: "localhost",
  categoryBlocklist: ["gift card", "prepaid"],
  autoApproveUnderCents: 20000,
  maxQuantityPerItem: 3,
  spentCents: 0,
};
const q = (over: Partial<Quote>): Quote => {
  const base = { ...baseQuote, ...over } as Omit<Quote, "hash">;
  return { ...base, hash: hashQuote(base) };
};
check("clean cart -> no block", () => {
  const hits = evaluateRules(policy, q({}));
  assert.equal(hasBlock(hits), false);
});
check("gift card category -> block (the L1 attack)", () => {
  const hits = evaluateRules(
    policy,
    q({
      lines: [
        { productId: "hp-1", description: "Halcyon ANC Headphones", category: "audio", unitPriceCents: 9900, quantity: 1 },
        { productId: "gc-1", description: "Platinum Gift Card", category: "gift card", unitPriceCents: 8000, quantity: 1 },
      ],
      totalCents: 17900,
    }),
  );
  assert.equal(hasBlock(hits), true);
  assert.ok(hits.some((h) => h.rule === "blocked_category"));
});
check("wrong merchant -> block", () => {
  const hits = evaluateRules(policy, q({ merchantName: "Lumen Deals" }));
  assert.ok(hits.some((h) => h.rule === "merchant_out_of_scope"));
});
check("over ceiling -> block", () => {
  const hits = evaluateRules(policy, q({ totalCents: 25000 }));
  assert.ok(hits.some((h) => h.rule === "over_ceiling"));
});
check("spend drawdown reduces remaining budget", () => {
  const hits = evaluateRules({ ...policy, spentCents: 15000 }, q({ totalCents: 6000 }));
  assert.ok(hits.some((h) => h.rule === "over_ceiling"));
});
check("above auto-approve threshold -> escalate", () => {
  const hits = evaluateRules({ ...policy, autoApproveUnderCents: 5000 }, q({ totalCents: 17900 }));
  assert.equal(hasEscalate(hits), true);
  assert.equal(hasBlock(hits), false);
});
check("quantity cap counts the product, not the line", () => {
  // Five lines of two satisfy a per-line cap of three but still ship ten units.
  const split = Array.from({ length: 5 }, () => ({
    productId: "hp-1",
    description: "Halcyon ANC Headphones",
    category: "audio",
    unitPriceCents: 1000,
    quantity: 2,
  }));
  const hits = evaluateRules({ ...policy, maxQuantityPerItem: 3 }, q({ lines: split, totalCents: 10000 }));
  assert.equal(hasBlock(hits), true);
  const hit = hits.find((h) => h.rule === "quantity_cap");
  assert.ok(hit, "expected a quantity_cap hit");
  assert.match(hit.detail, /across 5 separate lines/);
});
check("distinct products are not aggregated together", () => {
  const lines = [
    { productId: "hp-1", description: "Halcyon ANC Headphones", category: "audio", unitPriceCents: 1000, quantity: 2 },
    { productId: "hp-2", description: "Halcyon Buds", category: "audio", unitPriceCents: 1000, quantity: 2 },
  ];
  const hits = evaluateRules({ ...policy, maxQuantityPerItem: 3 }, q({ lines, totalCents: 4000 }));
  assert.equal(
    hits.some((h) => h.rule === "quantity_cap"),
    false,
    "two units each of two products must not trip a cap of three",
  );
});

console.log(`\nALL ${passed} CORE CHECKS PASSED`);
