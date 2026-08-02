"use client";

import { useMemo } from "react";
import { useAsciiCanvas, ASCII_GOLD, type AsciiGrid } from "./use-ascii-canvas";

const GLYPHS = "01·:▫∙◦°※×+";

type Mote = {
  /** 0..1 across the field, left → right. */
  x: number;
  /** row offset from the centre line, in cells. */
  drift: number;
  speed: number;
  glyph: string;
  /** Decided at spawn: does this one get through the gate? */
  passes: boolean;
  wobble: number;
};

function spawn(passRate: number): Mote {
  return {
    x: -0.05 - Math.random() * 0.35,
    drift: (Math.random() - 0.5) * 2,
    speed: 0.055 + Math.random() * 0.075,
    glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    passes: Math.random() < passRate,
    wobble: Math.random() * Math.PI * 2,
  };
}

/**
 * The hero animation: a stream of requests moving left to right toward a vertical
 * gate. Most are on-intent and cross it, brightening to gold as they go. A few are
 * refused at the gate — they flare red for an instant and stop dead, never reaching
 * the far side.
 *
 * It's the product's thesis as motion: the gate is the point, and it lets the right
 * things through.
 */
export function AsciiGate({
  passRate = 0.82,
  density = 150,
  boost = 1,
}: {
  passRate?: number;
  density?: number;
  /** Alpha multiplier for the whole piece — >1 makes it read over busy backdrops. */
  boost?: number;
}) {
  const motes = useMemo(() => Array.from({ length: density }, () => spawn(passRate)), [density, passRate]);

  const ref = useAsciiCanvas((g: AsciiGrid) => {
    const gateCol = Math.round(g.cols * 0.62);
    const midRow = g.rows / 2;

    drawGate(g, gateCol, midRow, boost);

    for (const m of motes) {
      const blocked = !m.passes;
      const gateX = gateCol / g.cols;
      // Derive position from time and immutable spawn parameters. This makes the draw
      // callback replayable and keeps React-owned memo values immutable.
      const cycleStart = -0.35;
      const cycleWidth = 1.5;
      const rawX = cycleStart + ((g.time * m.speed + (m.x - cycleStart)) % cycleWidth);
      const x = blocked && rawX >= gateX ? gateX : rawX;
      const wobble = m.wobble + g.time * 1.2;

      // A refused request stops at the gate; a permitted one continues off-screen.
      const c = Math.round(x * g.cols);
      const r = Math.round(midRow + m.drift * (g.rows * 0.3) + Math.sin(wobble) * 0.8);

      if (blocked && Math.abs(c - gateCol) <= 1) {
        // Held at the gate — a red pulse that never advances.
        const pulse = 0.45 + 0.35 * Math.sin(g.time * 5 + wobble);
        g.put(c, r, "×", "#e5484d", pulse * boost);
        continue;
      }

      // Brighten as it approaches and crosses the gate.
      const past = x > gateX;
      const nearness = 1 - Math.min(1, Math.abs(x - gateX) * 2.2);
      const color = past ? ASCII_GOLD.bright : nearness > 0.55 ? ASCII_GOLD.gold : ASCII_GOLD.mid;
      const alpha = past ? 0.5 + 0.35 * (1 - (x - gateX)) : 0.2 + nearness * 0.55;
      g.put(c, r, m.glyph, color, alpha * boost);
    }
  });

  return <canvas ref={ref} className="h-full w-full" aria-hidden="true" />;
}

/** The vertical gate: a dotted column that breathes, brightest at the centre. */
function drawGate(g: AsciiGrid, gateCol: number, midRow: number, boost: number) {
  const breathe = 0.55 + 0.2 * Math.sin(g.time * 1.1);
  for (let r = 0; r < g.rows; r++) {
    const fromMid = Math.abs(r - midRow) / (g.rows / 2);
    const falloff = Math.max(0, 1 - fromMid * 1.05);
    if (falloff <= 0.02) continue;
    const ch = r % 3 === 0 ? "▏" : "·";
    g.put(gateCol, r, ch, ASCII_GOLD.gold, falloff * breathe * 0.7 * boost);
  }
}
