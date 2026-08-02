import { getIncidents } from "@/lib/console/queries";
import { json, route } from "@/lib/http";

export async function GET() {
  return route(async () => json(await getIncidents()));
}
