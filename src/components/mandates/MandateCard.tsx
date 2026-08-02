"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { KeyRound } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Timestamp } from "@/components/shared/Timestamp";
import { BudgetEnvelope } from "@/components/shared/BudgetEnvelope";
import { KillSwitchButton } from "@/components/mandates/KillSwitchButton";
import { buildPermissionChips } from "@/components/mandates/permissions";
import { intentStatusInfo } from "@/components/lib/status";
import { truncateMiddle } from "@/components/lib/text";
import type { Intent, IntentStatus } from "@/components/lib/types";

export function MandateCard({ intent, index = 0 }: { intent: Intent; index?: number }) {
  const [status, setStatus] = useState<IntentStatus>(intent.status);
  const { tone, label } = intentStatusInfo(status);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 280, damping: 26, delay: index * 0.08 }}
    >
      <Card className={status === "active" ? "warrant-glow-emerald p-5" : "p-5"}>
        <div className="flex items-start justify-between gap-4">
          <p
            className="line-clamp-2 text-[15px] leading-snug font-medium text-warrant-text-primary"
            title={intent.intentText}
          >
            {intent.intentText}
          </p>
          <Badge tone={tone} dot={status === "active"} className="shrink-0 font-mono tracking-wide uppercase">
            {label}
          </Badge>
        </div>

        <ul className="mt-3 flex flex-wrap gap-1.5">
          {buildPermissionChips(intent).map((chip) => (
            <li
              key={chip}
              className="rounded-md border border-warrant-border-strong bg-warrant-surface-overlay px-2 py-1 font-mono text-[0.65rem] tracking-wide text-warrant-text-secondary"
            >
              {chip}
            </li>
          ))}
        </ul>

        <BudgetEnvelope
          spentCents={intent.spentCents}
          ceilingCents={intent.ceilingCents}
          currency={intent.currency}
          className="mt-4"
        />

        <div className="mt-4 flex items-end justify-between gap-3 border-t border-warrant-border pt-3">
          <div className="space-y-0.5 text-xs text-warrant-text-tertiary">
            {intent.pravaMandateId && (
              <p className="flex items-center gap-1 font-mono">
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                {truncateMiddle(intent.pravaMandateId, 8, 4)}
              </p>
            )}
            <Timestamp iso={intent.createdAt} />
          </div>
          {(status === "active" || status === "paused") && (
            <KillSwitchButton intentId={intent.id} status={status} onChanged={(s) => setStatus(s as IntentStatus)} />
          )}
          {status === "arming" && <span className="text-xs text-warrant-blue">Awaiting passkey…</span>}
        </div>
      </Card>
    </motion.div>
  );
}
