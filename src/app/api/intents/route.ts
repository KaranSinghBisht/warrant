import { createIntent, createIntentSchema, listIntents } from "@/lib/intents/service";
import { json, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET() {
  return route(async () => json(await listIntents()));
}

export async function POST(req: Request) {
  return route(async () => {
    enforceRateLimit({ key: "intent-create", limit: 20, windowMs: 60_000 });
    const input = createIntentSchema.parse(await req.json());
    const intent = await createIntent(input);
    return json(intent, 201);
  });
}
