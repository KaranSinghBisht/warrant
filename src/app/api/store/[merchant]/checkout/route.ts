import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { claimQuoteForCheckout } from "@/lib/store/quotes";
import { authorize } from "@/lib/store/acquirer";
import { route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

/**
 * POST /api/store/[merchant]/checkout — charges the card against a previously issued,
 * still-open quote. Re-validates the quote server-side (status + expiry) rather than
 * trusting anything the caller says about it, and never echoes PAN/CVV back.
 */

const checkoutRequestSchema = z.object({
  quoteId: z.string().min(1),
  quoteHash: z.string().regex(/^[a-f0-9]{64}$/),
  decisionId: z.uuid(),
  card: z.object({
    number: z.string().min(12).max(19),
    cvv: z.string().min(3).max(4),
    expMonth: z.number().int().min(1).max(12),
    expYear: z.number().int().min(0),
  }),
});

export async function POST(req: Request, ctx: { params: Promise<{ merchant: string }> }) {
  return route(async () => {
    const { merchant } = await ctx.params;
    enforceRateLimit({ key: `store-checkout:${merchant}`, limit: 60, windowMs: 60_000 });

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
    }

    const parsed = checkoutRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalid request body", issues: parsed.error.issues.map((i) => i.message) },
        { status: 400 },
      );
    }

    const { quoteId, quoteHash, decisionId, card } = parsed.data;
    const outcome = await db.transaction(async (tx) => {
    const quote = await claimQuoteForCheckout(tx, {
      quoteId,
      merchantSlug: merchant,
      expectedHash: quoteHash,
      decisionId,
    });
    if (!quote) return { kind: "unavailable" } as const;

    const result = authorize({
      pan: card.number,
      cvv: card.cvv,
      expMonth: card.expMonth,
      expYear: card.expYear,
      amountCents: quote.totalCents,
      quoteTotalCents: quote.totalCents,
    });
    if (!result.approved) {
      const [order] = await tx
        .insert(schema.storeOrders)
        .values({
          decisionId,
          quoteId,
          amountCents: quote.totalCents,
          currency: quote.currency,
          cardLast4: result.last4,
          authCode: null,
          status: "declined",
          declineReason: result.declineReason ?? "merchant declined",
        })
        .returning();
      return { kind: "declined", result, order } as const;
    }

    const [order] = await tx
      .insert(schema.storeOrders)
      .values({
        decisionId,
        quoteId,
        amountCents: quote.totalCents,
        currency: quote.currency,
        cardLast4: result.last4,
        authCode: result.authCode as string,
        status: "authorized",
        declineReason: null,
      })
      .returning();
    return { kind: "authorized", result, order } as const;
    });

    if (outcome.kind === "unavailable") {
      return NextResponse.json({ error: "quote is not reserved for this decision" }, { status: 409 });
    }
    if (outcome.kind === "declined") {
      return NextResponse.json(
        { orderId: outcome.order.id, status: "declined", reason: outcome.result.declineReason },
        { status: 402 },
      );
    }

    return NextResponse.json({
      orderId: outcome.order.id,
      authCode: outcome.result.authCode,
      status: "authorized",
      last4: outcome.result.last4,
    });
  });
}
