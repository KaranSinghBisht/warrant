"use client";

import { motion } from "framer-motion";
import { Activity } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { WarrantEvent } from "@/components/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRow } from "@/components/ui/Skeleton";
import { FeedEventRow } from "@/components/overview/FeedEventRow";

// Existing rows never re-stagger on refetch (same key = no replay); only genuinely
// new rows animate in, capped so a big first load doesn't drag out.
const STAGGER = 0.03;
const MAX_STAGGER_INDEX = 10;

export function ActivityFeed() {
  const {
    data: events,
    loading,
    error,
    refetch,
  } = usePolling(() => getJSON<WarrantEvent[]>("/api/feed"), { intervalMs: 2000 });

  if (loading && !events) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    );
  }

  if (error && !events) {
    return <ErrorState message={`Couldn't load the activity feed: ${error.message}`} onRetry={refetch} />;
  }

  if (!events || events.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No activity yet"
        description="Arm a mandate and run the agent to see live steps, verdicts, and charges here."
      />
    );
  }

  return (
    <div className="max-h-125 overflow-y-auto">
      {events.map((event, i) => (
        <motion.div
          key={event.id}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 28, delay: Math.min(i, MAX_STAGGER_INDEX) * STAGGER }}
        >
          <FeedEventRow event={event} />
        </motion.div>
      ))}
    </div>
  );
}
