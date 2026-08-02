"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { postJSON } from "@/components/lib/fetcher";
import type { ControlResult } from "@/components/lib/types";
import { Button } from "@/components/ui/Button";

/** Pause is the kill switch — consequential, so it asks for a second click before firing. Resume is safe, no confirm. */
export function KillSwitchButton({
  intentId,
  status,
  onChanged,
}: {
  intentId: string;
  status: "active" | "paused";
  onChanged: (status: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  async function fire() {
    setLoading(true);
    setError(null);
    try {
      const action = status === "active" ? "pause" : "resume";
      const result = await postJSON<ControlResult>(`/api/intents/${intentId}/${action}`);
      onChanged(result.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setLoading(false);
      setConfirming(false);
    }
  }

  function requestPause() {
    setConfirming(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setConfirming(false), 3000);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {status === "paused" ? (
        <Button variant="secondary" size="sm" loading={loading} onClick={fire} className="gap-1.5">
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Resume
        </Button>
      ) : confirming ? (
        <Button variant="destructive" size="sm" loading={loading} onClick={fire} autoFocus>
          Confirm pause?
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={requestPause} className="gap-1.5">
          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          Kill switch
        </Button>
      )}
      {error && <p className="text-xs text-warrant-red">{error}</p>}
    </div>
  );
}
