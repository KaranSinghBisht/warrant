import type { ReactNode } from "react";
import { cn } from "@/components/lib/cn";
import type { Tone } from "@/components/lib/status";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-warrant-surface-overlay text-warrant-text-secondary border-warrant-border-strong",
  success: "bg-warrant-emerald-soft text-warrant-emerald border-warrant-emerald-border",
  warning: "bg-warrant-amber-soft text-warrant-amber border-warrant-amber-border",
  danger: "bg-warrant-red-soft text-warrant-red border-warrant-red-border",
  info: "bg-warrant-blue-soft text-warrant-blue border-warrant-blue-border",
};

export function Badge({
  tone = "neutral",
  children,
  className,
  dot = false,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  /** Show a small status dot before the label (used for "live" pulsing states). */
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}
