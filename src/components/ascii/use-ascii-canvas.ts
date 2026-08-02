"use client";

import { useEffect, useRef } from "react";

export type AsciiGrid = {
  cols: number;
  rows: number;
  /** Draw one glyph at cell (c,r). alpha 0..1, color any css colour. */
  put: (c: number, r: number, ch: string, color: string, alpha?: number) => void;
  /** Seconds since mount. */
  time: number;
};

const CELL_W = 9.6;
const CELL_H = 17;
const FONT = `12.5px "SF Mono", ui-monospace, Menlo, monospace`;

/**
 * Canvas loop for the ASCII art pieces.
 *
 * Handles DPR scaling, resize, and pausing when scrolled offscreen. Under
 * `prefers-reduced-motion` it renders a single static frame instead of animating,
 * so the composition still reads without movement.
 */
export function useAsciiCanvas(draw: (g: AsciiGrid) => void) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  // Keep the latest `draw` reachable without tearing down the animation loop
  // below on every render (it intentionally mounts once, via `[]` deps).
  // Refs must not be written during render, so this runs as its own effect,
  // ordered before the main one so `frame()`'s first call sees it.
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let cols = 0;
    let rows = 0;
    let raf = 0;
    let visible = true;
    const t0 = performance.now();

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      cols = Math.floor(w / CELL_W);
      rows = Math.floor(h / CELL_H);
    };

    const grid: AsciiGrid = {
      cols: 0,
      rows: 0,
      time: 0,
      put: (c, r, ch, color, alpha = 1) => {
        if (c < 0 || r < 0 || c >= cols || r >= rows || alpha <= 0.01) return;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.fillStyle = color;
        ctx.fillText(ch, c * CELL_W, r * CELL_H + 2);
      },
    };

    const frame = (t: number) => {
      if (cols > 0 && rows > 0) {
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        grid.cols = cols;
        grid.rows = rows;
        const now = Number.isFinite(t) ? t : performance.now();
        grid.time = Math.max(0, (now - t0) / 1000);
        drawRef.current(grid);
        ctx.globalAlpha = 1;
      }
      if (!reduced && visible) raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) frame(performance.now());
    });
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver((entries) => {
      const nowVisible = entries.some((e) => e.isIntersecting);
      if (nowVisible && !visible) {
        visible = true;
        if (!reduced) raf = requestAnimationFrame(frame);
      } else if (!nowVisible) {
        visible = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(canvas);

    frame(performance.now());

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return ref;
}

/** The gold palette the ASCII pieces draw with, warmest → dimmest. */
export const ASCII_GOLD = {
  bright: "#ffcd4d",
  gold: "#f4b728",
  mid: "#b98a2c",
  deep: "#6d5220",
  ember: "#3d2f1c",
} as const;
