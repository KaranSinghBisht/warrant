/**
 * Does the landing page render its content to a viewer that never scrolls?
 *
 * Scroll-triggered reveals are invisible to full-page screenshot tools, print renderers and
 * the page-renderers behind automated graders. This loads the page, deliberately does NOT
 * scroll, and measures the painted opacity of every reveal wrapper plus the visible text
 * below the fold.
 *
 * Run: pnpm tsx scripts/verify-render.ts   (server must be running)
 */
import { chromium } from "playwright-core";

const URL = process.env.WARRANT_BASE_URL ?? "http://localhost:3000";
const CHROME =
  process.env.WARRANT_CHROME ??
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Not `networkidle`: the hero canvas animates continuously, so the network never idles.
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  // Deliberately no scrolling, and long enough for any reveal to settle.
  await page.waitForTimeout(4000);

  const report = await page.evaluate(() => {
    const wrappers = Array.from(document.querySelectorAll("main div")).filter((el) => {
      const style = getComputedStyle(el);
      return style.transform !== "none" || style.opacity !== "1";
    });
    const hidden = wrappers.filter((el) => Number(getComputedStyle(el).opacity) < 0.05);

    const sections = ["the-attack", "how-it-works"].map((id) => {
      const el = document.getElementById(id);
      return { id, found: Boolean(el), opacity: el ? getComputedStyle(el).opacity : null };
    });

    const bodyText = (document.body.innerText || "").replace(/\s+/g, " ").trim();
    return {
      totalAnimatedWrappers: wrappers.length,
      stillInvisible: hidden.length,
      sections,
      visibleTextLength: bodyText.length,
      mentions: {
        proof: bodyText.includes("PROOF") || bodyText.toLowerCase().includes("attest"),
        howItWorks: bodyText.toLowerCase().includes("how it works"),
        finalCta: bodyText.toLowerCase().includes("no card exists"),
      },
    };
  });

  console.log(JSON.stringify(report, null, 2));

  const ok =
    report.stillInvisible === 0 &&
    report.visibleTextLength > 1500 &&
    report.mentions.proof &&
    report.mentions.finalCta;

  console.log(
    ok
      ? "\n✓ Page renders fully without scrolling"
      : "\n✗ Content is still hidden from a non-scrolling viewer",
  );
  await browser.close();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error("render check failed:", (e as Error).message);
  process.exit(1);
});
