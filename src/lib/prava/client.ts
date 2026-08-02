import { getEnv } from "@/lib/env";
import {
  type CreateSessionBody,
  type CreateSessionResponse,
  type MandateChargeBody,
  type MandateChargeResponse,
  type MandateReportBody,
  type MandateResponse,
  type PaymentResultResponse,
  type ReportStatusBody,
  PravaError,
} from "./types";

/** No Prava call may hang longer than this. Minting is normally a few seconds. */
const PRAVA_TIMEOUT_MS = 20_000;

/**
 * Thin, typed Prava REST client. Holds the secret key (server-only). Every call
 * captures the X-Response-ID for support and surfaces Prava's error envelope.
 */
export class PravaClient {
  private baseUrl: string;
  private secretKey: string;

  constructor(opts?: { baseUrl?: string; secretKey?: string }) {
    const env = getEnv();
    this.baseUrl = (opts?.baseUrl ?? env.PRAVA_BASE_URL).replace(/\/$/, "");
    this.secretKey = opts?.secretKey ?? env.PRAVA_SECRET_KEY;
  }

  private async call<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ data: T; responseId?: string; httpStatus: number }> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.secretKey}` };
    // Only advertise a JSON body when we actually send one — Prava (Fastify) rejects an
    // empty body when Content-Type is application/json (pause/resume take no body).
    if (body !== undefined) headers["Content-Type"] = "application/json";
    // Always bound the call: a provider that hangs must not hold a request (or a caller's
    // reserved budget) open indefinitely.
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(PRAVA_TIMEOUT_MS),
      });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      throw new PravaError(
        timedOut ? `Prava ${method} ${path} timed out after ${PRAVA_TIMEOUT_MS}ms` : `Prava ${method} ${path} failed to connect`,
        504,
      );
    }

    const responseId = res.headers.get("x-response-id") ?? undefined;
    const text = await res.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }
    }

    if (!res.ok) {
      // Prava nests errors as { error: { code, message, details } }; also handle flat shapes.
      const p = (parsed ?? {}) as {
        code?: string;
        message?: string;
        error?: string | { code?: string; message?: string; details?: unknown };
      };
      const nested = p.error && typeof p.error === "object" ? p.error : null;
      const code = nested?.code ?? p.code;
      const message =
        nested?.message ??
        (typeof p.error === "string" ? p.error : undefined) ??
        p.message ??
        `Prava ${method} ${path} failed (${res.status})`;
      throw new PravaError(message, res.status, code, responseId, parsed);
    }

    return { data: parsed as T, responseId, httpStatus: res.status };
  }

  health() {
    return this.call<{ status: string; timestamp: string }>("GET", "/health");
  }

  createSession(body: CreateSessionBody) {
    return this.call<CreateSessionResponse>("POST", "/v1/sessions", body);
  }

  getPaymentResult(sessionId: string) {
    return this.call<PaymentResultResponse>(
      "GET",
      `/v1/sessions/${encodeURIComponent(sessionId)}/payment-result`,
    );
  }

  reportStatus(sessionId: string, body: ReportStatusBody) {
    return this.call<{ status?: string; visa_confirmation?: string }>(
      "POST",
      `/v1/sessions/${encodeURIComponent(sessionId)}/report-status`,
      body,
    );
  }

  chargeMandate(mandateId: string, body: MandateChargeBody) {
    return this.call<MandateChargeResponse>(
      "POST",
      `/v1/mandates/${encodeURIComponent(mandateId)}/charge`,
      body,
    );
  }

  reportMandateCharge(mandateId: string, txnId: string, body: MandateReportBody) {
    // Report returns camelCase: { status, mandateStatus, visaConfirmation }.
    return this.call<{ status?: string; mandateStatus?: string; visaConfirmation?: string; visa_confirmation?: string }>(
      "POST",
      `/v1/mandates/${encodeURIComponent(mandateId)}/charges/${encodeURIComponent(txnId)}/report`,
      { txn_type: "PURCHASE", ...body },
    );
  }

  getMandate(mandateId: string) {
    return this.call<MandateResponse>("GET", `/v1/mandates/${encodeURIComponent(mandateId)}`);
  }

  listMandates() {
    return this.call<{ mandates?: MandateResponse[] }>("GET", "/v1/mandates");
  }

  pauseMandate(mandateId: string) {
    return this.call<MandateResponse>("POST", `/v1/mandates/${encodeURIComponent(mandateId)}/pause`);
  }

  resumeMandate(mandateId: string) {
    return this.call<MandateResponse>("POST", `/v1/mandates/${encodeURIComponent(mandateId)}/resume`);
  }

  cancelMandate(mandateId: string) {
    return this.call<MandateResponse>("POST", `/v1/mandates/${encodeURIComponent(mandateId)}/cancel`);
  }
}

/**
 * Poll payment-result until it reaches a terminal-ish state or times out.
 * Bounded retries with backoff (Prava ships no webhooks).
 */
export async function pollPaymentResult(
  client: PravaClient,
  sessionId: string,
  opts: { until: (r: PaymentResultResponse) => boolean; maxAttempts?: number; intervalMs?: number } = {
    until: (r) => r.status === "awaiting_result" || r.status === "completed" || r.status === "failed",
  },
): Promise<PaymentResultResponse> {
  const maxAttempts = opts.maxAttempts ?? 20;
  const intervalMs = opts.intervalMs ?? 1500;
  let last: PaymentResultResponse | undefined;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { data } = await client.getPaymentResult(sessionId);
    last = data;
    if (opts.until(data)) return data;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  if (last) return last;
  throw new PravaError("payment-result polling exhausted with no response", 0);
}
