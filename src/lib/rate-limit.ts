import { PublicError } from "@/lib/http";

/**
 * Minimal in-process rate limiter for the endpoints that cost real money or provider quota
 * (each agent run is two model calls plus a Prava charge; arming creates a payment session).
 *
 * Deliberately simple: a fixed window in memory. That's adequate for a single-instance demo
 * and stops a loop — accidental or hostile — from burning the mandate's daily transaction
 * budget. A multi-instance deployment needs a shared store (Redis) instead.
 */
type Window = { count: number; resetAt: number };
const windows = new Map<string, Window>();

export type LimitConfig = { key: string; limit: number; windowMs: number };

export function enforceRateLimit({ key, limit, windowMs }: LimitConfig): void {
  const now = Date.now();
  const existing = windows.get(key);

  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    sweep(now);
    return;
  }
  if (existing.count >= limit) {
    const retryIn = Math.ceil((existing.resetAt - now) / 1000);
    throw new PublicError(`rate limit reached for ${key} — retry in ${retryIn}s`, 429);
  }
  existing.count += 1;
}

/** Drop expired windows so the map can't grow without bound. */
function sweep(now: number): void {
  if (windows.size < 64) return;
  for (const [k, w] of windows) {
    if (w.resetAt <= now) windows.delete(k);
  }
}
