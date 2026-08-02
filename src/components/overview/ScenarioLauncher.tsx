"use client";

import type { ComponentType } from "react";
import { ArrowRight, Bot, CheckCircle2, Gavel, Loader2, ShieldQuestion } from "lucide-react";
import { cn } from "@/components/lib/cn";
import { SCENARIOS, type Scenario } from "@/components/overview/scenarios";
import type { Intent } from "@/components/lib/types";

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  allowed: CheckCircle2,
  "rule-attack": Gavel,
  "semantic-attack": Bot,
  "needs-approval": ShieldQuestion,
};

const TONE_BADGE: Record<Scenario["tone"], string> = {
  success: "bg-warrant-emerald-soft text-warrant-emerald border-warrant-emerald-border",
  danger: "bg-warrant-red-soft text-warrant-red border-warrant-red-border",
  warning: "bg-warrant-amber-soft text-warrant-amber border-warrant-amber-border",
};

const TONE_BORDER: Record<Scenario["tone"], string> = {
  success: "border-warrant-emerald-border/60 hover:border-warrant-emerald-border",
  danger: "border-warrant-red-border/60 hover:border-warrant-red-border",
  warning: "border-warrant-amber-border/60 hover:border-warrant-amber-border",
};

const FIELD_LABEL_CLASS = "font-mono text-[0.68rem] font-medium tracking-[0.14em] text-warrant-gold-label uppercase";

/**
 * Four one-click outcomes, so a judge can reach any of them without configuring anything.
 * Each card names the outcome, what it proves, and what to expect — the demo IS the UI.
 */
export function ScenarioLauncher({
  activeIntents,
  selectedIntentId,
  onSelectIntent,
  onRunScenario,
  runningKey,
}: {
  activeIntents: Intent[];
  selectedIntentId: string;
  onSelectIntent: (id: string) => void;
  onRunScenario: (scenario: Scenario) => void;
  runningKey: string | null;
}) {
  const canRun = activeIntents.length > 0 && runningKey === null;

  return (
    <div className="space-y-3">
      {activeIntents.length === 0 ? (
        <p className="text-xs text-warrant-text-tertiary">
          Arm a mandate first — the agent needs an active budget envelope to shop against.
        </p>
      ) : activeIntents.length > 1 ? (
        <div className="max-w-md space-y-1.5">
          <label htmlFor="scenario-mandate" className={FIELD_LABEL_CLASS}>
            Mandate
          </label>
          <select
            id="scenario-mandate"
            value={selectedIntentId}
            onChange={(e) => onSelectIntent(e.target.value)}
            className="w-full rounded-lg border border-warrant-border-strong bg-warrant-surface-overlay px-3 py-2 text-xs text-warrant-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold"
          >
            {activeIntents.map((i) => (
              <option key={i.id} value={i.id}>
                {i.intentText.length > 60 ? `${i.intentText.slice(0, 60)}…` : i.intentText}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {SCENARIOS.map((scenario) => {
          const Icon = ICONS[scenario.key];
          const isRunning = runningKey === scenario.key;
          return (
            <button
              key={scenario.key}
              type="button"
              onClick={() => onRunScenario(scenario)}
              disabled={!canRun}
              className={cn(
                "group relative flex min-h-36 flex-col items-start gap-2.5 rounded-xl border bg-warrant-surface-raised p-4 text-left transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-base",
                "disabled:opacity-50 disabled:pointer-events-none",
                TONE_BORDER[scenario.tone],
                !isRunning && "hover:bg-warrant-surface-overlay",
              )}
            >
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[0.65rem] font-semibold tracking-wide uppercase",
                  TONE_BADGE[scenario.tone],
                )}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {scenario.tag}
              </span>
              <p className="text-sm leading-snug text-warrant-text-primary">{scenario.proves}</p>
              <p className="mt-auto flex items-center gap-1.5 font-mono text-xs text-warrant-text-tertiary">
                <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                {scenario.expected}
              </p>
              {isRunning && (
                <Loader2
                  className="absolute top-3 right-3 h-4 w-4 animate-spin text-warrant-text-secondary"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
