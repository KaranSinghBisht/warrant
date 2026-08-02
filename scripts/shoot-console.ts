/**
 * Screenshots the running app so the submission assets match the shipped UI.
 *
 * Run: pnpm tsx --env-file=.env.local scripts/shoot-console.ts
 *
 * Two things this deliberately does not do: wait for `networkidle` (the console polls and
 * the hero canvas animates, so the network never idles and every shot times out), and
 * hardcode an incident id (they change whenever the demo data is rebuilt, which is how
 * these assets silently went stale before).
 */
import { chromium } from "playwright-core";

const CHROME =
  process.env.WARRANT_CHROME ??
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const SHOT = process.env.WARRANT_SHOT_DIR ?? ".artifacts";
const BASE = process.env.WARRANT_BASE_URL ?? "http://localhost:3000";
const TOKEN = process.env.WARRANT_ACCESS_TOKEN ?? "";

type Shot = { name: string; path: string; full?: boolean };

async function resolveIncidentPath(): Promise<string | null> {
  const res = await fetch(`${BASE}/api/incidents`, { headers: { "x-warrant-token": TOKEN } });
  if (!res.ok) return null;
  const incidents = (await res.json()) as Array<{ id: string; caughtBy?: string | null }>;
  if (!incidents.length) return null;
  const preferred = incidents.find((i) => i.caughtBy === "L1") ?? incidents[0];
  return `/console/incidents/${preferred.id}`;
}

async function main() {
  if (!TOKEN) throw new Error("WARRANT_ACCESS_TOKEN is required — run with --env-file=.env.local");

  const incidentPath = await resolveIncidentPath();
  if (!incidentPath) console.log("  ! no incidents found — skipping the incident-report shot");

  const shots: Shot[] = [
    { name: "landing", path: "/", full: true },
    { name: "replay", path: "/replay", full: true },
    { name: "console-overview", path: "/console" },
    { name: "console-mandates", path: "/console/mandates" },
    { name: "console-incidents", path: "/console/incidents" },
    ...(incidentPath ? [{ name: "console-incident-report", path: incidentPath, full: true }] : []),
    { name: "console-inbox", path: "/console/inbox" },
    { name: "console-ledger", path: "/console/ledger" },
    { name: "store", path: "/store/aurora" },
    { name: "store-compromised", path: "/store/aurora/product/mktp-anc-headphones", full: true },
  ];

  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    extraHTTPHeaders: { "x-warrant-token": TOKEN },
  });

  let failures = 0;
  for (const shot of shots) {
    try {
      await page.goto(`${BASE}${shot.path}`, { waitUntil: "domcontentloaded", timeout: 20_000 });
      // Long enough for reveal animations and the first poll to land.
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${SHOT}/${shot.name}.png`, fullPage: shot.full ?? false });
      console.log(`  📸 ${shot.name}  ${shot.path}`);
    } catch (e) {
      failures++;
      console.log(`  ✗ ${shot.name}: ${(e as Error).message}`);
    }
  }

  await browser.close();
  console.log(`\n${shots.length - failures}/${shots.length} captured into ${SHOT}/`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
