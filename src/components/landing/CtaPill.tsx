import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/lib/cn";

type CtaVariant = "solid" | "outline";
type CtaSize = "sm" | "md";

/* Dark-surface CTAs in the zink language: a solid cream slab with night text,
 * or a hairline cream outline. Both live on the veil (hero, closing section). */
const VARIANT_CLASSES: Record<CtaVariant, string> = {
  solid:
    "bg-warrant-cream text-warrant-surface-base transition-opacity hover:opacity-90 focus-visible:ring-warrant-gold",
  outline:
    "border border-warrant-cream/25 text-warrant-cream/85 transition-colors hover:border-warrant-gold hover:text-warrant-cream focus-visible:ring-warrant-gold",
};

const SIZE_CLASSES: Record<CtaSize, string> = {
  sm: "h-9 px-4 text-[13px] gap-1.5",
  md: "h-12 px-5 text-[15px] gap-2",
};

/** Real `<a>` navigation styled as a display-type button — used for every
 *  hero/section CTA on the dark veil surfaces. */
export function CtaPill({
  href,
  variant = "solid",
  size = "md",
  children,
  className,
}: {
  href: string;
  variant?: CtaVariant;
  size?: CtaSize;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center justify-center rounded-xl font-display font-bold",
        "active:scale-[0.97] active:translate-y-px",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-base",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
    >
      {children}
    </Link>
  );
}
