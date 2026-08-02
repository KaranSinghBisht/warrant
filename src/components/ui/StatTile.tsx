import type { ReactNode } from "react";
import { cn } from "@/components/lib/cn";

export function StatTile({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  className,
}: {
  label: string;
  value: ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "neutral" | "success" | "warning" | "danger" | "brand";
  className?: string;
}) {
  const iconTone =
    tone === "success"
      ? "text-warrant-emerald bg-warrant-emerald-soft"
      : tone === "warning"
        ? "text-warrant-amber bg-warrant-amber-soft"
        : tone === "danger"
          ? "text-warrant-red bg-warrant-red-soft"
          : tone === "brand"
            ? "text-warrant-gold bg-warrant-gold-soft"
            : "text-warrant-text-secondary bg-warrant-surface-overlay";

  return (
    <div className={cn("rounded-xl border border-warrant-border bg-warrant-surface-panel p-5", className)}>
      <div className="flex items-center gap-3">
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", iconTone)}>
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <p className="text-sm text-warrant-text-tertiary">{label}</p>
      </div>
      <p className="mt-4 font-mono text-2xl font-medium tracking-tight text-warrant-text-primary tabular-nums">
        {value}
      </p>
    </div>
  );
}
