import { ACCESS_HEADER, configuredInternalToken } from "@/lib/access";

/**
 * Authenticate Accord's server-to-server requests to its protected merchant adapter.
 *
 * Uses the `internal` token, never the operator's: a leaked adapter credential should not
 * also be able to approve escalations.
 */
export function internalAuthHeaders(extra?: HeadersInit): Headers {
  const token = configuredInternalToken();
  if (!token) {
    throw new Error("WARRANT_INTERNAL_TOKEN must be configured with at least 32 characters");
  }
  const headers = new Headers(extra);
  headers.set(ACCESS_HEADER, token);
  return headers;
}
