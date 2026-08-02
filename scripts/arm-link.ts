/**
 * Arms the demo mandate and prints the URL for a one-time human passkey ceremony.
 * Run: pnpm tsx --env-file=.env.local scripts/arm-link.ts
 */
import { armIntent } from "../src/lib/prava/arm";

const DEMO_INTENT = "df5df813-7334-44dc-a62d-e68d65aa9fdc";

async function main() {
  const { iframeUrl, sessionId } = await armIntent(DEMO_INTENT);
  console.log("\nsession:", sessionId, "(expires in ~15 min)");
  console.log("\n================= OPEN THIS URL IN CHROME/SAFARI =================\n");
  console.log(iframeUrl);
  console.log("\n=================================================================\n");
  // Card details come from your .env.local (WARRANT_TEST_CARD_*) — the sandbox card Prava
  // emailed you — so no card number is hardcoded in the repo.
  const card = process.env.WARRANT_TEST_CARD_NUMBER ?? "•••• (see your Prava email)";
  const exp = `${process.env.WARRANT_TEST_CARD_MM ?? "MM"}/${process.env.WARRANT_TEST_CARD_YY ?? "YY"}`;
  const cvv = process.env.WARRANT_TEST_CARD_CVV ?? "•••";
  const otp = process.env.WARRANT_TEST_CARD_OTP ?? "(the OTP from SMS)";
  console.log(`Then: card ${card} · exp ${exp} · CVV ${cvv} · leave shipping/name as-is or fill anything`);
  console.log(`→ check the terms box → Pay Now → Send OTP (SMS) → enter ${otp} → Touch ID / Create passkey.`);
  process.exit(0);
}
main().catch((e) => {
  console.error("arm-link failed:", (e as Error).message);
  const raw = (e as { raw?: unknown }).raw;
  if (raw) console.log(JSON.stringify(raw, null, 2));
  process.exit(1);
});
