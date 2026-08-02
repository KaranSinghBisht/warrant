import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { MandateCard } from "@/components/mandates/MandateCard";
import type { Intent } from "@/components/lib/types";

export function MandateGrid({
  intents,
  loading,
  error,
  onRetry,
  layout = "grid",
  emptyTitle = "No mandates yet",
  emptyDescription = "Create a mandate to start authorizing agent purchases.",
  emptyAction,
}: {
  intents: Intent[] | null;
  loading: boolean;
  error: Error | null;
  onRetry?: () => void;
  /** "grid" = multi-column (mandates page). "stack" = single column, for the
   *  overview where one active mandate should read as a full, comfortable card. */
  layout?: "grid" | "stack";
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}) {
  const gridClass = layout === "stack" ? "grid gap-4" : "grid gap-4 sm:grid-cols-2 2xl:grid-cols-3";

  if (loading && !intents) {
    return (
      <div className={gridClass}>
        {Array.from({ length: layout === "stack" ? 1 : 3 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (error && !intents) {
    return <ErrorState message={`Couldn't load mandates: ${error.message}`} onRetry={onRetry} />;
  }

  if (!intents || intents.length === 0) {
    return <EmptyState icon={ShieldCheck} title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className={gridClass}>
      {intents.map((intent, i) => (
        <MandateCard key={intent.id} intent={intent} index={i} />
      ))}
    </div>
  );
}
