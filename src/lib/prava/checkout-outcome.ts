/**
 * How an HTTP answer from the merchant becomes a payment fact.
 *
 * Three outcomes, not two. "The merchant told us it declined" and "we never learned what
 * the merchant did" are different facts with different consequences: the first means no
 * money moved and the reservation can be released, the second means money may well have
 * moved and releasing the reservation would let the next cart spend it a second time.
 * Collapsing the latter into the former is how double-spends get built.
 *
 * Kept dependency-free so it can be tested without a database or environment.
 */
export type CheckoutVerdict = "authorized" | "declined" | "uncertain";

/**
 * Codes that mean "we did not process this request", whatever the body claims. A 429 or a
 * 408 is the merchant asking us to come back later; treating one as a decline would throw
 * away a charge that may still be in flight.
 */
const NOT_PROCESSED = new Set([408, 425, 429]);

/** Only a well-formed, explicitly negative merchant answer counts as a real decline. */
export function classifyCheckout(httpStatus: number, body: Record<string, unknown>): CheckoutVerdict {
  const status = typeof body.status === "string" ? body.status : null;
  if (NOT_PROCESSED.has(httpStatus)) return "uncertain";
  if (httpStatus >= 200 && httpStatus < 300 && status === "authorized") return "authorized";
  // A 4xx is the merchant refusing a request it understood. A 5xx, a timeout or a body we
  // cannot parse tells us nothing about whether the card was charged.
  if (httpStatus >= 400 && httpStatus < 500 && status === "declined") return "declined";
  if (httpStatus >= 200 && httpStatus < 300 && status === "declined") return "declined";
  return "uncertain";
}

export function verdictFromOrder(status: string | null | undefined): CheckoutVerdict {
  if (status === "authorized") return "authorized";
  if (status === "declined") return "declined";
  return "uncertain";
}
