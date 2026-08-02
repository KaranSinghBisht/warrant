import { Reveal } from "./Reveal";
import { BracketTag } from "./BracketTag";
import { CONTAINER_CLASS } from "./container";
import { cn } from "@/components/lib/cn";
import { AsciiMint } from "@/components/ascii/AsciiMint";

type Tone = "neutral" | "gold" | "cleared" | "amber" | "red";

/* Dot chips + label inks tuned for the paper surface. */
const TONE_STYLES: Record<Tone, { dot: string; text: string }> = {
  neutral: { dot: "border-warrant-line bg-warrant-card text-warrant-mute", text: "text-warrant-mute" },
  gold: { dot: "border-warrant-gold-border bg-warrant-gold-soft text-warrant-gold-deep", text: "text-warrant-gold-deep" },
  cleared: { dot: "border-warrant-emerald-border bg-warrant-emerald-soft text-warrant-cleared", text: "text-warrant-cleared" },
  amber: { dot: "border-warrant-amber-border bg-warrant-amber-soft text-warrant-amber-deep", text: "text-warrant-amber-deep" },
  red: { dot: "border-warrant-red-border bg-warrant-red-soft text-warrant-red-deep", text: "text-warrant-red-deep" },
};

const STEPS: { tag: string; title: string; body: string; tone: Tone }[] = [
  {
    tag: "AGENT",
    title: "agent proposes a cart",
    body: "The shopping agent finds the product and builds a cart. It holds no card, no key — no way to pay for anything.",
    tone: "neutral",
  },
  {
    tag: "L1",
    title: "deterministic rules",
    body: "Merchant allow-list, category limits, per-item and total caps — checked in code, not by a model.",
    tone: "gold",
  },
  {
    tag: "L2",
    title: "semantic intent judge",
    body: "An LLM compares the real cart against the mandate's plain-language intent and flags anything that doesn't belong.",
    tone: "gold",
  },
  {
    tag: "L3",
    title: "prava mints the card",
    body: "Only on a match: a one-time Visa credential, capped to the exact total, created for this purchase alone.",
    tone: "gold",
  },
];

const BRANCHES: { tag: string; title: string; body: string; tone: Tone }[] = [
  {
    tag: "INBOX",
    title: "human inbox",
    body: "Ambiguous calls escalate to a person instead of auto-approving or auto-blocking.",
    tone: "amber",
  },
  {
    tag: "KILL SWITCH",
    title: "revoke instantly",
    body: "Kill a mandate anytime — no pending charge survives it.",
    tone: "red",
  },
];

/** The credential lifecycle as a night panel: checks tick, Prava mints, the
 *  one-time card types itself into existence, goes single-use live, is
 *  spent, and dissolves — it exists exactly as long as the checks allow. */
function MintPanel() {
  return (
    <div className="veil overflow-hidden rounded-2xl text-warrant-cream">
      <p className="px-5 pt-4 font-mono text-[10px] uppercase tracking-[0.24em] text-warrant-cream/45">
        Prava · credential lifecycle
      </p>
      <div className="h-72" aria-hidden="true">
        <AsciiMint />
      </div>
      <p className="border-t border-warrant-cream/10 px-5 py-4 text-sm leading-relaxed text-warrant-cream/65">
        Scoped to exactly one purchase. It cannot be reused, and it did not exist until this response came back.
      </p>
    </div>
  );
}

/** The 4-layer sequence as a stepped vertical timeline, paired with a mint
 *  receipt visual (foreshadows the real ones in ProofStrip), the two
 *  non-linear branches (human inbox, kill switch), and the punchline. */
export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 md:py-28">
      <div className={CONTAINER_CLASS}>
        <Reveal>
          <BracketTag label="HOW IT WORKS" parts={["FOUR CHECKS", "ONE CREDENTIAL"]} tone="gold" className="mb-6" />
          <h2 className="max-w-2xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-warrant-ink sm:text-5xl">
            the card is minted <span className="text-warrant-mute">after</span> the checks, not before.
          </h2>
        </Reveal>

        <div className="mt-16 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="relative">
            <div className="absolute left-4 top-2 bottom-2 w-px bg-warrant-line" aria-hidden="true" />
            <ol className="space-y-10">
              {STEPS.map((step, i) => (
                <Reveal key={step.tag} delay={i * 0.08}>
                  <li className="relative flex gap-5">
                    <span
                      className={cn(
                        "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-[0.65rem]",
                        TONE_STYLES[step.tone].dot,
                      )}
                    >
                      {i}
                    </span>
                    <div className="pt-0.5">
                      <p className={cn("font-mono text-[10px] uppercase tracking-[0.24em]", TONE_STYLES[step.tone].text)}>
                        {step.tag}
                      </p>
                      <h3 className="mt-1 text-lg font-semibold text-warrant-ink">{step.title}</h3>
                      <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-warrant-ink-soft">{step.body}</p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>

          <Reveal delay={0.2} className="lg:sticky lg:top-24 lg:self-start">
            <MintPanel />
          </Reveal>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
          {BRANCHES.map((branch) => (
            <div key={branch.tag} className="rounded-2xl border border-warrant-line bg-warrant-card p-5">
              <p className={cn("font-mono text-[10px] uppercase tracking-[0.24em]", TONE_STYLES[branch.tone].text)}>
                {branch.tag}
              </p>
              <h4 className="mt-1 text-sm font-semibold text-warrant-ink">{branch.title}</h4>
              <p className="mt-1.5 text-[14px] leading-relaxed text-warrant-ink-soft">{branch.body}</p>
            </div>
          ))}
        </div>

        <Reveal delay={0.1}>
          <p className="mt-16 max-w-2xl font-display text-2xl font-semibold leading-snug tracking-tight text-warrant-ink sm:text-3xl">
            the credential <span className="text-warrant-gold-deep">does not exist</span> until the check passes.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
