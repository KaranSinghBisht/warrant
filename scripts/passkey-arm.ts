/**
 * Attempts the FULL mandate-arming ceremony headlessly: create session → fill card on the
 * Prava/Visa collection surface → submit → handle OTP → satisfy the passkey via a WebAuthn
 * virtual authenticator → poll for the active mandate.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/passkey-arm.ts
 *
 * If it works, arming needs no human. If Prava's sandbox rejects the virtual authenticator,
 * the screenshots show exactly where it stopped and we fall back to one real Touch ID.
 */
import { chromium, type Page, type Frame } from "playwright-core";
import { PravaClient } from "../src/lib/prava/client";

const CHROME =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const SHOT = (process.env.WARRANT_SHOT_DIR ?? ".artifacts");
// Fresh identity per run so Visa device-binding doesn't 409 on a duplicate.
const RUN = Date.now().toString(36);
const EXT_USER = `warrant-gate-${RUN}`;
const EMAIL_BASE = process.env.WARRANT_CARDHOLDER_EMAIL ?? "warrant-demo@example.com";
const [EMAIL_USER, EMAIL_HOST] = EMAIL_BASE.split("@");
const EMAIL = `${EMAIL_USER}+wg${RUN}@${EMAIL_HOST}`;

// Sandbox test card + OTP, supplied by the environment. A card number and CVV committed to
// source are a credential in the repository regardless of which network issued them, and
// "it is only a sandbox card" is exactly the reasoning that leaks a real one later.
function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is required. Set the Prava sandbox test-card values in .env.local — see .env.example.`,
    );
  }
  return value;
}
const CARD = {
  number: requiredEnv("WARRANT_TEST_CARD_NUMBER"),
  mm: requiredEnv("WARRANT_TEST_CARD_MM"),
  yy: requiredEnv("WARRANT_TEST_CARD_YY"),
  cvv: requiredEnv("WARRANT_TEST_CARD_CVV"),
  name: process.env.WARRANT_TEST_CARD_NAME ?? "Warrant Demo",
};
const OTP = requiredEnv("WARRANT_TEST_CARD_OTP");

async function shot(page: Page, label: string) {
  await page.screenshot({ path: `${SHOT}/arm-${label}.png`, fullPage: true }).catch(() => {});
  console.log(`  📸 ${label}`);
}

/** Fill the first input matching any selector, searching the main frame AND every child frame. */
async function fillAnywhere(page: Page, selectors: string[], value: string, label: string): Promise<boolean> {
  const frames: Frame[] = page.frames();
  for (const sel of selectors) {
    for (const frame of frames) {
      try {
        const loc = frame.locator(sel).first();
        if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
          await loc.click({ timeout: 2000 }).catch(() => {});
          await loc.fill(value, { timeout: 3000 });
          console.log(`  ✓ filled ${label} via ${sel}`);
          return true;
        }
      } catch {
        /* try next */
      }
    }
  }
  console.log(`  ✗ could NOT fill ${label}`);
  return false;
}

async function clickAnywhere(page: Page, selectors: string[], label: string): Promise<boolean> {
  for (const sel of selectors) {
    for (const frame of page.frames()) {
      try {
        const loc = frame.locator(sel).first();
        if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
          await loc.click({ timeout: 3000 });
          console.log(`  ✓ clicked ${label} via ${sel}`);
          return true;
        }
      } catch {
        /* next */
      }
    }
  }
  console.log(`  ✗ could NOT click ${label}`);
  return false;
}

/** Enter a 6-digit OTP whether the UI uses one input or six split-digit boxes. */
async function enterOtp(page: Page, otp: string): Promise<boolean> {
  for (const frame of page.frames()) {
    const digits = frame.locator('input[maxlength="1"]');
    if ((await digits.count().catch(() => 0)) >= 6) {
      for (let i = 0; i < 6; i++) await digits.nth(i).fill(otp[i]).catch(() => {});
      console.log("  ✓ entered OTP (6 boxes)");
      return true;
    }
    const single = frame
      .locator('input[autocomplete="one-time-code"], input[maxlength="6"], input[name*="otp" i], input[inputmode="numeric"]')
      .first();
    if ((await single.count().catch(() => 0)) > 0 && (await single.isVisible().catch(() => false))) {
      await single.click({ force: true }).catch(() => {});
      await single.fill(otp).catch(() => {});
      console.log("  ✓ entered OTP (single input)");
      return true;
    }
  }
  console.log("  ✗ no OTP input found");
  return false;
}

async function createSession(): Promise<{ iframeUrl: string; sessionId: string }> {
  const client = new PravaClient();
  const { data } = await client.createSession({
    user_id: EXT_USER,
    user_email: EMAIL,
    total_amount: "400.00",
    currency: "USD",
    description: "Warrant demo mandate — headphones up to $2,000 at Aurora Market",
    purchase_context: [
      {
        merchant_details: { name: "Aurora Market", url: "https://aurora-market.example.com", country_code_iso2: "US" },
        product_details: [{ description: "Wireless headphones", unit_price: "400.00", quantity: 1 }],
      },
    ],
    mandate_setup: { intent: "mandate_setup", recurring_frequency: "one_time", merchant_scope: "listed", max_charges: 5 },
  });
  console.log("session:", data.session_id, "\niframe_url:", data.iframe_url);
  return { iframeUrl: data.iframe_url, sessionId: data.session_id };
}

async function dumpFrames(page: Page) {
  console.log("\n-- END-STATE frame dump --");
  for (const frame of page.frames()) {
    const info = await frame
      .evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button, [role=button], a')).map((b) => (b.textContent || "").trim().slice(0, 30)).filter(Boolean);
        return { text: (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 200), btns };
      })
      .catch(() => null);
    if (info && (info.text || info.btns.length)) {
      console.log(`  [frame ${frame.url().slice(0, 50)}] btns=${JSON.stringify(info.btns)} text="${info.text}"`);
    }
  }
}

async function pollMandate(): Promise<Record<string, unknown> | null> {
  const client = new PravaClient();
  for (let i = 0; i < 20; i++) {
    try {
      const { data } = await client.listMandates();
      const mandates = (data.mandates ?? []) as Array<Record<string, unknown>>;
      const mine = mandates.filter((m) => m.externalUserId === EXT_USER);
      const active = mine.find((m) => m.status === "active");
      if (active) return active;
      if (mine.length && i % 3 === 0) console.log(`  mandate present, status=${mine[mine.length - 1].status}`);
    } catch (e) {
      console.log("  poll error:", (e as Error).message);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

async function main() {
  const { iframeUrl, sessionId } = await createSession();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  page.on("console", (m) => {
    const t = m.text();
    if (/passkey|webauthn|credential|notallowed|excludecred|mandate|authoriz|success|complete|created|error|fail|otp|declin/i.test(t))
      console.log("  [pg]", t.slice(0, 160));
  });

  await page.goto(iframeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(4500);
  await shot(page, "1-cardform");

  console.log("\n-- filling shipping + card --");
  await fillAnywhere(page, ['input[placeholder="Full Address" i]', 'input[placeholder*="Address" i]'], "123 Market St", "address");
  await fillAnywhere(page, ['input[placeholder="City" i]'], "San Francisco", "city");
  await fillAnywhere(page, ['input[placeholder="State" i]'], "CA", "state");
  await fillAnywhere(page, ['input[placeholder="Zip" i]'], "94105", "zip");
  await fillAnywhere(page, ['input[placeholder*="4111" i]', 'input[name*="card" i]', 'input[autocomplete="cc-number"]'], CARD.number, "card number");
  await fillAnywhere(page, ['input[placeholder="MM" i]', 'input[autocomplete="cc-exp-month"]', 'input[name*="month" i]'], CARD.mm, "exp month");
  await fillAnywhere(page, ['input[placeholder="YY" i]', 'input[autocomplete="cc-exp-year"]', 'input[name*="year" i]'], CARD.yy, "exp year");
  await fillAnywhere(page, ['input[placeholder="123" i]', 'input[autocomplete="cc-csc"]', 'input[name*="cvv" i]', 'input[name*="cvc" i]'], CARD.cvv, "cvv");
  await fillAnywhere(page, ['input[placeholder="John Doe" i]', 'input[name*="name" i]', 'input[autocomplete="cc-name"]'], CARD.name, "cardholder");
  await shot(page, "2-filled");

  // Enumerate the real buttons/checkboxes so we target them precisely.
  const controls = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button")).map((b) => ({
      text: (b.textContent || "").trim().slice(0, 30),
      disabled: (b as HTMLButtonElement).disabled,
    }));
    const checks = Array.from(document.querySelectorAll('input[type=checkbox], [role=checkbox]')).map((c) => ({
      tag: c.tagName,
      type: (c as HTMLInputElement).type,
      cls: (c as HTMLElement).className?.toString().slice(0, 40),
    }));
    return { btns, checks };
  });
  console.log("  BUTTONS:", JSON.stringify(controls.btns));
  console.log("  CHECKBOXES:", JSON.stringify(controls.checks));

  // Check terms via a REAL DOM click so React's onChange fires (force-setting .checked won't).
  await page.evaluate(() => {
    const c = document.querySelector("input.tc-checkbox, input[type=checkbox]") as HTMLInputElement | null;
    if (c && !c.checked) c.click();
  });
  console.log("  ✓ checked terms (dom click)");
  await page.waitForTimeout(800);

  // Click EXACTLY "Pay Now" (not "Pay with a new card"), once it's enabled.
  const payNow = page.getByRole("button", { name: "Pay Now", exact: true });
  try {
    await payNow.waitFor({ state: "visible", timeout: 8000 });
    for (let i = 0; i < 12 && (await payNow.isDisabled().catch(() => true)); i++) await page.waitForTimeout(500);
    await payNow.scrollIntoViewIfNeeded().catch(() => {});
    await payNow.click({ force: true });
    console.log("  ✓ clicked Pay Now");
  } catch (e) {
    console.log("  ✗ Pay Now:", (e as Error).message);
  }
  await page.waitForTimeout(7000);
  await shot(page, "3-afterpay");

  // "Additional Verification Required" → SMS is pre-selected; click the primary "Send OTP".
  const sendOtp = page.getByRole("button", { name: "Send OTP", exact: true });
  try {
    await sendOtp.waitFor({ state: "visible", timeout: 25000 });
    await sendOtp.click({ force: true });
    console.log("  ✓ clicked Send OTP");
  } catch (e) {
    console.log("  ✗ Send OTP:", (e as Error).message);
  }
  await page.waitForTimeout(5500);
  await shot(page, "4-otpentry");

  // Enter the sandbox OTP (WARRANT_TEST_CARD_OTP from .env.local) — handles single input or 6 split-digit boxes.
  const entered = await enterOtp(page, OTP);
  if (entered) {
    await clickAnywhere(page, ['button:has-text("Verify")', 'button:has-text("Confirm")', 'button:has-text("Submit")', 'button:has-text("Continue")', 'button[type="submit"]'], "OTP verify");
    console.log("  ✓ submitted OTP");
  }
  await page.waitForTimeout(6000);
  await shot(page, "5-otpdone");

  // Final: create the payment passkey — this finalizes the mandate. The button lives inside
  // a Visa iframe, so search ALL frames (clickAnywhere) with retries; the virtual
  // authenticator satisfies the WebAuthn registration in software.
  let pkClicked = false;
  for (let i = 0; i < 12 && !pkClicked; i++) {
    pkClicked = await clickAnywhere(
      page,
      ['button:has-text("Create passkey")', '[role="button"]:has-text("Create passkey")', ':text("Create passkey now")'],
      "Create passkey now",
    );
    if (!pkClicked) await page.waitForTimeout(2500);
  }
  await page.waitForTimeout(10000);
  await shot(page, "6-final");

  await dumpFrames(page);
  try {
    const pr = await new PravaClient().getPaymentResult(sessionId);
    console.log("\n-- session payment-result --\n", JSON.stringify(pr.data).slice(0, 400));
  } catch (e) {
    console.log("payment-result error:", (e as Error).message);
  }

  console.log("\n-- polling for the mandate --");
  const mandate = await pollMandate();
  if (mandate) {
    console.log("\n✅ MANDATE ACTIVE:", JSON.stringify(mandate, null, 2));
  } else {
    console.log("\n❌ no active mandate found — inspect the arm-*.png screenshots to see where it stopped.");
  }

  await browser.close();
  process.exit(mandate ? 0 : 1);
}

main().catch((e) => {
  console.error("passkey-arm failed:", e);
  process.exit(1);
});
