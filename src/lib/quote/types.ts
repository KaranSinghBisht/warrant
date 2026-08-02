import type { QuoteLine } from "@/db/schema";

/**
 * An authoritative quote issued by a merchant. The firewall fetches this directly
 * from the merchant (never trusting the agent's description of it), judges THIS,
 * and binds its hash so the executed order provably equals the judged cart.
 */
export type Quote = {
  quoteId: string;
  merchantId: string;
  merchantName: string;
  merchantDomain: string;
  currency: string;
  lines: QuoteLine[];
  totalCents: number;
  expiresAt: string; // ISO timestamp
  hash: string; // integrity hash of the economic content (see quote/hash.ts)
};

export type { QuoteLine };
