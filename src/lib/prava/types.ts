/**
 * Prava API types — modeled from the docs crawl + live sandbox. Response shapes are
 * kept intentionally permissive where sandbox behavior is unverified; the validation
 * script (scripts/validate-prava.ts) pins down the real shapes at runtime.
 */

export type MerchantDetails = {
  name: string; // DESTINATION merchant (forwarded to Visa), not our app
  url: string; // must be https
  country_code_iso2: string;
};

export type ProductDetail = {
  description: string;
  unit_price: string; // decimal string
  quantity?: number;
  product_id?: string;
};

export type PurchaseContext = {
  merchant_details: MerchantDetails;
  product_details: ProductDetail[];
  effective_until_minutes?: number;
};

export type MandateSetup = {
  // Mode enum (NOT free text). Defaults to "mandate_setup" when the block is present.
  intent?: "checkout" | "mandate_setup";
  recurring_frequency: "one_time" | "weekly" | "monthly" | "yearly";
  merchant_scope: "listed" | "any";
  valid_until?: string;
  max_charges?: number;
};

export type CreateSessionBody = {
  user_id: string;
  user_email: string;
  total_amount: string; // decimal string
  currency: string;
  purchase_context: [PurchaseContext]; // exactly one
  integration_type?: "full_checkout" | "embedding";
  callback_url?: string;
  external_order_ref?: string;
  description?: string;
  mandate_setup?: MandateSetup;
};

export type CreateSessionResponse = {
  session_id: string;
  session_token: string;
  iframe_url: string; // use VERBATIM
  order_id?: string;
  expires_at: string;
  authorizeOnly?: boolean; // true for mandate_setup sessions
  [k: string]: unknown;
};

export type PaymentLineItem = {
  txn_ref_id: string;
  token?: string; // PAN — sensitive
  dynamic_cvv?: string; // sensitive
  expiry_month?: string;
  expiry_year?: string;
  [k: string]: unknown;
};

export type PaymentResultResponse = {
  status: "pending" | "processing" | "awaiting_result" | "completed" | "failed";
  visa_confirmation?: string;
  transactions?: Array<{
    line_items?: PaymentLineItem[];
    [k: string]: unknown;
  }>;
  [k: string]: unknown;
};

/** Session path report (POST /v1/sessions/{id}/report-status): txn_ref_id required. */
export type ReportStatusBody = {
  txn_ref_id: string;
  txn_status: "APPROVED" | "DECLINED";
  txn_type?: string;
  authorization_code?: string;
  response_code?: string;
  amount_paid?: string;
};

/** Mandate charge report (POST /v1/mandates/{id}/charges/{txnId}/report): txn identified
 *  by the URL, so no txn_ref_id; txn_type is required. */
export type MandateReportBody = {
  txn_status: "APPROVED" | "DECLINED";
  txn_type?: "PURCHASE";
  authorization_code?: string;
  response_code?: string;
  amount_paid?: string;
};

export type MandateChargeBody = {
  amount: string; // decimal string
  reference?: string; // idempotency key
  purchase_context?: PurchaseContext[];
};

export type MandateCredentials = {
  token: string; // PAN — sensitive
  dynamicCvv: string; // sensitive
  expiryMonth: string;
  expiryYear: string;
};

export type MandateChargeResponse = {
  mandateId?: string;
  instructionId?: string;
  transactionId?: string;
  orderId?: string;
  status?: "awaiting_result" | "failed";
  fetchStatus?: "SUCCESS" | "FAILURE";
  credentials?: MandateCredentials;
  encrypted_payload?: string;
  errorCode?: string;
  errorMessage?: string;
  deduplicated?: boolean;
  [k: string]: unknown;
};

/** One charge as Prava reports it on the mandate record. Amounts are decimal strings. */
export type MandateCharge = {
  transactionId: string;
  amount: string;
  currency: string;
  status: "completed" | "failed" | "declined" | "pending" | string;
  reference: string | null;
  createdAt: string;
};

export type MandateResponse = {
  id: string;
  status: "pending" | "active" | "paused" | "consumed" | "cancelled" | "expired";
  state?: string;
  merchantName?: string;
  merchantScope?: string;
  approvedAmount?: string;
  spent?: string;
  remaining?: string;
  currency?: string;
  validUntil?: string;
  chargeCount?: number;
  charges?: MandateCharge[];
  [k: string]: unknown;
};

export class PravaError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public responseId?: string,
    public raw?: unknown,
  ) {
    super(message);
    this.name = "PravaError";
  }
}
