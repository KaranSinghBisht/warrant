import { cn } from "@/components/lib/cn";

/** Shimmering placeholder block. Shape it to match the content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("warrant-skeleton rounded-md", className)} aria-hidden="true" />;
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-xl border border-warrant-border bg-warrant-surface-panel p-5", className)}>
      <div className="flex items-start justify-between gap-4">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="mt-3 h-3 w-4/5" />
      <Skeleton className="mt-6 h-2 w-full rounded-full" />
      <div className="mt-2 flex justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}

export function SkeletonRow({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-4 rounded-lg border border-warrant-border bg-warrant-surface-panel px-4 py-3", className)}>
      <Skeleton className="h-3 w-16 shrink-0" />
      <Skeleton className="h-3 flex-1" />
      <Skeleton className="h-3 w-20 shrink-0" />
      <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
    </div>
  );
}
