/** The Accord mark — an abstract gate: two posts, and the one purchase
 *  that's allowed through between them. Bars inherit currentColor so the
 *  mark works on night (cream) and paper (ink); the dot is always gold,
 *  echoing the wordmark's gold period. Pure inline SVG, no icon deps. */
export function WarrantMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="3" width="4" height="18" rx="2" fill="currentColor" />
      <rect x="16.5" y="3" width="4" height="18" rx="2" fill="currentColor" />
      <circle cx="12" cy="12" r="3.2" fill="var(--warrant-gold, #f4b728)" />
    </svg>
  );
}
