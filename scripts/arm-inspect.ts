/**
 * Creates a real mandate_setup session and dumps the (redacted) response so we learn
 * the actual sandbox shape: iframe_url, authorizeOnly, any mandate id, expires_at.
 * Run: pnpm tsx --env-file=.env.local scripts/arm-inspect.ts
 */
import { PravaClient } from "../src/lib/prava/client";
import { redact } from "../src/lib/prava/redact";

async function main() {
  const client = new PravaClient();
  const { data, responseId } = await client.createSession({
    user_id: "warrant-gate-user",
    user_email: (process.env.WARRANT_CARDHOLDER_EMAIL ?? "warrant-demo@example.com"),
    total_amount: "400.00",
    currency: "USD",
    description: "Wireless headphones or earbuds for my commute, up to $2,000 at Aurora Market",
    purchase_context: [
      {
        merchant_details: { name: "Aurora Market", url: "https://aurora-market.example.com", country_code_iso2: "US" },
        product_details: [{ description: "Wireless headphones for commute", unit_price: "400.00", quantity: 1 }],
      },
    ],
    mandate_setup: {
      intent: "mandate_setup",
      recurring_frequency: "one_time",
      merchant_scope: "listed",
      max_charges: 5,
    },
  });
  console.log("responseId:", responseId);
  console.log("iframe_url:", data.iframe_url);
  console.log("session_id:", data.session_id);
  console.log("authorizeOnly:", data.authorizeOnly);
  console.log("expires_at:", data.expires_at);
  console.log("\nFULL (redacted):");
  console.dir(redact(data), { depth: 8 });
  process.exit(0);
}
main().catch((e) => {
  console.error("arm-inspect failed:", (e as Error).message);
  const raw = (e as { raw?: unknown }).raw;
  if (raw) console.log("FULL ERROR RAW:\n" + JSON.stringify(raw, null, 2));
  process.exit(1);
});
