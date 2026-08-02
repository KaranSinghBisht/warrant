import type { ReactNode } from "react";
import { cn } from "@/components/lib/cn";

type Tone = "neutral" | "success" | "warning" | "danger" | "brand";

const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-warrant-text-primary",
  success: "text-warrant-emerald",
  warning: "text-warrant-amber",
  danger: "text-warrant-red",
  // Brand, not a verdict — for the one tile with no status of its own (authorized spend).
  brand: "text-warrant-gold",
};

/** Dense rail tile for the 2×2 grid: a huge mono number over a tiny uppercase label — no icon, the rail is packed enough already. */
export function RailStatTile({ label, value, tone = "neutral" }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-warrant-surface-raised px-3 py-3",
        tone === "brand" ? "border-warrant-gold-border" : "border-warrant-border",
      )}
    >
      <p className={cn("font-mono text-2xl leading-none font-semibold tabular-nums", TONE_TEXT[tone])}>{value}</p>
      <p className="mt-2 font-mono text-[0.6rem] tracking-[0.12em] text-warrant-text-tertiary uppercase">{label}</p>
    </div>
  );
}
