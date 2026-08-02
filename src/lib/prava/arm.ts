import { db, schema } from "@/db/client";
import { eq } from "drizzle-orm";
import { centsToDecimalString } from "@/lib/money";
import { getEnv } from "@/lib/env";
import { PravaClient } from "./client";
import type { MandateResponse } from "./types";

/**
 * Arming = creating the Prava mandate that will back an intent. This is the ONE place
 * a human passkey ceremony happens; afterwards the firewall can mint credentials headlessly.
 *
 * NOTE: exact response field names for mandate discovery are confirmed by the T+0-2h
 * validation gate (scripts/validate-prava.ts). Discovery here is defensive.
 */
const MERCHANT_URL = "https://aurora-market.example.com"; // merchant-of-record label (https required)

/**
 * The cardholder address Prava enrols. Configured, not hardcoded — this demo has no user
 * model, so a real deployment would take it from the authenticated user instead.
 * Plus-addressing keeps each arm attempt distinct (Visa device-binding 409s on duplicates)
 * while still delivering to one inbox.
 */
function cardholderEmail(intentId: string): string {
  const base = getEnv().WARRANT_CARDHOLDER_EMAIL;
  const [local, domain] = base.split("@");
  if (!domain) return base;
  return `${local}+w${intentId.slice(0, 8)}${Date.now().toString(36)}@${domain}`;
}

export async function armIntent(intentId: string): Promise<{ iframeUrl: string; sessionId: string }> {
  const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, intentId) });
  if (!intent) throw new Error(`intent ${intentId} not found`);

  const client = new PravaClient();
  const { data } = await client.createSession({
    user_id: externalUserId(intentId),
    // Unique per ARM attempt (plus-addressing) so Visa device-binding never 409s on a dup —
    // the mandate is still linked back via the stable user_id (externalUserId). There is no
    // user model in this demo build, so the cardholder address comes from config.
    user_email: cardholderEmail(intentId),
    total_amount: centsToDecimalString(intent.ceilingCents),
    currency: intent.currency,
    description: intent.intentText.slice(0, 200),
    purchase_context: [
      {
        merchant_details: {
          name: intent.merchantName ?? "Aurora Market",
          url: MERCHANT_URL,
          country_code_iso2: "US",
        },
        product_details: [
          {
            description: intent.intentText.slice(0, 120),
            unit_price: centsToDecimalString(intent.ceilingCents),
            quantity: 1,
          },
        ],
      },
    ],
    mandate_setup: {
      intent: "mandate_setup",
      recurring_frequency: "one_time",
      merchant_scope: intent.merchantScope,
      max_charges: 20,
    },
  });

  await db
    .update(schema.intents)
    .set({ pravaSessionId: data.session_id, status: "arming" })
    .where(eq(schema.intents.id, intentId));

  return { iframeUrl: data.iframe_url, sessionId: data.session_id };
}

/**
 * After the passkey ceremony, confirm the mandate is active and capture its id.
 * The mandate is linked to our session via externalUserId. Returns the mandate id
 * when active, else null (caller keeps polling).
 */
export async function confirmMandate(intentId: string): Promise<string | null> {
  const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, intentId) });
  if (!intent) throw new Error(`intent ${intentId} not found`);

  const client = new PravaClient();
  const mandateId = await discoverActiveMandate(client, externalUserId(intentId));
  if (!mandateId) return null;

  await db
    .update(schema.intents)
    .set({ pravaMandateId: mandateId, status: "active" })
    .where(eq(schema.intents.id, intentId));
  return mandateId;
}

/** Stable link between our intent and the Prava mandate (used as session user_id). */
export function externalUserId(intentId: string): string {
  return `warrant-intent-${intentId}`;
}

type MandateListItem = MandateResponse & { externalUserId?: string; createdAt?: string };

async function discoverActiveMandate(client: PravaClient, extUserId: string): Promise<string | null> {
  try {
    const { data } = await client.listMandates();
    const mandates = (data.mandates ?? []) as MandateListItem[];
    // Newest active mandate for this intent (guards against a lingering older mandate).
    const mine = mandates
      .filter((m) => m.externalUserId === extUserId && m.status === "active")
      .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
    return mine[0]?.id ?? null;
  } catch {
    return null;
  }
}
