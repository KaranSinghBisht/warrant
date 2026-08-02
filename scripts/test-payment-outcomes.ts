/**
 * The distinction this file defends: "the merchant declined" and "we do not know what the
 * merchant did" must never be the same value.
 *
 * Treating an ambiguous answer as a decline releases the budget reservation. If the card
 * was in fact charged, the next cart spends the same money again. Every case below that
 * resolves to `uncertain` is a case where money may have moved without us being told.
 *
 * Run: pnpm tsx scripts/test-payment-outcomes.ts
 */
import assert from "node:assert/strict";
import { classifyCheckout } from "../src/lib/prava/checkout-outcome";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log("checkout outcome classification:");

check("2xx + authorized -> authorized", () => {
  assert.equal(classifyCheckout(200, { status: "authorized" }), "authorized");
  assert.equal(classifyCheckout(201, { status: "authorized", orderId: "o_1" }), "authorized");
});

check("explicit decline -> declined", () => {
  assert.equal(classifyCheckout(200, { status: "declined", reason: "insufficient funds" }), "declined");
  assert.equal(classifyCheckout(402, { status: "declined", reason: "card refused" }), "declined");
});

check("server errors are NOT declines", () => {
  for (const code of [500, 502, 503, 504]) {
    assert.equal(classifyCheckout(code, {}), "uncertain", `http ${code} must be uncertain`);
  }
});

check("rate limiting is not a decline", () => {
  assert.equal(classifyCheckout(429, {}), "uncertain");
  assert.equal(classifyCheckout(429, { status: "declined" }), "uncertain");
});

check("unparseable or empty bodies are uncertain", () => {
  assert.equal(classifyCheckout(200, {}), "uncertain");
  assert.equal(classifyCheckout(200, { status: null }), "uncertain");
  assert.equal(classifyCheckout(200, { status: 42 }), "uncertain");
  assert.equal(classifyCheckout(200, { status: "weird-new-state" }), "uncertain");
});

check("a 4xx without a recognised status is uncertain, not declined", () => {
  // The merchant refused the *request*; that says nothing about the card.
  assert.equal(classifyCheckout(400, {}), "uncertain");
  assert.equal(classifyCheckout(403, { error: "forbidden" }), "uncertain");
});

check("success status on a failed HTTP code does not authorize", () => {
  assert.equal(classifyCheckout(500, { status: "authorized" }), "uncertain");
  assert.equal(classifyCheckout(404, { status: "authorized" }), "uncertain");
});

console.log(`\nALL ${passed} PAYMENT-OUTCOME CHECKS PASSED`);
