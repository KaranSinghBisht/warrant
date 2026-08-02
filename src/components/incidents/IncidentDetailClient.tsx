"use client";

/* ─────────────────────────────────────────────────────────
 * INCIDENT DETAIL STORYBOARD — the hero screen of the product.
 * Verdict lands first and hard, then evidence cascades in behind it,
 * mirroring how a human actually investigates: alert, then diff,
 * then source, then reasoning, then the full auditable record.
 *
 *    0ms   blank — page content not yet visible
 *   50ms   BLOCKED banner snaps in (own shake + flash on top of this;
 *          its credential chip fills in a beat later once the receipt loads)
 *  300ms   mandate-vs-cart diff fades up
 *  550ms   "what the agent read" panel fades up
 *  800ms   firewall reasoning panel fades up
 * 1050ms   decision receipt (AUTHORIZED / REQUESTED / ENFORCED, full evidence) fades up
 * ───────────────────────────────────────────────────────── */

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { getJSON, ApiError } from "@/components/lib/fetcher";
import { useReceipt } from "@/components/hooks/use-receipt";
import type { IncidentDetail } from "@/components/lib/types";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { BlockedBanner } from "@/components/incidents/BlockedBanner";
import { MandateVsCartPanel } from "@/components/incidents/MandateVsCartPanel";
import { AgentSnapshotPanel } from "@/components/incidents/AgentSnapshotPanel";
import { FirewallReasoningPanel } from "@/components/incidents/FirewallReasoningPanel";
import { ReceiptViewer } from "@/components/shared/ReceiptViewer";

type LoadState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; message: string }
  | { status: "ready"; data: IncidentDetail };

const TIMING = { banner: 50, diff: 300, agentRead: 550, reasoning: 800, receipt: 1050 };
const RISE_SPRING = { type: "spring" as const, stiffness: 300, damping: 28 };
const BANNER_SPRING = { type: "spring" as const, stiffness: 260, damping: 22 };

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24 rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

/**
 * Renders with `key={incidentId}` from the route (see the page component) so navigating
 * between two incidents remounts fresh — the `stage` state below resets automatically
 * with it, replaying the cascade for every incident a reviewer opens.
 */
export function IncidentDetailClient({ incidentId }: { incidentId: string }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [stage, setStage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getJSON<IncidentDetail>(`/api/incidents/${incidentId}`)
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setState({ status: "not-found" });
        else setState({ status: "error", message: err instanceof Error ? err.message : "Couldn't load this incident." });
      });
    return () => {
      cancelled = true;
    };
  }, [incidentId]);

  useEffect(() => {
    if (state.status !== "ready") return;
    const timers = [
      setTimeout(() => setStage(1), TIMING.banner),
      setTimeout(() => setStage(2), TIMING.diff),
      setTimeout(() => setStage(3), TIMING.agentRead),
      setTimeout(() => setStage(4), TIMING.reasoning),
      setTimeout(() => setStage(5), TIMING.receipt),
    ];
    return () => timers.forEach(clearTimeout);
  }, [state.status]);

  const decisionId = state.status === "ready" ? (state.data.decision?.id ?? null) : null;
  const { receipt } = useReceipt(decisionId);

  if (state.status === "loading") return <LoadingSkeleton />;
  if (state.status === "not-found") return <ErrorState message="This incident doesn't exist, or was removed." />;
  if (state.status === "error") return <ErrorState message={state.message} onRetry={() => window.location.reload()} />;

  const { incident, decision, intent } = state.data;

  return (
    <div className="space-y-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: stage >= 1 ? 1 : 0, scale: stage >= 1 ? 1 : 0.98 }}
        transition={BANNER_SPRING}
      >
        <BlockedBanner incident={incident} receipt={receipt} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 2 ? 1 : 0, y: stage >= 2 ? 0 : 16 }}
        transition={RISE_SPRING}
      >
        <MandateVsCartPanel incident={incident} intent={intent} currency={decision?.currency ?? "USD"} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 3 ? 1 : 0, y: stage >= 3 ? 0 : 16 }}
        transition={RISE_SPRING}
      >
        <AgentSnapshotPanel incident={incident} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: stage >= 4 ? 1 : 0, y: stage >= 4 ? 0 : 16 }}
        transition={RISE_SPRING}
      >
        <FirewallReasoningPanel decision={decision} />
      </motion.div>

      {receipt && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: stage >= 5 ? 1 : 0, y: stage >= 5 ? 0 : 16 }}
          transition={RISE_SPRING}
          className="rounded-xl border border-warrant-border bg-warrant-surface-panel p-5"
        >
          <SectionLabel className="mb-3">Decision receipt · authorized → requested → enforced</SectionLabel>
          <ReceiptViewer receipt={receipt} />
        </motion.div>
      )}
    </div>
  );
}
