"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Inbox } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Decision } from "@/components/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { InboxCard } from "@/components/inbox/InboxCard";

export function InboxPageClient() {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const {
    data,
    loading,
    error,
    refetch,
  } = usePolling(() => getJSON<Decision[]>("/api/inbox"), { intervalMs: 2000 });

  const items = (data ?? []).filter((d) => !dismissed.has(d.id));

  function handleResolved(id: string) {
    setDismissed((prev) => new Set(prev).add(id));
    refetch();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold lowercase tracking-tight text-warrant-text-primary">Inbox</h2>
        <p className="text-sm text-warrant-text-tertiary">Escalated carts waiting on a human call.</p>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : error && !data ? (
        <ErrorState message={`Couldn't load the inbox: ${error.message}`} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Inbox zero"
          description="Nothing needs your review right now — escalated carts will show up here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <AnimatePresence>
            {items.map((decision, i) => (
              <motion.div
                key={decision.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 280, damping: 26, delay: i * 0.06 }}
              >
                <InboxCard decision={decision} onResolved={handleResolved} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
