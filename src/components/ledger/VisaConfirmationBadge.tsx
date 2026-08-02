import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

/**
 * Reports what PRAVA's own reporting step said — a narrower, separate fact from whether a
 * credential exists at all (see CredentialStateChip for that). Copy discipline: this is a
 * sandbox report acceptance, never a claim about real-world card network settlement —
 * always "REPORT ACCEPTED/DECLINED · PRAVA SANDBOX", never "SUCCESS", "settled", or "Visa
 * authorized".
 */
export function VisaConfirmationBadge({
  visaConfirmation,
  reportState,
}: {
  visaConfirmation: string | null;
  reportState: string | null;
}) {
  if (visaConfirmation === "SUCCESS") {
    return (
      <Badge tone="success" className="gap-1 font-mono tracking-wide uppercase">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Report accepted · Prava sandbox
      </Badge>
    );
  }
  if (reportState === "failed") {
    return (
      <Badge tone="danger" className="gap-1 font-mono tracking-wide uppercase">
        <XCircle className="h-3 w-3" aria-hidden="true" />
        Report declined · Prava sandbox
      </Badge>
    );
  }
  return (
    <Badge tone="warning" className="gap-1 font-mono tracking-wide uppercase">
      <Clock className="h-3 w-3" aria-hidden="true" />
      {reportState ?? "Pending"} · Prava sandbox
    </Badge>
  );
}
