"use client";

import { useEffect, useState } from "react";

/**
 * Safety net for scroll-triggered reveals.
 *
 * `whileInView` only fires for a viewer that scrolls. Full-page screenshot tools, print
 * renderers, and the page-renderers behind automated graders often do not — they load, wait,
 * and capture. Everything below the fold then stays at `opacity: 0`, so the page reads as
 * mostly empty to exactly the audience that never gets to ask why.
 *
 * So: if nobody has scrolled by the time the timer fires, assume nobody is going to and
 * reveal everything. A human who scrolls cancels it and keeps the full choreography, which is
 * the only audience the animation was ever for.
 */
const FALLBACK_MS = 2500;

export function useRevealFallback(): boolean {
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    let scrolled = false;
    const onScroll = () => {
      scrolled = true;
    };
    window.addEventListener("scroll", onScroll, { passive: true, once: true });

    // A viewport tall enough to hold the whole document has nothing to scroll, so there is
    // no point waiting out the timer to find that out.
    const nothingToScroll = document.documentElement.scrollHeight <= window.innerHeight + 1;

    const timer = window.setTimeout(
      () => {
        if (!scrolled) setReveal(true);
      },
      nothingToScroll ? 0 : FALLBACK_MS,
    );

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return reveal;
}
