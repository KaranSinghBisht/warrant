import { getIncident } from "@/lib/console/queries";
import { json, parseUuid, route } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const { id: rawId } = await ctx.params;
    const id = parseUuid(rawId, "incident id");
    const data = await getIncident(id);
    if (!data) return json({ error: "not found" }, 404);
    return json(data);
  });
}
