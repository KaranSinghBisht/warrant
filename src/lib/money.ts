/**
 * Money is represented internally as an integer number of minor units (cents).
 * Prava's API requires decimal STRINGS (e.g. "49.99") — sending a JS number fails
 * validation (VAL_2001), and float arithmetic on money is never allowed here.
 */

export type Cents = number;

function assertInteger(cents: Cents): void {
  if (!Number.isInteger(cents)) {
    throw new Error(`money: expected integer cents, got ${cents}`);
  }
}

/** 4999 -> "49.99". Two-decimal, matching Prava's expected format. */
export function centsToDecimalString(cents: Cents): string {
  assertInteger(cents);
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  return `${negative ? "-" : ""}${major}.${minor.toString().padStart(2, "0")}`;
}

/** "49.99" | "49.9" | "49" -> 4999. Rejects malformed input rather than guessing. */
export function decimalStringToCents(value: string): Cents {
  const trimmed = value.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error(`money: cannot parse "${value}" as a 2-decimal amount`);
  }
  const negative = trimmed.startsWith("-");
  const [major, minor = ""] = trimmed.replace(/^-/, "").split(".");
  const cents = Number(major) * 100 + Number(minor.padEnd(2, "0"));
  return negative ? -cents : cents;
}

/** Sum a list of cents safely (all integers). */
export function sumCents(values: Cents[]): Cents {
  return values.reduce((acc, v) => {
    assertInteger(v);
    return acc + v;
  }, 0);
}

/** Display helper: 4999, "USD" -> "$49.99" (USD) or "49.99 EUR". */
export function formatMoney(cents: Cents, currency: string): string {
  const decimal = centsToDecimalString(cents);
  if (currency === "USD") return `$${decimal}`;
  return `${decimal} ${currency}`;
}
