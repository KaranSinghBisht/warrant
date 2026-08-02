import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { CONTAINER_CLASS } from "./container";
import { cn } from "@/components/lib/cn";

/** Shared story-card shell: a full-width night slab on the paper page —
 *  headline+copy on one side, a large ASCII/data panel on the other,
 *  alternating via `reverse`. The slab reuses the `.veil` smoke field
 *  (rounded + clipped) so the story cards read as the same night the hero
 *  and footer live in. One Reveal per card: it lands as a single beat. */
export function StoryCardLayout({
  id,
  reverse = false,
  content,
  visual,
}: {
  id?: string;
  reverse?: boolean;
  content: ReactNode;
  visual: ReactNode;
}) {
  return (
    <section id={id} className="py-6 md:py-8">
      <div className={CONTAINER_CLASS}>
        <Reveal>
          <div className="veil overflow-hidden rounded-3xl p-6 text-warrant-cream sm:p-10 lg:p-14">
            <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
              <div className={cn(reverse && "lg:order-2")}>{content}</div>
              <div className={cn(reverse && "lg:order-1")}>{visual}</div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** Near-black inset panel the ASCII animations play in — the story card's
 *  "screen". Height is fixed so the canvas grid has real rows to draw. */
export function StoryVisualPanel({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl bg-black/35 ring-1 ring-warrant-cream/10",
        className,
      )}
    >
      {label ? (
        <p className="px-4 pt-3 font-mono text-[10px] uppercase tracking-[0.24em] text-warrant-cream/40">
          {label}
        </p>
      ) : null}
      <div className="h-[320px] sm:h-[380px]" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}
