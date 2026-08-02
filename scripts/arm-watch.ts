/**
 * Polls for the demo mandate to become active after the human passkey ceremony, and
 * links it into the DB (confirmMandate sets pravaMandateId + status=active).
 * Run in background: pnpm tsx --env-file=.env.local scripts/arm-watch.ts
 */
import { confirmMandate } from "../src/lib/prava/arm";

const DEMO_INTENT = "df5df813-7334-44dc-a62d-e68d65aa9fdc";

async function main() {
  for (let i = 0; i < 160; i++) {
    try {
      const mid = await confirmMandate(DEMO_INTENT);
      if (mid) {
        console.log(`✅ MANDATE_ACTIVE ${mid} — linked to the demo intent. Ready for headless charges.`);
        process.exit(0);
      }
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.log("⏱️ TIMED_OUT waiting for the mandate — the arm session likely expired (15 min). Re-run arm-link.ts.");
  process.exit(1);
}
main();
