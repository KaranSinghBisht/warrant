/**
 * Aurora Market's quote issuance. Quotes are the authoritative economic record the
 * firewall fetches server-to-server (see lib/quote/fetch.ts) — prices always come from
 * the catalog, never from the caller, and every quote is hashed so tampering in transit
 * is detectable (see lib/quote/hash.ts).
 */
import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type { StoredQuote, QuoteLine } from "@/db/schema";
import { hashQuote } from "@/lib/quote/hash";
import { sumCents } from "@/lib/money";
import { AURORA, CURRENCY, getProduct } from "./catalog";

const QUOTE_TTL_MS = 15 * 60 * 1000;

/**
 * How long a reservation stays valid once taken. Bounded independently of the quote's own
 * TTL so a cart reserved a second before expiry cannot be charged an hour later at a price
 * the merchant has since changed.
 */
const RESERVATION_TTL_MS = 5 * 60 * 1000;

export type CartItem = { productId: string; quantity: number };

export class UnknownMerchantError extends Error {
  constructor(slug: string) {
    super(`unknown merchant: ${slug}`);
    this.name = "UnknownMerchantError";
  }
}

export class EmptyCartError extends Error {
  constructor() {
    super("cart must contain at least one item");
    this.name = "EmptyCartError";
  }
}

export class UnknownProductError extends Error {
  constructor(productId: string) {
    super(`unknown product id: ${productId}`);
    this.name = "UnknownProductError";
  }
}

export class InvalidQuantityError extends Error {
  constructor(productId: string, quantity: number) {
    super(`invalid quantity for product ${productId}: ${quantity}`);
    this.name = "InvalidQuantityError";
  }
}

const MAX_CART_LINES = 50;
const MAX_ITEM_QUANTITY = 1_000;

function buildLines(cart: CartItem[]): QuoteLine[] {
  return cart.map((item) => {
    const product = getProduct(item.productId);
    if (!product) throw new UnknownProductError(item.productId);
    if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > MAX_ITEM_QUANTITY) {
      throw new InvalidQuantityError(item.productId, item.quantity);
    }
    return {
      productId: product.id,
      description: product.name,
      category: product.category,
      unitPriceCents: product.priceCents,
      quantity: item.quantity,
    };
  });
}

/** Validates the cart against the catalog, prices it authoritatively, and persists the quote. */
export async function issueQuote(merchantSlug: string, cart: CartItem[]): Promise<StoredQuote> {
  if (merchantSlug !== AURORA.slug) throw new UnknownMerchantError(merchantSlug);
  if (cart.length === 0) throw new EmptyCartError();
  if (cart.length > MAX_CART_LINES) throw new Error(`cart cannot exceed ${MAX_CART_LINES} lines`);

  const lines = buildLines(cart);
  const totalCents = sumCents(lines.map((l) => l.unitPriceCents * l.quantity));
  const quoteId = `q_${randomUUID()}`;
  const expiresAt = new Date(Date.now() + QUOTE_TTL_MS);

  const unhashed = {
    quoteId,
    merchantId: merchantSlug,
    merchantName: AURORA.name,
    merchantDomain: AURORA.domain,
    currency: CURRENCY,
    lines,
    totalCents,
    expiresAt: expiresAt.toISOString(),
  };
  const quote: StoredQuote = { ...unhashed, hash: hashQuote(unhashed) };

  await db.insert(schema.storeQuotes).values({
    quoteId,
    merchantSlug,
    quote,
    amountCents: totalCents,
    currency: CURRENCY,
    expiresAt,
    status: "open",
  });

  return quote;
}

/** The full persisted row, including status — used where checkout needs more than the quote itself. */
export async function getQuoteRow(quoteId: string) {
  const [row] = await db
    .select()
    .from(schema.storeQuotes)
    .where(eq(schema.storeQuotes.quoteId, quoteId))
    .limit(1);
  return row ?? null;
}

export async function getQuote(quoteId: string): Promise<StoredQuote | null> {
  const row = await getQuoteRow(quoteId);
  return row ? row.quote : null;
}

type QuoteUpdater = Pick<typeof db, "update">;

/** Reserve an open, unexpired, hash-matching quote before any credential is requested. */
export async function reserveQuoteForDecision(
  conn: QuoteUpdater,
  args: { quoteId: string; merchantSlug: string; expectedHash: string; decisionId: string },
): Promise<boolean> {
  const claimed = await conn
    .update(schema.storeQuotes)
    .set({ status: "reserved", reservedBy: args.decisionId, reservedAt: new Date() })
    .where(
      and(
        eq(schema.storeQuotes.quoteId, args.quoteId),
        eq(schema.storeQuotes.merchantSlug, args.merchantSlug),
        eq(schema.storeQuotes.status, "open"),
        isNull(schema.storeQuotes.reservedBy),
        gt(schema.storeQuotes.expiresAt, new Date()),
        sql`${schema.storeQuotes.quote}->>'hash' = ${args.expectedHash}`,
      ),
    )
    .returning({ quoteId: schema.storeQuotes.quoteId });
  return claimed.length === 1;
}

/**
 * Atomically claim an open, unexpired quote for checkout.
 *
 * Returns the quote only if THIS caller transitioned it out of "open". Checking the status
 * and then consuming it in a separate statement leaves a window where two concurrent
 * checkouts both see "open" and both authorize the same order.
 */
export async function claimQuoteForCheckout(
  conn: QuoteUpdater,
  args: { quoteId: string; merchantSlug: string; expectedHash: string; decisionId: string },
): Promise<StoredQuote | null> {
  const claimed = await conn
    .update(schema.storeQuotes)
    .set({ status: "consumed" })
    .where(
      and(
        eq(schema.storeQuotes.quoteId, args.quoteId),
        eq(schema.storeQuotes.merchantSlug, args.merchantSlug),
        eq(schema.storeQuotes.status, "reserved"),
        eq(schema.storeQuotes.reservedBy, args.decisionId),
        // Reserving a quote must not freeze its price forever. The quote's own TTL is the
        // wrong clock here — minting a credential legitimately takes time, and a checkout
        // that started before expiry should be allowed to finish — so the reservation
        // carries its own bounded window instead.
        gt(schema.storeQuotes.reservedAt, new Date(Date.now() - RESERVATION_TTL_MS)),
        sql`${schema.storeQuotes.quote}->>'hash' = ${args.expectedHash}`,
      ),
    )
    .returning();
  return claimed.length ? claimed[0].quote : null;
}

/** Is this decision's reservation still inside its window? Checked before spending money. */
export async function isReservationFresh(quoteId: string, decisionId: string): Promise<boolean> {
  const row = await db
    .select({ reservedAt: schema.storeQuotes.reservedAt })
    .from(schema.storeQuotes)
    .where(and(eq(schema.storeQuotes.quoteId, quoteId), eq(schema.storeQuotes.reservedBy, decisionId)))
    .limit(1);
  const reservedAt = row[0]?.reservedAt;
  if (!reservedAt) return false;
  return reservedAt.getTime() > Date.now() - RESERVATION_TTL_MS;
}

/** Put a reserved/claimed quote back after a definitive failure, so the shopper can retry. */
export async function releaseQuoteReservation(conn: QuoteUpdater, quoteId: string, decisionId: string): Promise<void> {
  await conn
    .update(schema.storeQuotes)
    .set({ status: "open", reservedBy: null, reservedAt: null })
    .where(
      and(
        eq(schema.storeQuotes.quoteId, quoteId),
        sql`${schema.storeQuotes.status} in ('reserved', 'consumed')`,
        eq(schema.storeQuotes.reservedBy, decisionId),
      ),
    );
}

export function getStoreOutcomeForDecision(decisionId: string) {
  return db.query.storeOrders.findFirst({
    where: eq(schema.storeOrders.decisionId, decisionId),
  });
}
