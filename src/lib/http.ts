import { z, ZodError } from "zod";
import { PravaError } from "@/lib/prava/types";

/** Small JSON response helpers so route handlers stay tiny and consistent. */
export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/**
 * Errors we deliberately surface to the caller. Anything not on this list is treated as
 * unexpected and reported generically — an arbitrary exception message can carry table
 * names, connection strings or provider internals, none of which belong in a response.
 */
export class PublicError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "PublicError";
  }
}

export function parseUuid(value: string, label = "id"): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new PublicError(`${label} must be a UUID`, 400);
  return parsed.data;
}

/** Domain errors whose text is safe and useful to the operator/agent. */
const SAFE_MESSAGE = /(not found|not active|already resolved|awaiting approval|no longer within budget|hash mismatch|expired|not awaiting|disappeared|quote )/i;

/** Wrap a route body; map known errors to clean status codes without leaking internals. */
export async function route(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ZodError) {
      return json({ error: "invalid request", issues: err.issues }, 400);
    }
    if (err instanceof PublicError) {
      return json({ error: err.message }, err.status);
    }
    if (err instanceof PravaError) {
      // Provider code/responseId are useful evidence and carry nothing sensitive.
      return json({ error: "payment provider error", code: err.code, responseId: err.responseId }, 502);
    }
    if (err instanceof Error && SAFE_MESSAGE.test(err.message)) {
      return json({ error: err.message }, 409);
    }
    return json({ error: "internal error" }, 500);
  }
}
