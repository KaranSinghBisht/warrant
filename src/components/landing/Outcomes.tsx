import { CONTAINER_CLASS } from "./container";
import { cn } from "@/components/lib/cn";

type Tone = "cleared" | "amber" | "red";

const TONE_TAG: Record<Tone, string> = {
  cleared: "text-warrant-cleared",
  amber: "text-warrant-amber-deep",
  red: "text-warrant-red-deep",
};

const OUTCOMES: { tag: string; verb: string; body: string; tone: Tone }[] = [
  {
    tag: "01 · MATCH",
    verb: "issue a one-time card",
    body: "Cart matches the mandate. Prava mints a credential capped to the exact total.",
    tone: "cleared",
  },
  {
    tag: "02 · UNCERTAIN",
    verb: "ask the human",
    body: "Ambiguous call. It goes to the inbox instead of an automatic yes or no.",
    tone: "amber",
  },
  {
    tag: "03 · MISMATCH",
    verb: "no credential exists",
    body: "Cart doesn't match. Nothing is minted — there's no card to misuse.",
    tone: "red",
  },
];

/** Every quote resolves to exactly one of these three outcomes — the facts
 *  strip right under the hero, on paper. Deliberately not scroll-animated:
 *  this is the core mental model and needs to be instantly legible. */
export function Outcomes() {
  return (
    <section className="py-14 md:py-16">
      <div className={CONTAINER_CLASS}>
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-warrant-mute">
          Every purchase resolves one of three ways
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {OUTCOMES.map((outcome) => (
            <div
              key={outcome.tag}
              className="rounded-2xl border border-warrant-line bg-warrant-card p-5"
            >
              <p className={cn("font-mono text-[10px] uppercase tracking-[0.24em]", TONE_TAG[outcome.tone])}>
                {outcome.tag}
              </p>
              <p className="mt-2 text-lg font-semibold text-warrant-ink">→ {outcome.verb}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-warrant-ink-soft">{outcome.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 max-w-[65ch] text-sm text-warrant-mute">
          Most carts match. The point isn&apos;t blocking everything — it&apos;s paying the right one, narrowly.
        </p>
      </div>
    </section>
  );
}
