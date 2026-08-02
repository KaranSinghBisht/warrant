import { db, schema } from "@/db/client";

type Inserter = Pick<typeof db, "insert">;

export type EventInput = {
  runId?: string;
  intentId?: string;
  kind: "agent_step" | "firewall_verdict" | "prava_charge" | "report" | "error" | "arm" | "control";
  message: string;
  data?: Record<string, unknown>;
};

/**
 * Append an event to the live activity feed. Pass a transaction handle when inside one,
 * otherwise it uses the default db connection.
 */
export async function logEvent(conn: Inserter, input: EventInput): Promise<void> {
  await conn.insert(schema.events).values({
    runId: input.runId ?? null,
    intentId: input.intentId ?? null,
    kind: input.kind,
    message: input.message,
    data: input.data ?? null,
  });
}

export function logEventDefault(input: EventInput): Promise<void> {
  return logEvent(db, input);
}
