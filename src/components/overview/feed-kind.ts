import type { ComponentType } from "react";
import { Bot, ShieldCheck, ShieldQuestion, ShieldX, CreditCard, FileText, TriangleAlert, KeyRound, Hand } from "lucide-react";
import type { Tone } from "@/components/lib/status";
import type { WarrantEvent } from "@/components/lib/types";

export type FeedKindVisual = { icon: ComponentType<{ className?: string }>; tone: Tone; label: string };

/** Maps an event to an icon/tone/label. `firewall_verdict` reads `data.verdict` for the exact color. */
export function feedKindVisual(event: WarrantEvent): FeedKindVisual {
  switch (event.kind) {
    case "agent_step":
      return { icon: Bot, tone: "info", label: "Agent" };
    case "firewall_verdict": {
      const verdict = event.data?.verdict;
      if (verdict === "approve") return { icon: ShieldCheck, tone: "success", label: "Firewall · approved" };
      if (verdict === "escalate") return { icon: ShieldQuestion, tone: "warning", label: "Firewall · escalated" };
      if (verdict === "block") return { icon: ShieldX, tone: "danger", label: "Firewall · blocked" };
      return { icon: ShieldCheck, tone: "neutral", label: "Firewall" };
    }
    case "prava_charge":
      return { icon: CreditCard, tone: "success", label: "Prava" };
    case "report":
      return { icon: FileText, tone: "neutral", label: "Report" };
    case "error":
      return { icon: TriangleAlert, tone: "danger", label: "Error" };
    case "arm":
      return { icon: KeyRound, tone: "info", label: "Arm" };
    case "control":
      return { icon: Hand, tone: "warning", label: "Control" };
  }
}
