import { ArrowRight } from "lucide-react";
import { CtaPill } from "./CtaPill";
import { Reveal } from "./Reveal";
import { CONTAINER_CLASS } from "./container";

/** Closing beat — the tagline repeated at full drama over the returning
 *  veil (page.tsx wraps this + Footer in one continuous dark block). */
export function FinalCta() {
  return (
    <section className="py-28 text-center text-warrant-cream md:py-36">
      <div className={CONTAINER_CLASS}>
        <Reveal>
          <h2 className="mx-auto max-w-3xl font-display text-4xl font-bold leading-[1.02] tracking-tight lowercase sm:text-5xl md:text-6xl">
            <span className="block text-warrant-gold">no card exists</span>
            <span className="block">until the cart matches the mandate.</span>
          </h2>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <CtaPill href="/replay" variant="solid">
              See the evidence <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </CtaPill>
            <CtaPill href="/console" variant="outline">
              Operator console
            </CtaPill>
          </div>
          <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-warrant-cream/40">
            Evidence is public · the console needs the operator token
          </p>
        </Reveal>
      </div>
    </section>
  );
}
