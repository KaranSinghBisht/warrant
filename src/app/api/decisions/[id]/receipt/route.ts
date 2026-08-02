import { buildReceipt } from "@/lib/console/receipt";
import { json, parseUuid, route } from "@/lib/http";

/**
 * GET /api/decisions/[id]/receipt — the inspectable evidence record for one decision.
 * `?download=1` returns it as a file attachment.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const { id: rawId } = await ctx.params;
    const id = parseUuid(rawId, "decision id");
    const receipt = await buildReceipt(id);
    if (!receipt) return json({ error: "decision not found" }, 404);

    const wantsDownload = new URL(req.url).searchParams.get("download") === "1";
    if (!wantsDownload) return json(receipt);

    return new Response(JSON.stringify(receipt, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="warrant-receipt-${id}.json"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
