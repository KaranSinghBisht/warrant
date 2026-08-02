import { cn } from "@/components/lib/cn";

type Tone = "muted" | "cream" | "gold" | "cleared" | "amber" | "red" | "ember" | "alarm";

/* Paper sections use the deep inks; cream/ember/alarm are for dark veil surfaces. */
const TONE_CLASSES: Record<Tone, string> = {
  muted: "text-warrant-faint",
  cream: "text-warrant-cream/45",
  gold: "text-warrant-gold-deep",
  cleared: "text-warrant-cleared",
  amber: "text-warrant-amber-deep",
  red: "text-warrant-red-deep",
  ember: "text-warrant-gold/75",
  alarm: "text-warrant-red/90",
};

/** Mono "LABEL [ A · B ]" metadata line — the recurring bracket motif used
 *  in the hero corner block and as a cap tag on every section below it. */
export function BracketTag({
  label,
  parts,
  tone = "muted",
  className,
}: {
  label: string;
  parts: string[];
  tone?: Tone;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "font-mono text-[10px] uppercase tracking-[0.24em]",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {label} <span className="opacity-50">[</span> {parts.join(" · ")}{" "}
      <span className="opacity-50">]</span>
    </p>
  );
}
