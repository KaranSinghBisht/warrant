/**
 * Mock card acquirer for Aurora Market checkout. Stands in for a real payment processor:
 * validates the card and amount, and returns an authorization decision. Full PAN/CVV are
 * used only in-memory here to compute Luhn validity and the auth code — never logged or
 * persisted. Only `last4` ever leaves this module.
 */
import { createHash } from "node:crypto";

export type AuthorizeInput = {
  pan: string;
  cvv: string;
  expMonth: number;
  expYear: number;
  amountCents: number;
  quoteTotalCents: number;
};

export type AuthorizeResult = {
  approved: boolean;
  authCode?: string;
  declineReason?: string;
  last4: string;
};

/** Standard Luhn checksum over the card number's digits. */
function luhnValid(pan: string): boolean {
  const digits = pan.replace(/\D/g, "");
  if (digits.length < 12 || digits.length > 19) return false;

  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Normalizes a 2-digit or 4-digit expiry year to a full 4-digit year. */
function normalizeYear(expYear: number): number {
  return expYear < 100 ? 2000 + expYear : expYear;
}

function isExpired(expMonth: number, expYear: number): boolean {
  const year = normalizeYear(expYear);
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  if (year < currentYear) return true;
  return year === currentYear && expMonth < currentMonth;
}

/** Deterministic, PAN/CVV-free auth code — safe to log or persist. */
function deriveAuthCode(last4: string, input: AuthorizeInput): string {
  const material = `${last4}:${input.expMonth}:${normalizeYear(input.expYear)}:${input.amountCents}`;
  const digest = createHash("sha256").update(material).digest("hex").toUpperCase();
  return `AUTH-${digest.slice(0, 6)}`;
}

export function authorize(input: AuthorizeInput): AuthorizeResult {
  const digits = input.pan.replace(/\D/g, "");
  const last4 = digits.slice(-4);

  if (!luhnValid(input.pan)) {
    return { approved: false, declineReason: "invalid_card_number", last4 };
  }
  if (!/^\d{3,4}$/.test(input.cvv)) {
    return { approved: false, declineReason: "invalid_cvv", last4 };
  }
  if (isExpired(input.expMonth, input.expYear)) {
    return { approved: false, declineReason: "card_expired", last4 };
  }
  if (input.amountCents <= 0) {
    return { approved: false, declineReason: "invalid_amount", last4 };
  }
  if (input.amountCents > input.quoteTotalCents) {
    return { approved: false, declineReason: "amount_exceeds_quote", last4 };
  }

  return { approved: true, authCode: deriveAuthCode(last4, input), last4 };
}
