"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Intent } from "@/components/lib/types";
import { Button } from "@/components/ui/Button";
import { MandateGrid } from "@/components/mandates/MandateGrid";
import { NewMandateModal } from "@/components/mandates/NewMandateModal";

export function MandatesPageClient() {
  const [modalOpen, setModalOpen] = useState(false);
  const {
    data: intents,
    loading,
    error,
    refetch,
  } = usePolling(() => getJSON<Intent[]>("/api/intents"), { intervalMs: 2500 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold lowercase tracking-tight text-warrant-text-primary">Mandates</h2>
          <p className="text-sm text-warrant-text-tertiary">
            Every permission granted to the shopping agent, in plain language.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)} className="shrink-0 gap-1.5">
          <Plus className="h-4 w-4" aria-hidden="true" />
          New mandate
        </Button>
      </div>

      <MandateGrid
        intents={intents}
        loading={loading}
        error={error}
        onRetry={refetch}
        emptyAction={
          <Button size="sm" onClick={() => setModalOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create your first mandate
          </Button>
        }
      />

      <NewMandateModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={refetch} />
    </div>
  );
}
