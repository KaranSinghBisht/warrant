import { db, schema } from "@/db/client";
import { eq } from "drizzle-orm";
import { PravaClient } from "@/lib/prava/client";
import { logEventDefault } from "@/lib/events";

/**
 * Kill switch. Pauses the Prava mandate (blocks FUTURE credential issuance) and marks
 * the intent paused. NOTE: pause is not proven to revoke already-minted single-use
 * credentials — we describe it precisely as blocking new charges.
 */
export async function pauseIntent(intentId: string): Promise<{ status: string }> {
  const intent = await requireIntent(intentId);
  if (intent.pravaMandateId) {
    const client = new PravaClient();
    await client.pauseMandate(intent.pravaMandateId);
  }
  await db.update(schema.intents).set({ status: "paused" }).where(eq(schema.intents.id, intentId));
  await logEventDefault({
    intentId,
    kind: "control",
    message: "Kill switch engaged — mandate paused. No new credentials can be minted.",
  });
  return { status: "paused" };
}

export async function resumeIntent(intentId: string): Promise<{ status: string }> {
  const intent = await requireIntent(intentId);
  if (intent.pravaMandateId) {
    const client = new PravaClient();
    await client.resumeMandate(intent.pravaMandateId);
  }
  await db.update(schema.intents).set({ status: "active" }).where(eq(schema.intents.id, intentId));
  await logEventDefault({ intentId, kind: "control", message: "Mandate resumed — purchases re-enabled." });
  return { status: "active" };
}

async function requireIntent(intentId: string) {
  const intent = await db.query.intents.findFirst({ where: eq(schema.intents.id, intentId) });
  if (!intent) throw new Error(`intent ${intentId} not found`);
  return intent;
}
