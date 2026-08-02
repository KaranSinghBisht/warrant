"use client";

import { useMemo } from "react";
import { useAsciiCanvas, ASCII_GOLD, type AsciiGrid } from "./use-ascii-canvas";

const ITEMS = [
  "headphones",
  "anc-phones",
  "earbuds-pro",
  "travel-case",
  "speaker-1",
  "usb-c-cable",
];
const HEX = "0123456789abcdef";
const rand = (n: number) => Math.floor(Math.random() * n);

/* Column where the check trio starts: 9 id + 2 + 3 BUY + 2 + 12 item + 1 +
 * 7 amount + 2. Everything left of it is "the cart", everything right of it
 * is "the controls". */
const CHECKS_COL = 38;

type LedgerLine = { text: string; poison: boolean };

/* ~54 columns, so the full check trio survives the panel's grid. Poisoned
 * lines are the injected gift card — same shape, same passing checks. */
function purchaseLine(poison: boolean): LedgerLine {
  const id = `agt_${Array.from({ length: 4 }, () => HEX[rand(16)]).join("")}…`;
  const item = (poison ? "gift-card" : ITEMS[rand(ITEMS.length)]).padEnd(12, " ");
  const amt = poison ? "$179.00" : `$${String(rand(180) + 19).padStart(3, " ")}.00`;
  return { text: `${id}  BUY  ${item} ${amt}  ✓ID ✓BUDG ✓MERCH`, poison };
}

/**
 * The blind spot, animated: an endless purchase log where identity, budget,
 * and merchant approve every line — including the injected gift cards hidden
 * in the stream. When the scanline crosses one, the cart half of the line
 * flares red while its checks stay gold: you can see the wrong item; the
 * controls can't.
 */
export function AsciiLedger() {
  const lines = useMemo(
    () => Array.from({ length: 64 }, (_, i) => purchaseLine(i % 7 === 3)),
    [],
  );

  const ref = useAsciiCanvas((g: AsciiGrid) => {
    const speed = 2.2; // rows per second
    const offset = g.time * speed;
    const scanRow = Math.floor((Math.sin(g.time * 0.45) * 0.5 + 0.5) * (g.rows - 1));

    const n = lines.length;
    for (let r = 0; r < g.rows; r++) {
      const lineIdx = (((Math.floor(offset) + r) % n) + n) % n;
      const line = lines[lineIdx];
      if (!line) continue;
      const isScan = r === scanRow || r === scanRow + 1;
      for (let c = 0; c < Math.min(line.text.length, g.cols); c++) {
        const ch = line.text[c];
        if (ch === " ") continue;
        const base = 0.16 + 0.1 * Math.sin((r * 13 + c) * 0.7);
        if (isScan && line.poison && c < CHECKS_COL) {
          // The scanner sees the injected item — the checks never do.
          g.put(c, r, ch, "#e5484d", 0.9);
        } else if (isScan) {
          g.put(c, r, ch, ASCII_GOLD.bright, 0.85);
        } else {
          g.put(c, r, ch, ASCII_GOLD.mid, base + 0.12);
        }
      }
    }
  });

  return <canvas ref={ref} className="h-full w-full" aria-hidden="true" />;
}
