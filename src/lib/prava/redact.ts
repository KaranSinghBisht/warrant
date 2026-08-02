/**
 * PAN/CVV must never reach the DB, logs, analytics, or the browser. This strips the
 * known sensitive fields from any Prava payload before it is persisted as "evidence".
 */
const SENSITIVE_KEYS = new Set([
  "token",
  "dynamic_cvv",
  "dynamicCvv",
  "cvv",
  "pan",
  "encrypted_payload",
  "session_token",
]);

export function last4(pan: string | undefined): string | undefined {
  if (!pan) return undefined;
  const digits = pan.replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : undefined;
}

/** Deep-clone a value with all sensitive fields replaced by "[redacted]". */
export function redact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => redact(v)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k)) {
        out[k] = typeof v === "string" && /^\d{6,}$/.test(v) ? `[redacted ****${v.slice(-4)}]` : "[redacted]";
      } else {
        out[k] = redact(v);
      }
    }
    return out as T;
  }
  return value;
}
