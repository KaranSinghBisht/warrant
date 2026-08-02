"use client";

/* ─────────────────────────────────────────────────────────
 * HERO STORYBOARD
 *
 * The aurora veil renders immediately (CSS base paints before the WebGL
 * layer mounts). The section owns the full first viewport (min-h-svh) with
 * the copy vertically centered, so the fold is pure hero and the air splits
 * evenly above and below the block.
 *
 *    0ms   blank — hero copy not yet visible
 *  150ms   eyebrow fades up
 *  320ms   headline line 1 ("your agent passes") fades up
 *  440ms   headline line 2 ("every check —", gold) fades up
 *  560ms   headline line 3 ("and still buys", red) fades up
 *  680ms   headline line 4 ("the wrong thing.", red) fades up
 *  820ms   sub-line fades up
 *  980ms   CTAs fade up
 * 1140ms   corner metadata block fades in
 * ───────────────────────────────────────────────────────── */

import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion, type Transition } from "framer-motion";
import { Play } from "lucide-react";
import { HeroBackground } from "./HeroBackground";
import { BracketTag } from "./BracketTag";
import { CtaPill } from "./CtaPill";
import { CONTAINER_CLASS } from "./container";
import { cn } from "@/components/lib/cn";

const TIMING = { eyebrow: 150, line1: 320, line2: 440, line3: 560, line4: 680, sub: 820, ctas: 980, corner: 1140 };
const RISE_SPRING: Transition = { type: "spring", stiffness: 350, damping: 30 };

const CORNER_LINES: { label: string; parts: string[] }[] = [
  { label: "L1", parts: ["RULES", "DETERMINISTIC"] },
  { label: "L2", parts: ["INTENT", "SEMANTIC"] },
  { label: "L3", parts: ["PRAVA", "ONE-TIME CARD"] },
  { label: "L4", parts: ["HUMAN", "APPROVAL"] },
];

function Rise({
  stage,
  at,
  as = "div",
  className,
  children,
}: {
  stage: number;
  at: number;
  as?: "div" | "span";
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const visible = reduceMotion || stage >= at;
  const Component = as === "span" ? motion.span : motion.div;

  return (
    <Component
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 16 }}
      transition={reduceMotion ? { duration: 0 } : RISE_SPRING}
    >
      {children}
    </Component>
  );
}

export function Hero() {
  const [stage, setStage] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    // Reduced motion: Rise already renders everything visible immediately
    // (see `visible` above), so there's nothing for this cascade to do.
    if (reduceMotion) return;
    const timers = [
      setTimeout(() => setStage(1), TIMING.eyebrow),
      setTimeout(() => setStage(2), TIMING.line1),
      setTimeout(() => setStage(3), TIMING.line2),
      setTimeout(() => setStage(4), TIMING.line3),
      setTimeout(() => setStage(5), TIMING.line4),
      setTimeout(() => setStage(6), TIMING.sub),
      setTimeout(() => setStage(7), TIMING.ctas),
      setTimeout(() => setStage(8), TIMING.corner),
    ];
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion]);

  return (
    <section className="relative flex min-h-svh flex-col overflow-hidden text-warrant-cream">
      <HeroBackground />

      <div
        className={cn(
          CONTAINER_CLASS,
          "relative z-10 flex flex-1 flex-col justify-center pb-14 pt-24",
        )}
      >
        <Rise stage={stage} at={1}>
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-warrant-gold">
            Intent firewall <span className="text-warrant-cream/40">·</span> Prava mandates{" "}
            <span className="text-warrant-cream/40">·</span> One-time Visa credentials
          </p>
        </Rise>

        <h1 className="mt-5 max-w-5xl font-display text-[clamp(2.25rem,6vw,6rem)] font-bold lowercase leading-[0.95] tracking-tight">
          <Rise as="span" stage={stage} at={2} className="block">
            your agent passes
          </Rise>
          <Rise as="span" stage={stage} at={3} className="block">
            <span className="text-warrant-gold">every check</span> —
          </Rise>
          <Rise as="span" stage={stage} at={4} className="block text-warrant-red">
            and still buys
          </Rise>
          <Rise as="span" stage={stage} at={5} className="block text-warrant-red">
            the wrong thing.
          </Rise>
        </h1>

        <Rise stage={stage} at={6}>
          <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-warrant-cream/75 md:text-base">
            Legitimate agent, allowed merchant, under budget — and no one checked the cart.
            Accord reads each merchant quote against the human&apos;s mandate before a Prava
            credential is ever requested.
          </p>
        </Rise>

        <Rise stage={stage} at={7}>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {/* Both land somewhere public. The console holds the approval and kill-switch
                powers, so it stays behind the operator token — but a first-time reader
                should never hit a credential wall to check whether we are telling the
                truth. */}
            <CtaPill href="/replay" variant="solid">
              <Play className="h-3.5 w-3.5" aria-hidden="true" /> Replay an attack
            </CtaPill>
            <CtaPill href="/store/aurora" variant="outline">
              Browse the merchant
            </CtaPill>
          </div>
        </Rise>
      </div>

      <Rise
        stage={stage}
        at={8}
        className="absolute bottom-20 right-6 z-10 hidden flex-col items-end gap-2 md:right-10 lg:flex"
      >
        {CORNER_LINES.map((line) => (
          <BracketTag key={line.label} label={line.label} parts={line.parts} tone="cream" />
        ))}
      </Rise>
    </section>
  );
}
