"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { cn } from "@/components/lib/cn";

/**
 * Tweens a numeric value on change and renders it through `format`. Used for
 * budget-spent and stat-tile numbers so they visibly "roll" rather than jump.
 * Reduced motion: still routed through `animate()` (so updates stay in the same
 * callback-driven shape) but with duration 0 — no visible motion, no jump logic to special-case.
 */
export function RollingNumber({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const mountedRef = useRef(false);

  useEffect(() => {
    // First mount rolls up from 0 for a dramatic reveal (skipped under reduced motion);
    // later updates tween from the last value.
    const from = mountedRef.current ? prevRef.current : prefersReducedMotion ? value : 0;
    mountedRef.current = true;
    prevRef.current = value;
    const controls = animate(from, value, {
      duration: prefersReducedMotion ? 0 : 0.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setDisplay,
    });
    return () => controls.stop();
  }, [value, prefersReducedMotion]);

  return <span className={cn("font-mono tabular-nums", className)}>{format(display)}</span>;
}
