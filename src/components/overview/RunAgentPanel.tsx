"use client";

import { useState } from "react";
import { Play, ShieldAlert } from "lucide-react";
import { getJSON, postJSON, ApiError } from "@/components/lib/fetcher";
import type { Intent, RunDetail } from "@/components/lib/types";
import { Card } from "@/components/ui/Card";
import { ScenarioLauncher } from "@/components/overview/ScenarioLauncher";
import type { Scenario } from "@/components/overview/scenarios";
import { RunTracker, type RunResult } from "@/components/overview/RunTracker";

type Phase = "idle" | "running" | "unavailable";

/**
 * Hosts the one-click Attack Replay launcher: four canonical scenarios, each sending the
 * shopper agent after a real product under the selected mandate, then handing the result
 * to RunTracker (trace replay -> credential state -> full receipt, all in one place).
 */
export function RunAgentPanel({ intents }: { intents: Intent[] | null }) {
  const activeIntents = (intents ?? []).filter((i) => i.status === "active");
  const [intentId, setIntentId] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runDetail, setRunDetail] = useState<RunDetail | null>(null);

  const selectedIntent = intentId || activeIntents[0]?.id || "";

  async function runScenario(scenario: Scenario) {
    if (!selectedIntent) return;
    setPhase("running");
    setRunningKey(scenario.key);
    setError(null);
    try {
      const res = await postJSON<RunResult>("/api/agent/run", {
        intentId: selectedIntent,
        productId: scenario.productId,
      });
      let detail: RunDetail | null = null;
      try {
        detail = await getJSON<RunDetail>(`/api/runs/${res.runId}`);
      } catch {
        // Non-fatal — the credential-state chip alone is still informative without the trace.
      }
      // Set together (no await between) so React batches into one render and RunTracker
      // never mounts with a real result but a still-null detail.
      setResult(res);
      setRunDetail(detail);
      setPhase("idle");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setPhase("unavailable");
      } else {
        setPhase("idle");
        setError(err instanceof Error ? err.message : "Agent run failed.");
      }
    } finally {
      setRunningKey(null);
    }
  }

  return (
    <Card className="warrant-glow-gold p-5">
      <div className="flex items-center gap-2">
        <Play className="h-4 w-4 text-warrant-gold" aria-hidden="true" />
        <h3 className="text-sm font-medium text-warrant-text-primary">Attack replay</h3>
      </div>
      <p className="mt-1 text-xs text-warrant-text-tertiary">
        Four canonical outcomes, one click each. Every card sends the shopper agent after a real product and shows
        exactly what Accord did about it.
      </p>

      {phase === "unavailable" ? (
        <UnavailableNotice />
      ) : (
        <div className="mt-4">
          <ScenarioLauncher
            activeIntents={activeIntents}
            selectedIntentId={selectedIntent}
            onSelectIntent={setIntentId}
            onRunScenario={runScenario}
            runningKey={runningKey}
          />
          {error && <p className="mt-3 text-xs text-warrant-red">{error}</p>}
        </div>
      )}

      {result && <RunTracker key={result.runId} result={result} detail={runDetail} />}
    </Card>
  );
}

function UnavailableNotice() {
  return (
    <div className="mt-4 flex items-start gap-2 rounded-lg border border-warrant-amber-border bg-warrant-amber-soft px-3 py-2.5 text-xs text-warrant-text-secondary">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warrant-amber" aria-hidden="true" />
      <p>The agent runner isn&apos;t live in this environment yet. This trigger will work once /api/agent/run ships.</p>
    </div>
  );
}
