/**
 * Exploration: open the Prava sandbox card-collection surface in Chromium with a WebAuthn
 * virtual authenticator attached, and dump the page (inputs/buttons/text + screenshot) so
 * we can see how to automate card entry + OTP + passkey.
 * Run: pnpm tsx --env-file=.env.local scripts/passkey-explore.ts
 */
import { chromium } from "playwright-core";
import { PravaClient } from "../src/lib/prava/client";

const CHROME =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const SHOT_DIR =
  (process.env.WARRANT_SHOT_DIR ?? ".artifacts");

async function createSession(): Promise<string> {
  const client = new PravaClient();
  const { data } = await client.createSession({
    user_id: "warrant-gate-user",
    user_email: (process.env.WARRANT_CARDHOLDER_EMAIL ?? "warrant-demo@example.com"),
    total_amount: "400.00",
    currency: "USD",
    description: "Warrant mandate setup exploration",
    purchase_context: [
      {
        merchant_details: { name: "Aurora Market", url: "https://aurora-market.example.com", country_code_iso2: "US" },
        product_details: [{ description: "Wireless headphones", unit_price: "400.00", quantity: 1 }],
      },
    ],
    mandate_setup: { intent: "mandate_setup", recurring_frequency: "one_time", merchant_scope: "listed", max_charges: 5 },
  });
  console.log("iframe_url:", data.iframe_url);
  return data.iframe_url;
}

async function dumpPage(page: import("playwright-core").Page, label: string) {
  const shot = `${SHOT_DIR}/passkey-${label}.png`;
  await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
  const info = await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll("input, select")).map((el) => {
      const i = el as HTMLInputElement;
      return { tag: el.tagName, type: i.type, name: i.name, id: i.id, placeholder: i.placeholder, ariaLabel: i.getAttribute("aria-label") };
    });
    const buttons = Array.from(document.querySelectorAll("button, [role=button], a")).map((b) => ({
      tag: b.tagName,
      text: (b.textContent || "").trim().slice(0, 40),
      id: (b as HTMLElement).id,
    }));
    return { title: document.title, url: location.href, text: (document.body.innerText || "").slice(0, 800), inputs, buttons };
  });
  console.log(`\n===== ${label} =====`);
  console.log("url:", info.url, "| title:", info.title);
  console.log("TEXT:", JSON.stringify(info.text));
  console.log("INPUTS:", JSON.stringify(info.inputs, null, 2));
  console.log("BUTTONS:", JSON.stringify(info.buttons.filter((b) => b.text), null, 2));
  console.log("screenshot:", shot);
}

async function main() {
  const iframeUrl = await createSession();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Attach a WebAuthn virtual authenticator (satisfies Touch ID in software).
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  console.log("virtual authenticator:", authenticatorId);

  page.on("console", (m) => console.log("  [page console]", m.type(), m.text().slice(0, 120)));

  await page.goto(iframeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(4000); // let the SPA render
  await dumpPage(page, "step1");

  await browser.close();
  process.exit(0);
}

main().catch((e) => {
  console.error("passkey-explore failed:", e);
  process.exit(1);
});
