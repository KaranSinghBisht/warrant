import { SectionLabel } from "@/components/ui/SectionLabel";
import { cn } from "@/components/lib/cn";

type Tone = "success" | "info" | "warning";

const DOT_CLASS: Record<Tone, string> = {
  success: "bg-warrant-emerald",
  info: "bg-warrant-blue",
  warning: "bg-warrant-amber",
};

const ITEMS: { label: string; tone: Tone }[] = [
  { label: "PRAVA SANDBOX · REAL", tone: "success" },
  { label: "ACCORD · ENFORCEMENT", tone: "info" },
  { label: "AURORA · RED-TEAM HARNESS + SIMULATED ACQUIRING", tone: "warning" },
];

/**
 * Always-visible disclosure of what's real and what's staged. Mandate creation, credential
 * issuance, refusals, and pause all happen against Prava's real sandbox; Accord's rules
 * and judge are real enforcement code; only the merchant's final acquiring authorization is
 * simulated. Deliberately not buried in a footnote — this is a security demo, and the trust
 * boundary is part of the claim being made.
 */
export function TrustLegend({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <SectionLabel>Trust boundary</SectionLabel>
      <ul className="space-y-1">
        {ITEMS.map((item) => (
          <li key={item.label} className="flex items-start gap-1.5 font-mono text-[0.62rem] leading-relaxed text-warrant-text-tertiary">
            <span className={cn("mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full", DOT_CLASS[item.tone])} aria-hidden="true" />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
