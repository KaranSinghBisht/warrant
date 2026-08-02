import { resumeIntent } from "@/lib/intents/controls";
import { json, parseUuid, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const { id: rawId } = await ctx.params;
    const id = parseUuid(rawId, "intent id");
    enforceRateLimit({ key: `intent-resume:${id}`, limit: 10, windowMs: 60_000 });
    return json(await resumeIntent(id));
  });
}
