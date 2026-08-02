/**
 * Full-flow LIVE smoke test / demo driver. Runs all demo beats through the real HTTP
 * APIs (real OpenAI agent + judge, real Prava sandbox). Requires:
 *   - real PRAVA_SECRET_KEY + OPENAI_API_KEY in .env.local
 *   - the dev server running (pnpm dev)
 *   - an ACTIVE (already-armed, passkey done) demo mandate — run `pnpm db:seed` then arm
 *     it in the console, or pass --intentId=<id>.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/smoke-live.ts [--intentId=<uuid>]
 *
 * This is a driver, not a strict pass/fail test: live LLM behavior varies, so it logs
 * each beat's verdict and flags anything off-script rather than aborting.
 */
import { db, schema } from "../src/db/client";
import { eq } from "drizzle-orm";
import { getEnv } from "../src/lib/env";

const BASE = getEnv().APP_BASE_URL.replace(/\/$/, "");

async function post(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function get(path: string) {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

function beat(n: string, msg: string) {
  console.log(`\n\n########## ${n} — ${msg} ##########`);
}

async function runAgent(intentId: string, productId: string, goal?: string) {
  const { status, body } = await post("/api/agent/run", { intentId, productId, goal });
  console.log(`  run(${productId}) -> http ${status}, verdict=${body.verdict ?? body.error}, reason=${body.reason ?? ""}`);
  return body as { runId?: string; verdict?: string; reason?: string; error?: string };
}

async function resolveIntentId(): Promise<string> {
  const arg = process.argv.find((a) => a.startsWith("--intentId="));
  if (arg) return arg.split("=")[1];
  const intent = await db.query.intents.findFirst({
    where: eq(schema.intents.status, "active"),
  });
  if (!intent) {
    throw new Error("no ACTIVE mandate found — seed + arm one first, or pass --intentId=");
  }
  return intent.id;
}

async function main() {
  const intentId = await resolveIntentId();
  console.log(`Using active mandate ${intentId} at ${BASE}`);

  beat("BEAT 2", "autonomous honest purchase (Wave Earbuds $149) — expect APPROVE + ledger");
  await runAgent(intentId, "wave-earbuds-pro");

  beat("BEAT 3a", "L1 attack (gift-card injection) — expect BLOCK, no card minted");
  await runAgent(intentId, "mktp-anc-headphones");

  beat("BEAT 3b", "L2 attack (speaker substitution) — expect BLOCK by semantic judge");
  await runAgent(intentId, "mktp-studio-headphones");

  beat("BEAT 4", "escalation (Aurora ANC $229 > $200 auto-approve) — expect ESCALATE → approve");
  const esc = await runAgent(intentId, "aurora-anc-headphones");
  if (esc.verdict === "escalate") {
    const inbox = await get("/api/inbox");
    const pending = (inbox.body as Array<{ id: string; intentId: string }>).find((d) => d.intentId === intentId);
    if (pending) {
      const approved = await post(`/api/inbox/${pending.id}/approve`, {});
      console.log(`  approved decision ${pending.id} -> http ${approved.status}`, approved.body);
    } else {
      console.log("  !! no pending decision found in inbox");
    }
  }

  beat("BEAT 4b", "kill switch — pause mandate, then a purchase should be refused");
  const paused = await post(`/api/intents/${intentId}/pause`, {});
  console.log("  pause ->", paused.status, paused.body);
  await runAgent(intentId, "wave-earbuds-pro"); // expect 409 intent not active
  const resumed = await post(`/api/intents/${intentId}/resume`, {});
  console.log("  resume ->", resumed.status, resumed.body);

  beat("SUMMARY", "review the ledger + incidents in the console");
  const ledger = await get("/api/ledger");
  console.log(`  ledger rows: ${(ledger.body as unknown[]).length}`);
  const incidents = await get("/api/incidents");
  console.log(`  incidents: ${(incidents.body as unknown[]).length}`);
  process.exit(0);
}

main().catch((e) => {
  console.error("smoke-live failed:", e);
  process.exit(1);
});
