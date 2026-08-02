"use client";

/* ─────────────────────────────────────────────────────────
 * OVERVIEW STORYBOARD
 *
 * Static shell (sidebar, topbar, right live rail) never re-animates — see ConsoleLayout.
 * The Attack Replay launcher is the primary interaction (reach any outcome in one click),
 * so it leads the page full-width; mandates are supporting context below it.
 *
 *    0ms   blank — page content not yet visible
 *  100ms   hero line fades in + slides down
 *  250ms   mobile-only stat row fades up (xl+ relies on the persistent rail instead)
 *  400ms   attack replay launcher fades up, full width
 *  550ms   active mandates fade up
 *  700ms   mobile-only activity feed fades up (rows stagger themselves)
 * ───────────────────────────────────────────────────────── */

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Intent } from "@/components/lib/types";
import { StatsRow } from "@/components/overview/StatsRow";
import { ActivityFeed } from "@/components/overview/ActivityFeed";
import { RunAgentPanel } from "@/components/overview/RunAgentPanel";
import { MandateGrid } from "@/components/mandates/MandateGrid";
import { Card, CardHeader, CardTitle, CardBody } from "@/components/ui/Card";

const TIMING = { header: 100, stats: 250, launcher: 400, mandates: 550, feed: 700 };
const SECTION_SPRING = { type: "spring" as const, stiffness: 350, damping: 28 };

export function OverviewDashboard() {
  const [stage, setStage] = useState(0);
  const {
    data: intents,
    loading,
    error,
    refetch,
  } = usePolling(() => getJSON<Intent[]>("/api/intents"), { intervalMs: 2500 });

  useEffect(() => {
    const timers = [
      setTimeout(() => setStage(1), TIMING.header),
      setTimeout(() => setStage(2), TIMING.stats),
      setTimeout(() => setStage(3), TIMING.launcher),
      setTimeout(() => setStage(4), TIMING.mandates),
      setTimeout(() => setStage(5), TIMING.feed),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const activeIntents = (intents ?? []).filter((i) => i.status === "active");

  return (
    <div className="space-y-6 pb-12">
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: stage >= 1 ? 1 : 0, y: stage >= 1 ? 0 : -12 }}
        transition={SECTION_SPRING}
      >
        <h2 className="font-display text-2xl font-bold lowercase tracking-tight text-warrant-text-primary">
          no card exists{" "}
          <span className="font-semibold text-warrant-text-tertiary">
            until the cart matches the mandate.
          </span>
        </h2>
      </motion.div>

      {/* xl+ gets the persistent right rail for stats + feed — this mobile/tablet-only
          block keeps the same data reachable below that breakpoint. */}
      <motion.div
        className="xl:hidden"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 2 ? 1 : 0, y: stage >= 2 ? 0 : 16 }}
        transition={SECTION_SPRING}
      >
        <StatsRow />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 3 ? 1 : 0, y: stage >= 3 ? 0 : 16 }}
        transition={SECTION_SPRING}
      >
        <RunAgentPanel intents={intents} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 4 ? 1 : 0, y: stage >= 4 ? 0 : 16 }}
        transition={SECTION_SPRING}
        className="space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-warrant-text-primary">Active mandates</h3>
          <Link
            href="/console/mandates"
            className="flex items-center gap-1 text-xs text-warrant-text-secondary hover:text-warrant-text-primary"
          >
            View all <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
        <div className="max-w-2xl">
          <MandateGrid
            intents={activeIntents}
            loading={loading}
            error={error}
            onRetry={refetch}
            layout="stack"
            emptyTitle="No active mandates"
            emptyDescription="Arm a mandate to start authorizing agent purchases."
            emptyAction={
              <Link href="/console/mandates" className="text-xs font-medium text-warrant-gold hover:underline">
                Go to Mandates →
              </Link>
            }
          />
        </div>
      </motion.div>

      <motion.div
        className="xl:hidden"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 5 ? 1 : 0, y: stage >= 5 ? 0 : 16 }}
        transition={SECTION_SPRING}
      >
        <Card>
          <CardHeader>
            <CardTitle>Live activity</CardTitle>
          </CardHeader>
          <CardBody>
            <ActivityFeed />
          </CardBody>
        </Card>
      </motion.div>
    </div>
  );
}
