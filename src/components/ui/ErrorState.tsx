import { TriangleAlert } from "lucide-react";
import { cn } from "@/components/lib/cn";
import { Button } from "@/components/ui/Button";

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-warrant-red-border bg-warrant-red-soft px-6 py-10 text-center",
        className,
      )}
    >
      <TriangleAlert className="h-5 w-5 text-warrant-red" aria-hidden="true" />
      <p className="max-w-sm text-sm text-warrant-text-secondary">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
