import { Gavel, Bot } from "lucide-react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import type { Decision } from "@/components/lib/types";

export function FirewallReasoningPanel({ decision }: { decision: Decision | undefined }) {
  if (!decision) return null;
  const hasRuleHits = decision.ruleHits.length > 0;
  const judge = decision.judgeOutput;
  if (!hasRuleHits && !judge) return null;

  return (
    <div className="rounded-xl border border-warrant-border bg-warrant-surface-panel p-5">
      <SectionLabel className="mb-1.5">Enforced</SectionLabel>
      <h3 className="text-sm font-medium text-warrant-text-primary">Firewall reasoning</h3>
      <div className="mt-3 space-y-3">
        {hasRuleHits && (
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-warrant-gold-label uppercase">
              <Gavel className="h-3.5 w-3.5" aria-hidden="true" /> L1 [ Rules · Deterministic ]
            </p>
            <ul className="space-y-1">
              {decision.ruleHits.map((hit) => (
                <li key={hit.rule} className="text-xs text-warrant-text-tertiary">
                  <span className={`font-mono ${hit.severity === "block" ? "text-warrant-red" : "text-warrant-amber"}`}>
                    {hit.rule}
                  </span>{" "}
                  — {hit.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
        {judge && (
          <div className="space-y-1.5 border-t border-warrant-border pt-3">
            <p className="flex items-center gap-1.5 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-warrant-gold-label uppercase">
              <Bot className="h-3.5 w-3.5" aria-hidden="true" /> L2 [ Intent judge · Semantic ] ·{" "}
              <span className="tabular-nums">{Math.round(judge.confidence * 100)}%</span> confidence
            </p>
            <p className="text-xs text-warrant-text-tertiary italic">&ldquo;{judge.rationale}&rdquo;</p>
            {judge.mismatchedItems.length > 0 && (
              <p className="text-xs text-warrant-text-tertiary">Mismatched: {judge.mismatchedItems.join(", ")}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
