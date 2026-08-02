import type { ReactNode } from "react";
import { cn } from "@/components/lib/cn";

/** Mono, uppercase, wide-tracking section/column header — the console's one label style.
 *  Muted gold: chrome texture, not a status colour — the content below carries any verdict. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-[0.68rem] font-medium tracking-[0.14em] text-warrant-gold-label uppercase", className)}>
      {children}
    </p>
  );
}
