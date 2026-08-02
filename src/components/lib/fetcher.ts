/**
 * Small typed fetch helpers for client components. Every Accord API route
 * replies with JSON — errors as `{ error: string, ... }` — so failures throw
 * an `Error` carrying that message rather than a generic "Failed to fetch".
 */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** `{ error: "..." }` from our own `route()` wrapper -> that message; anything else -> null. */
function extractErrorMessage(body: unknown): string | null {
  if (body && typeof body === "object" && "error" in body) {
    const err = (body as { error: unknown }).error;
    if (err !== undefined && err !== null) return String(err);
  }
  return null;
}

async function parseOrThrow<T>(res: Response): Promise<T> {
  const text = await res.text();
  // A route that doesn't exist yet (or a platform-level error) returns an HTML page,
  // not JSON — parse defensively so callers always get an ApiError with a status,
  // never a raw SyntaxError from JSON.parse choking on "<!DOCTYPE ...".
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }
  if (!res.ok) {
    const message = extractErrorMessage(body) || res.statusText || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return body as T;
}

export async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, cache: "no-store" });
  return parseOrThrow<T>(res);
}

export async function postJSON<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  return parseOrThrow<T>(res);
}
