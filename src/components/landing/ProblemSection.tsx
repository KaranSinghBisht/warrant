import { CheckCircle2, XCircle } from "lucide-react";
import { BracketTag } from "./BracketTag";
import { StoryCardLayout, StoryVisualPanel } from "./StoryCardLayout";
import { AsciiLedger } from "@/components/ascii/AsciiLedger";

const CHECKS = [
  { label: "AGENT IDENTITY", detail: "verified" },
  { label: "SPEND LIMIT", detail: "within budget" },
  { label: "MERCHANT", detail: "allowed" },
];

/** Story card 1 — the gap: an endless ledger of purchases where identity,
 *  budget, and merchant all pass, scanned line by line. Nothing in the
 *  column ever reads the cart against what the human actually asked for. */
export function ProblemSection() {
  return (
    <StoryCardLayout
      content={
        <div>
          <BracketTag label="THE GAP" parts={["LEGITIMATE", "UNCHECKED INTENT"]} tone="ember" className="mb-6" />
          <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-tight sm:text-4xl md:text-5xl">
            legitimate agent.
            <br />
            <span className="text-warrant-cream/55">wrong purchase.</span>
          </h2>
          <p className="mt-6 max-w-[52ch] text-[15px] leading-relaxed text-warrant-cream/70">
            Agent identity frameworks answer “is this agent legitimate?” Spend limits answer “is this within
            budget?” Neither can answer “is this the purchase the human actually asked for?”
          </p>
          <ul className="mt-8 space-y-2.5 font-mono text-[13px]">
            {CHECKS.map((check) => (
              <li key={check.label} className="flex items-center gap-3">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-warrant-emerald" aria-hidden="true" />
                <span className="text-warrant-cream/70">{check.label}</span>
                <span className="ml-auto text-warrant-cream/40">{check.detail}</span>
              </li>
            ))}
            <li className="flex items-center gap-3 border-t border-warrant-cream/10 pt-2.5">
              <XCircle className="h-4 w-4 shrink-0 text-warrant-red" aria-hidden="true" />
              <span className="text-warrant-red">INTENT</span>
              <span className="ml-auto text-warrant-red/80">never checked</span>
            </li>
          </ul>
        </div>
      }
      visual={
        <StoryVisualPanel label="PURCHASE LOG [ EVERY CHECK · PASSING ]">
          <AsciiLedger />
        </StoryVisualPanel>
      }
    />
  );
}
