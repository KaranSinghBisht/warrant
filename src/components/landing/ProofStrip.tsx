import { Reveal } from "./Reveal";
import { BracketTag } from "./BracketTag";
import { CONTAINER_CLASS } from "./container";
import { cn } from "@/components/lib/cn";
import attestation from "@/../evidence/prava-mandate-attestation.json";

type Tone = "cleared" | "red" | "neutral";

/**
 * Every line below is either read from the committed provider attestation
 * (`evidence/prava-mandate-attestation.json`, captured straight from Prava's mandate
 * endpoint) or is a statement about our own code that the linked test proves. Nothing here
 * is illustrative — if a number cannot be traced to one of those two places, it does not
 * belong in this component.
 */
const settled = attestation.settledCharges;

const RECEIPTS: { text: string; tone: Tone }[] = [
  {
    text: `${attestation.settledChargeCount} settled charges · ${attestation.currency} ${attestation.spent} through mandate ${attestation.mandateId.slice(0, 12)}…`,
    tone: "cleared",
  },
  ...settled.slice(0, 2).map((charge) => ({
    text: `${charge.transactionId} · $${charge.amount} · completed`,
    tone: "cleared" as Tone,
  })),
  { text: `remaining on mandate · $${attestation.remaining} of $${attestation.approvedAmount}`, tone: "neutral" },
  { text: "blocked carts: zero charge requests reached Prava", tone: "red" },
];

const TONE_BAR: Record<Tone, string> = {
  cleared: "bg-warrant-cleared",
  red: "bg-warrant-red-deep",
  neutral: "bg-warrant-mute",
};

const BOUNDARY = [
  {
    label: "PRAVA SANDBOX",
    detail: "REAL",
    body: "Mandate creation, one-time credential issuance, refusals, pause.",
  },
  {
    label: "ACCORD",
    detail: "ENFORCEMENT",
    body: "Quote binding, rules, intent judge.",
  },
  {
    label: "AURORA",
    detail: "RED-TEAM HARNESS + SIMULATED ACQUIRING",
    body: "Demo storefront built to red-team the firewall. No real payment network involved.",
  },
];

/** Trust-boundary block, then real receipts from Prava sandbox runs — in
 *  that order, so the reader knows what's real before seeing the numbers. */
export function ProofStrip() {
  return (
    <section className="py-20 md:py-28">
      <div className={CONTAINER_CLASS}>
        <Reveal>
          <BracketTag
            label="PROOF"
            parts={["PRAVA SANDBOX", `ATTESTED ${attestation.capturedAt.slice(0, 10)}`]}
            tone="gold"
            className="mb-6"
          />
          <div className="grid gap-4 sm:grid-cols-3">
            {BOUNDARY.map((item) => (
              <div key={item.label} className="rounded-2xl border border-warrant-line bg-warrant-card p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-warrant-gold-deep">
                  {item.label} <span className="text-warrant-faint">·</span>{" "}
                  <span className="text-warrant-mute">{item.detail}</span>
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-warrant-ink-soft">{item.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-[68ch] text-sm text-warrant-mute">
            Accord&apos;s claim is proven at the credential-issuance boundary: a blocked cart never triggers a Prava
            charge request. The transaction IDs below come from Prava&apos;s own mandate record, not from our
            database —{" "}
            <a href="/replay" className="text-warrant-gold-deep underline underline-offset-2">
              read the full attestation and replay a refused cart
            </a>
            . No credential is required to check it.
          </p>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="mt-8 flex flex-wrap gap-3">
            {RECEIPTS.map((receipt) => (
              <div
                key={receipt.text}
                className="relative overflow-hidden rounded-md border border-warrant-line bg-warrant-card py-3 pl-5 pr-4 font-mono text-xs text-warrant-ink-soft"
              >
                <span className={cn("absolute inset-y-0 left-0 w-0.5", TONE_BAR[receipt.tone])} aria-hidden="true" />
                {receipt.text}
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
