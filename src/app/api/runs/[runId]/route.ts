import { getRun } from "@/lib/console/queries";
import { json, parseUuid, route } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
  return route(async () => {
    const { runId: rawRunId } = await ctx.params;
    const runId = parseUuid(rawRunId, "run id");
    return json(await getRun(runId));
  });
}
