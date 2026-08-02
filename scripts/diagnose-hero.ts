/** Captures console errors + hero DOM state so we can see why content isn't rendering. */
import { chromium } from "playwright-core";

const CHROME =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console.log(`[${m.type()}]`, m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => console.log("[pageerror]", e.message.slice(0, 400)));

  await page.goto("http://localhost:3000/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(4000);

  const info = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const canvas = document.querySelector("canvas");
    const текст = document.body.innerText.slice(0, 300);
    return {
      h1Text: h1?.textContent?.slice(0, 120) ?? null,
      h1Opacity: h1 ? getComputedStyle(h1).opacity : null,
      h1Transform: h1 ? getComputedStyle(h1).transform : null,
      canvasPresent: Boolean(canvas),
      canvasSize: canvas ? `${(canvas as HTMLCanvasElement).width}x${(canvas as HTMLCanvasElement).height}` : null,
      bodyTextStart: текст,
    };
  });
  console.log("\nDOM:", JSON.stringify(info, null, 2));
  await browser.close();
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
