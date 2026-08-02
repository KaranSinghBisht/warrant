import { NextResponse } from "next/server";
import { z } from "zod";
import { issueQuote, UnknownMerchantError, UnknownProductError } from "@/lib/store/quotes";
import { enforceRateLimit } from "@/lib/rate-limit";
import { route } from "@/lib/http";

/**
 * POST /api/store/[merchant]/quote — the endpoint a shopping agent calls to price a
 * cart. Returns only a quote id; the firewall fetches the priced quote itself (see the
 * [quoteId] route) so it never has to trust the agent's description of its own cart.
 */

const quoteRequestSchema = z.object({
  cart: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(1_000),
      }),
    )
    .min(1)
    .max(50),
});

export async function POST(req: Request, ctx: { params: Promise<{ merchant: string }> }) {
  return route(async () => {
    const { merchant } = await ctx.params;
    enforceRateLimit({ key: `quote-create:${merchant}`, limit: 120, windowMs: 60_000 });

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
    }

    const parsed = quoteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalid request body", issues: parsed.error.issues.map((i) => i.message) },
        { status: 400 },
      );
    }

    try {
      const quote = await issueQuote(merchant, parsed.data.cart);
      return NextResponse.json({ quoteId: quote.quoteId }, { status: 201 });
    } catch (err) {
      if (err instanceof UnknownMerchantError) {
        return NextResponse.json({ error: "unknown merchant" }, { status: 404 });
      }
      if (err instanceof UnknownProductError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }
  });
}
