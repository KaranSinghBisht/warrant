import { NextResponse } from "next/server";
import { getQuoteRow } from "@/lib/store/quotes";

/**
 * GET /api/store/[merchant]/quote/[quoteId] — fetched server-to-server by the firewall
 * (see lib/quote/fetch.ts). This is the authoritative quote: never cached, always the
 * merchant's own record, so the firewall judges the real cart, not the agent's account
 * of it.
 */
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ merchant: string; quoteId: string }> },
) {
  const { merchant, quoteId } = await ctx.params;

  const row = await getQuoteRow(quoteId);
  if (!row || row.merchantSlug !== merchant) {
    return NextResponse.json({ error: "quote not found" }, { status: 404 });
  }

  return NextResponse.json(row.quote, {
    headers: { "Cache-Control": "no-store" },
  });
}
