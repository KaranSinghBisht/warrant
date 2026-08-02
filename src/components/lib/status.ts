import type { CaughtBy, DecisionStatus, IntentStatus, RunStatus, Verdict } from "@/components/lib/types";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

export type ToneLabel = { tone: Tone; label: string };

export function intentStatusInfo(status: IntentStatus): ToneLabel {
  switch (status) {
    case "arming":
      return { tone: "info", label: "Arming" };
    case "active":
      return { tone: "success", label: "Active" };
    case "paused":
      return { tone: "warning", label: "Paused" };
    case "consumed":
      return { tone: "neutral", label: "Consumed" };
    case "cancelled":
      return { tone: "neutral", label: "Cancelled" };
    case "expired":
      return { tone: "neutral", label: "Expired" };
  }
}

export function verdictInfo(verdict: Verdict | null): ToneLabel {
  switch (verdict) {
    case "approve":
      return { tone: "success", label: "Approved" };
    case "escalate":
      return { tone: "warning", label: "Escalated" };
    case "block":
      return { tone: "danger", label: "Blocked" };
    default:
      return { tone: "neutral", label: "Pending" };
  }
}

export function decisionStatusInfo(status: DecisionStatus): ToneLabel {
  switch (status) {
    case "pending":
      return { tone: "info", label: "Pending" };
    case "approved":
      return { tone: "success", label: "Approved" };
    case "reserved":
      return { tone: "info", label: "Reserved" };
    case "charge_requested":
      return { tone: "info", label: "Charging" };
    case "credential_issued":
      return { tone: "info", label: "Credential issued" };
    case "checkout_succeeded":
      return { tone: "info", label: "Checkout complete" };
    case "report_pending":
      return { tone: "warning", label: "Report pending" };
    case "reconciliation_required":
      return { tone: "warning", label: "Reconciliation required" };
    case "escalated":
      return { tone: "warning", label: "Escalated" };
    case "blocked":
      return { tone: "danger", label: "Blocked" };
    case "executed":
      return { tone: "success", label: "Executed" };
    case "failed":
      return { tone: "danger", label: "Failed" };
  }
}

export function caughtByInfo(caughtBy: CaughtBy): ToneLabel {
  return caughtBy === "L1" ? { tone: "neutral", label: "L1 · Rules engine" } : { tone: "info", label: "L2 · AI judge" };
}

/** Bracket-metadata form for hero surfaces: "L1 [ RULES · DETERMINISTIC ]" / "L2 [ INTENT JUDGE · SEMANTIC ]". */
export function caughtByBracket(caughtBy: CaughtBy): string {
  return caughtBy === "L1" ? "L1 [ RULES · DETERMINISTIC ]" : "L2 [ INTENT JUDGE · SEMANTIC ]";
}

export function runStatusInfo(status: RunStatus): ToneLabel {
  switch (status) {
    case "running":
      return { tone: "info", label: "Running" };
    case "awaiting_decision":
      return { tone: "warning", label: "Awaiting decision" };
    case "completed":
      return { tone: "success", label: "Completed" };
    case "blocked":
      return { tone: "danger", label: "Blocked" };
    case "failed":
      return { tone: "danger", label: "Failed" };
  }
}
