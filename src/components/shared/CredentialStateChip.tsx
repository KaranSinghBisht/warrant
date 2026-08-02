import type { ComponentType, ReactNode } from "react";
import { Ban, Clock, CreditCard, TriangleAlert } from "lucide-react";
import { cn } from "@/components/lib/cn";
import type { CredentialState } from "@/components/lib/credential";

type Variant = "hero" | "compact";

type StateConfig = {
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Solid, text-safe fill for the hero variant — deliberately darker than the semantic
   *  token so white label text clears WCAG AA at any size (verified ~5:1+), not just the
   *  "large text" 3:1 exception. */
  heroBg: string;
  softBg: string;
  text: string;
  border: string;
};

const CONFIG: Record<CredentialState, StateConfig> = {
  DOES_NOT_EXIST: {
    label: "CREDENTIAL: DOES NOT EXIST",
    icon: Ban,
    heroBg: "bg-red-700",
    softBg: "bg-warrant-red-soft",
    text: "text-warrant-red",
    border: "border-warrant-red-border",
  },
  AWAITING_HUMAN: {
    label: "CREDENTIAL: AWAITING HUMAN",
    icon: Clock,
    heroBg: "bg-amber-700",
    softBg: "bg-warrant-amber-soft",
    text: "text-warrant-amber",
    border: "border-warrant-amber-border",
  },
  MINTED_SINGLE_USE: {
    label: "CREDENTIAL: MINTED",
    icon: CreditCard,
    heroBg: "bg-emerald-700",
    softBg: "bg-warrant-emerald-soft",
    text: "text-warrant-emerald",
    border: "border-warrant-emerald-border",
  },
  ISSUANCE_FAILED: {
    label: "CREDENTIAL: ISSUANCE FAILED",
    icon: TriangleAlert,
    heroBg: "bg-red-700",
    softBg: "bg-warrant-red-soft",
    text: "text-warrant-red",
    border: "border-warrant-red-border",
  },
  OUTCOME_UNKNOWN: {
    label: "CREDENTIAL: OUTCOME UNKNOWN",
    icon: TriangleAlert,
    heroBg: "bg-amber-700",
    softBg: "bg-warrant-amber-soft",
    text: "text-warrant-amber",
    border: "border-warrant-amber-border",
  },
};

/**
 * The single most important visual element in the console: exactly what payment capability
 * exists for one decision, right now. The story is selective completion, not "we block
 * things" — the right cart gets a narrowly-capped one-time card, the wrong cart gets no
 * payment capability at all.
 *
 * `hero`: solid-filled, heavy block for screens where a decision IS the content (incident
 * banner, post-run reveal) — DOES_NOT_EXIST should read as final, not decorative.
 * `compact`: a smaller pill for dense rows (ledger, inbox cards) where this is one fact
 * among several.
 */
export function CredentialStateChip({
  state,
  detail,
  variant = "compact",
  className,
}: {
  state: CredentialState;
  /** e.g. "$149.00 · SINGLE USE · ···· 4738" for MINTED_SINGLE_USE. */
  detail?: ReactNode;
  variant?: Variant;
  className?: string;
}) {
  const config = CONFIG[state];
  const Icon = config.icon;

  if (variant === "hero") {
    return (
      <div
        className={cn("flex flex-wrap items-center gap-2.5 rounded-lg px-4 py-3 text-white", config.heroBg, className)}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="font-mono text-sm font-bold tracking-[0.06em]">{config.label}</span>
        {detail && <span className="font-mono text-sm font-medium tabular-nums">· {detail}</span>}
      </div>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.68rem] font-semibold tracking-wide uppercase",
        config.softBg,
        config.text,
        config.border,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {config.label}
      {detail && <span className="font-normal normal-case opacity-90">· {detail}</span>}
    </span>
  );
}
