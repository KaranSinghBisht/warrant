"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { useRevealFallback } from "./use-reveal-fallback";

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };

/** Fade-up-once-on-scroll wrapper for story cards ("scrollytelling"). Reveals a single
 *  time per element and never re-hides. Reduced motion skips the animation entirely —
 *  content is simply present, not delayed.
 *
 *  Visibility is driven by `animate` rather than `whileInView` so a viewer who never
 *  scrolls still receives the content (see `useRevealFallback`). Every section below the
 *  fold is wrapped in this component, so getting that wrong renders most of the page
 *  blank to anything that screenshots without scrolling. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const revealAnyway = useRevealFallback();

  const visible = inView || revealAnyway || Boolean(reduceMotion);

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={reduceMotion ? { duration: 0 } : { ...SPRING, delay }}
    >
      {children}
    </motion.div>
  );
}
