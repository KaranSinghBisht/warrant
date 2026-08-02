import { listPending } from "@/lib/inbox/service";
import { json, route } from "@/lib/http";

export async function GET() {
  return route(async () => json(await listPending()));
}
