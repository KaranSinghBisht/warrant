"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/console/nav-items";

function useClock(): string {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // Defer the first tick out of the effect body so we never setState synchronously
    // during commit (which would cascade a re-render).
    const id = setInterval(() => setNow(new Date()), 1000);
    const first = setTimeout(() => setNow(new Date()), 0);
    return () => {
      clearInterval(id);
      clearTimeout(first);
    };
  }, []);
  // Renders empty on the server and on first client paint (no `now` yet) so hydration
  // matches, then fills in once mounted — a clock can never be server-rendered correctly.
  if (!now) return "";
  return now.toLocaleTimeString("en-US", { hour12: false, timeZone: "UTC" });
}

/** Section title derived from the route, a live UTC clock, and a live pulse — reinforcing "the console is watching." */
export function ConsoleTopBar() {
  const pathname = usePathname();
  const current = NAV_ITEMS.find((item) => isNavActive(pathname, item.href)) ?? NAV_ITEMS[0];
  const clock = useClock();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-warrant-border bg-warrant-surface-base/85 px-6 backdrop-blur">
      <div className="flex items-baseline gap-3">
        <h1 className="font-display text-lg font-bold lowercase tracking-tight text-warrant-text-primary">
          {current.label}
        </h1>
        <p className="font-mono text-[0.68rem] tracking-[0.14em] text-warrant-gold-label uppercase">{current.description}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden font-mono text-xs tabular-nums text-warrant-text-tertiary sm:inline" suppressHydrationWarning>
          {clock} UTC
        </span>
        <div className="flex items-center gap-2 rounded-full border border-warrant-border-strong bg-warrant-surface-panel px-3 py-1.5">
          <span className="warrant-animate-live-dot h-1.5 w-1.5 rounded-full bg-warrant-gold" aria-hidden="true" />
          <span className="font-mono text-[0.68rem] font-medium tracking-[0.1em] text-warrant-gold uppercase">Live</span>
        </div>
      </div>
    </header>
  );
}
