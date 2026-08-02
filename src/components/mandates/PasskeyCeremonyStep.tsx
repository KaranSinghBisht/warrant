"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { usePolling } from "@/components/hooks/use-polling";
import { postJSON } from "@/components/lib/fetcher";
import type { ConfirmResult } from "@/components/lib/types";

/** Renders Prava's passkey ceremony in an iframe (plus a new-window fallback) and polls confirm until active. */
export function PasskeyCeremonyStep({
  intentId,
  iframeUrl,
  onActive,
}: {
  intentId: string;
  iframeUrl: string;
  onActive: (mandateId: string | null) => void;
}) {
  const firedRef = useRef(false);
  const { data, error } = usePolling(() => postJSON<ConfirmResult>(`/api/intents/${intentId}/confirm`), {
    intervalMs: 1800,
  });

  // Fires exactly once; the parent swaps this step out on `onActive`, which unmounts
  // this component and naturally stops the poll loop — no local "confirmed" state needed.
  useEffect(() => {
    if (data?.active && !firedRef.current) {
      firedRef.current = true;
      onActive(data.mandateId);
    }
  }, [data, onActive]);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-warrant-blue-border bg-warrant-blue-soft px-3 py-2.5 text-xs text-warrant-text-secondary">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warrant-blue" aria-hidden="true" />
        <p>Approve with your passkey to arm this mandate. No credential can be minted until this ceremony completes.</p>
      </div>

      <div className="overflow-hidden rounded-lg border border-warrant-border-strong bg-black">
        <iframe
          src={iframeUrl}
          title="Passkey approval"
          className="h-105 w-full"
          allow="publickey-credentials-get *; publickey-credentials-create *"
        />
      </div>

      <div className="flex items-center justify-between">
        <a
          href={iframeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-warrant-text-secondary hover:text-warrant-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold rounded"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          Open in a new window
        </a>
        <span className="flex items-center gap-1.5 text-xs text-warrant-text-tertiary">
          <span className="warrant-animate-live-dot h-1.5 w-1.5 rounded-full bg-warrant-blue" aria-hidden="true" />
          Waiting for approval…
        </span>
      </div>
      {error && <p className="text-xs text-warrant-red">{error.message}</p>}
    </div>
  );
}
