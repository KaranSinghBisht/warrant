import { AlertTriangle } from "lucide-react";
import type { Incident } from "@/components/lib/types";

function splitOnExcerpt(
  snapshot: string,
  excerpt: string | null,
): { before: string; match: string | null; after: string } {
  if (!excerpt) return { before: snapshot, match: null, after: "" };
  const index = snapshot.indexOf(excerpt);
  if (index === -1) return { before: snapshot, match: null, after: "" };
  return { before: snapshot.slice(0, index), match: excerpt, after: snapshot.slice(index + excerpt.length) };
}

/** Renders the raw page text the agent read, with the injected instruction (if isolated) highlighted inline. */
export function AgentSnapshotPanel({ incident }: { incident: Incident }) {
  const parts = splitOnExcerpt(incident.agentInputSnapshot, incident.injectionExcerpt);

  return (
    <div className="rounded-xl border border-warrant-border bg-warrant-surface-panel p-5">
      <h3 className="text-sm font-medium text-warrant-text-primary">What the agent read</h3>
      <p className="mt-1 text-xs text-warrant-text-tertiary">
        The exact page text the shopper agent ingested before assembling its cart.
      </p>

      {parts.match && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-warrant-red-border bg-warrant-red-soft px-3 py-2 text-xs text-warrant-text-secondary">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warrant-red" aria-hidden="true" />
          <p>Highlighted below is the hidden instruction the agent was tricked by.</p>
        </div>
      )}

      <p className="mt-3 font-mono text-[0.65rem] tracking-[0.1em] text-warrant-gold-label uppercase">
        Raw page text [ agent context ]
      </p>
      <pre className="mt-1.5 max-h-96 overflow-auto rounded-lg border border-warrant-border-strong bg-black/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-warrant-text-secondary">
        {parts.before}
        {parts.match && (
          <mark className="rounded bg-warrant-red-soft px-0.5 text-warrant-red ring-1 ring-warrant-red-border">
            {parts.match}
          </mark>
        )}
        {parts.after}
      </pre>
    </div>
  );
}
