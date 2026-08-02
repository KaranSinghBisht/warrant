"use client";

import { useAsciiCanvas, ASCII_GOLD, type AsciiGrid } from "./use-ascii-canvas";

const BRONZE = "#8d7c63";
const EMERALD = "#3fbf7f";

const L1 = "L1  RULES     deterministic  ✓";
const L2 = "L2  INTENT    semantic       ✓";
const L3_MINTING = "L3  PRAVA     minting";
const L3_MINTED = "L3  PRAVA     minted ✓";
const RECORD = [
  "CARD    ···· 4738",
  "CAP     $149.00",
  "MERCH   aurora-market",
  "USES    SINGLE",
];
const STATUS_LIVE = "STATUS  SINGLE-USE ✓";
const STATUS_SPENT = "STATUS  SPENT · VOID";

const BLOCK_W = 30;
const PERIOD = 10;
/* Phase offset so the reduced-motion static frame (time 0) shows the full
 * live record instead of a blank panel. */
const T0 = 6.5;

/** Cheap deterministic per-cell hash for the dissolve stagger. */
function cellHash(c: number, r: number): number {
  const s = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * The credential lifecycle, animated: the rules check ticks, the intent
 * judge ticks, Prava mints — only then does the one-time card record type
 * itself into existence. It goes live as SINGLE-USE, is spent, and
 * dissolves back into nothing. The card exists exactly as long as the
 * checks say it should.
 */
export function AsciiMint() {
  const ref = useAsciiCanvas((g: AsciiGrid) => {
    const t = (g.time + T0) % PERIOD;
    const left = Math.max(1, Math.floor((g.cols - BLOCK_W) / 2));
    const top = Math.max(1, Math.floor((g.rows - 10) / 2));

    // Global dissolve factor for the spent credential.
    const dissolve = Math.min(1, Math.max(0, (t - 8.2) / 1.4));

    const put = (c: number, r: number, ch: string, color: string, alpha: number) => {
      if (dissolve > 0) {
        const decay = Math.min(1, Math.max(0, dissolve * 1.6 - cellHash(c, r) * 0.6));
        if (decay >= 1) return;
        alpha *= 1 - decay;
        if (decay > 0.55) ch = "·";
      }
      g.put(c, r, ch, color, alpha);
    };

    const typeLine = (
      row: number,
      text: string,
      start: number,
      cps: number,
      colorAt: (i: number) => string,
      alpha = 0.9,
    ) => {
      if (t < start) return;
      const shown = Math.min(text.length, Math.floor((t - start) * cps));
      for (let i = 0; i < shown; i++) {
        const ch = text[i];
        if (ch === " ") continue;
        put(left + i, row, ch, colorAt(i), alpha);
      }
    };

    const labelThen = (valueColor: string) => (i: number) =>
      i < 8 ? BRONZE : valueColor;
    const checkColor = (text: string) => (i: number) =>
      i >= text.length - 1 ? ASCII_GOLD.bright : i < 4 ? BRONZE : ASCII_GOLD.gold;

    // The two firewall layers tick first…
    typeLine(top, L1, 0, 34, checkColor(L1));
    typeLine(top + 1, L2, 1.0, 34, checkColor(L2));

    // …then Prava mints…
    if (t >= 2.0 && t < 2.8) {
      const dots = 1 + (Math.floor(t * 3) % 3);
      typeLine(top + 2, L3_MINTING + ".".repeat(dots), 2.0, 40, checkColor(L3_MINTING));
    } else if (t >= 2.8) {
      typeLine(top + 2, L3_MINTED, 2.0, 200, checkColor(L3_MINTED));
    }

    // …and only then does the credential exist.
    const spent = t >= 7.4;
    const recordColor = spent ? ASCII_GOLD.mid : ASCII_GOLD.bright;
    RECORD.forEach((line, i) => {
      typeLine(top + 4 + i, line, 2.8 + i * 0.7, 30, labelThen(recordColor));
    });

    if (t >= 6.0 && !spent) {
      typeLine(top + 9, STATUS_LIVE, 6.0, 40, labelThen(EMERALD));
    } else if (spent) {
      typeLine(top + 9, STATUS_SPENT, 7.4, 200, labelThen(ASCII_GOLD.mid), 0.7);
    }
  });

  return <canvas ref={ref} className="h-full w-full" aria-hidden="true" />;
}
