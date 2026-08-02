import { CONTAINER_CLASS } from "./container";
import { cn } from "@/components/lib/cn";

/** Minimal closing footer on the veil — honest about the environment. */
export function Footer() {
  return (
    <footer className="py-10 text-warrant-cream">
      <div
        className={cn(
          CONTAINER_CLASS,
          "flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-warrant-cream/45",
        )}
      >
        <span>
          accord<span className="text-warrant-gold">.</span> — built for the Prava Agentic
          Commerce Hackathon
        </span>
        <span>Prava sandbox · one-time credentials</span>
      </div>
    </footer>
  );
}
