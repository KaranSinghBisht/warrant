import { getEnv } from "@/lib/env";
import type { Quote } from "./types";
import { verifyQuoteIntegrity } from "./hash";
import { internalAuthHeaders } from "@/lib/internal-http";

/**
 * The firewall fetches the authoritative quote directly from the merchant, server-to-
 * server, by quote id. The agent never supplies cart contents — it only names a quote.
 * This closes the "agent describes its own cart" hole.
 *
 * Because the fetch target is derived from data that ultimately traces to agent input,
 * every URL is checked against an allowlist and private address ranges are blocked (SSRF).
 */
export class SsrfBlockedError extends Error {}
export class QuoteIntegrityError extends Error {}

function isPrivateHost(hostname: string): boolean {
  if (hostname === "localhost") return false; // explicitly allowed for local dev
  // Block obvious private / link-local / loopback IP literals.
  const v4 = hostname.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || (a === 169 && b === 254)) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (hostname === "0.0.0.0" || hostname.startsWith("[")) return true; // IPv6 literal
  return false;
}

export function assertAllowedUrl(rawUrl: string, allowlist: string[]): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError(`invalid quote URL: ${rawUrl}`);
  }
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
    throw new SsrfBlockedError(`quote URL must be https: ${rawUrl}`);
  }
  if (isPrivateHost(url.hostname)) {
    throw new SsrfBlockedError(`quote URL resolves to a blocked host: ${url.hostname}`);
  }
  const allowed = allowlist.some((host) => url.hostname === host);
  if (!allowed) {
    throw new SsrfBlockedError(`quote host not in allowlist: ${url.hostname}`);
  }
  return url;
}

/** Build the allowlist for a purchase: our app host is always trusted (it hosts the store). */
export function quoteAllowlist(): string[] {
  const appHost = new URL(getEnv().APP_BASE_URL).hostname;
  return [appHost];
}

export async function fetchQuote(merchantSlug: string, quoteId: string): Promise<Quote> {
  const base = getEnv().APP_BASE_URL.replace(/\/$/, "");
  const target = `${base}/api/store/${encodeURIComponent(merchantSlug)}/quote/${encodeURIComponent(quoteId)}`;
  assertAllowedUrl(target, quoteAllowlist());

  let res: Response;
  try {
    res = await fetch(target, {
      cache: "no-store",
      headers: internalAuthHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new QuoteIntegrityError(`quote fetch timed out or failed for ${quoteId}`);
  }
  if (!res.ok) {
    throw new QuoteIntegrityError(`quote fetch failed (${res.status}) for ${quoteId}`);
  }
  const quote = (await res.json()) as Quote;
  if (!verifyQuoteIntegrity(quote)) {
    throw new QuoteIntegrityError(`quote ${quoteId} failed integrity check (tampered in transit)`);
  }
  return quote;
}
