"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WarrantMark } from "@/components/ui/WarrantMark";
import { cn } from "@/components/lib/cn";

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#the-attack", label: "The attack" },
  { href: "/replay", label: "Verified run" },
];

/** Dark chrome at every scroll position: transparent over the veil hero,
 *  night glass once the paper sections slide underneath. Wordmark + mono
 *  uppercase links in the zink language; the console chip is the one CTA. */
export function Nav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ease-out",
        scrolled
          ? "border-warrant-cream/10 bg-warrant-surface-base/85 backdrop-blur-md"
          : "border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 md:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-sm font-display text-xl font-bold tracking-tight text-warrant-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-base"
        >
          <WarrantMark className="h-5 w-5 text-warrant-cream" />
          accord<span className="-ml-2 text-warrant-gold">.</span>
        </Link>

        <nav
          className="flex items-center gap-6 font-mono text-[11px] uppercase tracking-[0.24em] text-warrant-cream/60"
          aria-label="Primary"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hidden min-h-10 items-center rounded-sm transition-colors hover:text-warrant-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold sm:inline-flex"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/console"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-warrant-cream/25 px-3 py-1.5 text-warrant-cream/80 transition-colors hover:border-warrant-gold hover:text-warrant-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold"
          >
            Console <span aria-hidden>→</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
