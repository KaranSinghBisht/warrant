"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/components/lib/cn";

const COPY_FEEDBACK_MS = 1500;

/** Pretty-printed, already-redacted evidence JSON with copy-to-clipboard feedback. Reused
 *  by the ledger evidence panel and the shared decision-receipt viewer — both render a
 *  redacted evidence record, just with different headings. */
export function EvidenceViewer({
  evidence,
  title = "Raw evidence [ redacted · Prava sandbox ]",
}: {
  evidence: Record<string, unknown> | null;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const json = JSON.stringify(evidence ?? {}, null, 2);

  async function copy() {
    await navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
  }

  return (
    <div className="relative rounded-lg border border-warrant-border-strong bg-black/40">
      <div className="flex items-center justify-between border-b border-warrant-border-strong px-4 py-2">
        <span className="font-mono text-[0.65rem] tracking-[0.1em] text-warrant-gold-label uppercase">{title}</span>
        <button
          type="button"
          onClick={copy}
          className={cn(
            "flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold",
            copied
              ? "border-warrant-emerald-border bg-warrant-emerald-soft text-warrant-emerald"
              : "border-warrant-border-strong bg-warrant-surface-overlay text-warrant-text-tertiary hover:text-warrant-text-primary",
          )}
        >
          {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed text-warrant-text-secondary">{json}</pre>
    </div>
  );
}
