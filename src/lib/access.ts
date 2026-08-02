/** Shared access-gate primitives. Kept Web/Edge-runtime compatible for `proxy.ts`. */

export const ACCESS_COOKIE = "warrant_access";
export const ACCESS_HEADER = "x-warrant-token";
export const MIN_ACCESS_TOKEN_LENGTH = 32;

/**
 * Accord has three principals, not one. The whole product claim is that a compromised
 * purchasing agent can only *ask* — so the agent's credential must not also be able to
 * approve the escalation it triggered, resume a mandate the human paused, or read the
 * inbox. One shared token would make "the agent can only ask" a comment rather than a
 * control.
 *
 * - `agent`    — the untrusted shopper. Requests decisions. Nothing else.
 * - `operator` — the human reviewer. Console, inbox, approvals, mandate lifecycle.
 * - `internal` — Accord's own server calling its merchant adapter (quote, checkout).
 */
export type Scope = "agent" | "operator" | "internal";

/** Placeholder values that ship in `.env.example`; long enough to pass a length check,
 *  useless as a secret. Rejected explicitly so a copied template cannot become the gate. */
const SAMPLE_TOKENS = [
  "replace-with-at-least-32-random-characters",
  "replace-with-at-least-32-random-chars-agent",
  "replace-with-at-least-32-random-chars-internal",
  "changeme",
];

function readToken(name: string): string | null {
  const value = process.env[name]?.trim();
  if (!value || value.length < MIN_ACCESS_TOKEN_LENGTH) return null;
  if (SAMPLE_TOKENS.includes(value)) return null;
  return value;
}

/** The human operator's token. Also the browser login credential. */
export function configuredOperatorToken(): string | null {
  return readToken("WARRANT_ACCESS_TOKEN");
}

/** The untrusted agent's token. Must differ from the operator token to mean anything. */
export function configuredAgentToken(): string | null {
  return readToken("WARRANT_AGENT_TOKEN");
}

/** Accord server → merchant adapter. Never leaves the deployment. */
export function configuredInternalToken(): string | null {
  return readToken("WARRANT_INTERNAL_TOKEN");
}

/**
 * Route → scopes permitted to reach it. Anything unlisted is operator-only, so a newly
 * added route fails closed into the most restrictive bucket instead of silently
 * inheriting the agent's reach.
 */
const SCOPE_RULES: { pattern: RegExp; allow: readonly Scope[] }[] = [
  // The agent's entire vocabulary is this one route: ask for a decision.
  { pattern: /^\/api\/agent\/run$/, allow: ["agent", "operator"] },
  // Accord's own server fetching an authoritative quote / completing checkout.
  { pattern: /^\/api\/store(\/|$)/, allow: ["internal", "operator"] },
];

export function allowedScopes(pathname: string): readonly Scope[] {
  return SCOPE_RULES.find((rule) => rule.pattern.test(pathname))?.allow ?? ["operator"];
}

/** Constant-work comparison for bearer tokens without Node-only crypto APIs. */
export function tokensEqual(supplied: string | undefined, expected: string): boolean {
  const candidate = supplied ?? "";
  const length = Math.max(candidate.length, expected.length);
  let mismatch = candidate.length ^ expected.length;
  for (let i = 0; i < length; i++) {
    mismatch |= (candidate.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  }
  return mismatch === 0;
}

function matches(supplied: string | undefined, expected: string | null): boolean {
  if (!expected) return false;
  return tokensEqual(supplied, expected);
}

/**
 * Every scope a presented token carries. Compared against all three configured tokens
 * on every call so the work done does not depend on which one matched.
 */
export function scopesForToken(supplied: string | undefined): Scope[] {
  const operator = matches(supplied, configuredOperatorToken());
  const agent = matches(supplied, configuredAgentToken());
  const internal = matches(supplied, configuredInternalToken());
  const scopes: Scope[] = [];
  if (operator) scopes.push("operator");
  if (agent) scopes.push("agent");
  if (internal) scopes.push("internal");
  return scopes;
}

export function isUnsafeMethod(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export function isSameOrigin(origin: string | null, requestUrl: URL): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === requestUrl.protocol && parsed.host === requestUrl.host;
  } catch {
    return false;
  }
}
