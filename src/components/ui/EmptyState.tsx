import type { ReactNode } from "react";
import { cn } from "@/components/lib/cn";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-warrant-border px-6 py-16 text-center",
        className,
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-warrant-surface-overlay">
        <Icon className="h-5 w-5 text-warrant-text-tertiary" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-warrant-text-primary">{title}</p>
      <p className="max-w-sm text-sm text-warrant-text-tertiary">{description}</p>
      {action}
    </div>
  );
}
