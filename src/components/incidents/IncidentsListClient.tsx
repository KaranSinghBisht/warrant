"use client";

import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Incident } from "@/components/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRow } from "@/components/ui/Skeleton";
import { IncidentListRow } from "@/components/incidents/IncidentListRow";

const MAX_STAGGER_INDEX = 10;

export function IncidentsListClient() {
  const {
    data: incidents,
    loading,
    error,
    refetch,
  } = usePolling(() => getJSON<Incident[]>("/api/incidents"), { intervalMs: 3000 });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold lowercase tracking-tight text-warrant-text-primary">Incidents</h2>
        <p className="text-sm text-warrant-text-tertiary">
          Every attack Accord caught before a credential could be minted.
        </p>
      </div>

      {loading && !incidents ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : error && !incidents ? (
        <ErrorState message={`Couldn't load incidents: ${error.message}`} onRetry={refetch} />
      ) : !incidents || incidents.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No attacks blocked yet"
          description="Accord is watching every cart against every mandate. Blocked attempts will show up here with full forensic detail."
        />
      ) : (
        <div className="space-y-2">
          {incidents.map((incident, i) => (
            <motion.div
              key={incident.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28, delay: Math.min(i, MAX_STAGGER_INDEX) * 0.04 }}
            >
              <IncidentListRow incident={incident} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
