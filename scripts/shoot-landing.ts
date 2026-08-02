/**
 * Screenshots the landing page (hero + the sections below) so we can eyeball the real result.
 * Run: pnpm tsx scripts/shoot-landing.ts
 */
import { chromium } from "playwright-core";

const CHROME =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const SHOT = (process.env.WARRANT_SHOT_DIR ?? ".artifacts");

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const TOKEN = process.env.WARRANT_ACCESS_TOKEN ?? "";
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { "x-warrant-token": TOKEN } });
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOT}/g4-landing-hero.png` });
  console.log("  📸 hero");

  // Scroll through each section so whileInView reveals fire, then capture.
  const shots = [900, 1800, 2700, 3600, 4500];
  for (let i = 0; i < shots.length; i++) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior }), shots[i]);
    await page.waitForTimeout(1400);
    await page.screenshot({ path: `${SHOT}/g4-landing-s${i + 1}.png` });
    console.log(`  📸 section ${i + 1} (y=${shots[i]})`);
  }
  await browser.close();
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
