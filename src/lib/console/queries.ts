import { db, schema } from "@/db/client";
import { desc, eq } from "drizzle-orm";

/** Ledger: every purchase attempt with its Prava confirmation + redacted evidence,
 *  augmented with the merchant name from the linked decision. */
export async function getLedger() {
  const rows = await db
    .select({ purchase: schema.purchases, merchantName: schema.decisionRequests.merchantName })
    .from(schema.purchases)
    .leftJoin(schema.decisionRequests, eq(schema.purchases.decisionId, schema.decisionRequests.id))
    .orderBy(desc(schema.purchases.createdAt))
    .limit(100);
  return rows.map((r) => ({ ...r.purchase, merchantName: r.merchantName ?? "Aurora Market" }));
}

/** All firewall decisions (for the activity + audit views). */
export function getDecisions() {
  return db.query.decisionRequests.findMany({
    orderBy: [desc(schema.decisionRequests.createdAt)],
    limit: 100,
  });
}

export function getIncidents() {
  return db.query.incidents.findMany({ orderBy: [desc(schema.incidents.createdAt)], limit: 50 });
}

export async function getIncident(id: string) {
  const incident = await db.query.incidents.findFirst({ where: eq(schema.incidents.id, id) });
  if (!incident) return null;
  const decision = await db.query.decisionRequests.findFirst({
    where: eq(schema.decisionRequests.id, incident.decisionId),
  });
  const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, incident.intentId) });
  return { incident, decision, intent };
}

/** Live activity feed. */
export function getFeed(limit = 50) {
  return db.query.events.findMany({ orderBy: [desc(schema.events.createdAt)], limit });
}

export async function getRun(runId: string) {
  const run = await db.query.agentRuns.findFirst({ where: eq(schema.agentRuns.id, runId) });
  const runEvents = await db.query.events.findMany({
    where: eq(schema.events.runId, runId),
    orderBy: [desc(schema.events.createdAt)],
  });
  return { run, events: runEvents };
}
