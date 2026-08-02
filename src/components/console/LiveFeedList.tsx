"use client";

import { motion } from "framer-motion";
import { Activity } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import { feedKindVisual } from "@/components/overview/feed-kind";
import { Timestamp } from "@/components/shared/Timestamp";
import type { Tone } from "@/components/lib/status";
import type { WarrantEvent } from "@/components/lib/types";
import { cn } from "@/components/lib/cn";

// Existing rows never re-stagger on refetch (stable key = no replay); only genuinely
// new rows — prepended by the API's newest-first ordering — mount fresh and animate in.
const STAGGER = 0.03;
const MAX_STAGGER_INDEX = 10;

const TAG_TEXT: Record<Tone, string> = {
  neutral: "text-warrant-text-tertiary",
  success: "text-warrant-emerald",
  warning: "text-warrant-amber",
  danger: "text-warrant-red",
  info: "text-warrant-blue",
};

/** The rail's streaming feed: colored mono kind-tag + message + relative time, newest on top. */
export function LiveFeedList() {
  const { data: events, loading } = usePolling(() => getJSON<WarrantEvent[]>("/api/feed"), { intervalMs: 2000 });

  if (loading && !events) {
    return <p className="px-4 py-6 text-center text-xs text-warrant-text-tertiary">Loading feed…</p>;
  }

  if (!events || events.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
        <Activity className="h-4 w-4 text-warrant-text-tertiary" aria-hidden="true" />
        <p className="text-xs text-warrant-text-tertiary">No activity yet. Run the agent to watch it stream here.</p>
      </div>
    );
  }

  return (
    <div>
      {events.map((event, i) => (
        <motion.div
          key={event.id}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 28, delay: Math.min(i, MAX_STAGGER_INDEX) * STAGGER }}
          className="border-b border-warrant-border/60 px-4 py-2.5 last:border-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "font-mono text-[10px] font-semibold tracking-wider uppercase",
                TAG_TEXT[feedKindVisual(event).tone],
              )}
            >
              {event.kind.toUpperCase()}
            </span>
            <Timestamp iso={event.createdAt} className="shrink-0 text-[10px]" />
          </div>
          <p className="mt-1 text-xs leading-snug text-warrant-text-secondary line-clamp-2">{event.message}</p>
        </motion.div>
      ))}
    </div>
  );
}
