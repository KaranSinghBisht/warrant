"use client";

import { Receipt } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { getJSON } from "@/components/lib/fetcher";
import type { Purchase } from "@/components/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { LedgerRow } from "@/components/ledger/LedgerRow";
import { ProviderAttestation } from "@/components/ledger/ProviderAttestation";

const COLUMNS: { label: string; align?: "right" }[] = [
  { label: "Time" },
  { label: "Merchant" },
  { label: "Amount", align: "right" },
  { label: "Card" },
  { label: "Auth code" },
  { label: "Status" },
  { label: "" },
];

export function LedgerPageClient() {
  const {
    data: purchases,
    loading,
    error,
    refetch,
  } = usePolling(() => getJSON<Purchase[]>("/api/ledger"), { intervalMs: 2500 });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold lowercase tracking-tight text-warrant-text-primary">Ledger</h2>
        <p className="text-sm text-warrant-text-tertiary">
          Sandbox transactions · Prava-confirmed. Every purchase Accord authorized.
        </p>
      </div>

      <ProviderAttestation />

      {loading && !purchases ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-11 rounded-lg" />
          ))}
        </div>
      ) : error && !purchases ? (
        <ErrorState message={`Couldn't load the ledger: ${error.message}`} onRetry={refetch} />
      ) : !purchases || purchases.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No local purchase rows in this database"
          description="Settled charges from earlier runs are shown above, straight from Prava's mandate record. Local rows land here — with the decision that authorized them and redacted evidence — once a run completes against a healthy sandbox."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-warrant-border">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-warrant-gold-deep bg-warrant-surface-panel">
                  {COLUMNS.map((col) => (
                    <th
                      key={col.label || "expand"}
                      className={`px-4 py-2.5 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-warrant-gold-label uppercase ${col.align === "right" ? "text-right" : "text-left"}`}
                    >
                      {col.label || <span className="sr-only">Expand row</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-warrant-surface-panel">
                {purchases.map((purchase) => (
                  <LedgerRow key={purchase.id} purchase={purchase} />
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-warrant-text-tertiary">
            These are Prava sandbox transactions — no real card network or bank rail is involved. Every row is a
            one-time virtual card minted for the exact authorized amount, never a stored or reusable credential.
          </p>
        </>
      )}
    </div>
  );
}
