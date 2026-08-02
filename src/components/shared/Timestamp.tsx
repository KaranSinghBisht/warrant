"use client";

import { useEffect, useState } from "react";
import { absoluteTime, relativeTime } from "@/components/lib/text";
import { cn } from "@/components/lib/cn";

/** Relative time ("3m ago") that keeps advancing, full timestamp available on hover. */
export function Timestamp({ iso, className }: { iso: string; className?: string }) {
  const [, forceTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <time dateTime={iso} title={absoluteTime(iso)} className={cn("font-mono text-warrant-text-tertiary", className)}>
      {relativeTime(iso)}
    </time>
  );
}
