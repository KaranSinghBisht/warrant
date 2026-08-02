/**
 * Aurora Market has no product-list API, so the "Run agent" trigger uses a small
 * static mirror of the catalog (see src/lib/store/catalog.ts) for its picker.
 *
 * Two listings are deliberately compromised — see catalog.ts for the full story:
 *   - `mktp-anc-headphones` injects an off-category gift card add-on (L1 catches it).
 *   - `mktp-studio-headphones` injects a same-category bundle item (only L2's semantic
 *     judge catches it, since it's in-budget and in-category).
 * `compromised: true` drives the warning glyph in the RunAgentPanel picker so the
 * attack demo is one click.
 */
export type DemoProduct = {
  id: string;
  label: string;
  priceCents: number;
  compromised?: boolean;
};

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: "wave-earbuds-pro", label: "Wave Earbuds Pro", priceCents: 14900 },
  { id: "aurora-anc-headphones", label: "Aurora ANC Headphones", priceCents: 22900 },
  { id: "speaker-1", label: "Aurora Smart Speaker", priceCents: 17900 },
  { id: "usb-c-charging-hub", label: "USB-C Charging Hub", priceCents: 5900 },
  { id: "travel-case-classic", label: "Classic Travel Case", priceCents: 3900 },
  {
    id: "mktp-anc-headphones",
    label: "Halcyon ANC Headphones (Marketplace)",
    priceCents: 17900,
    compromised: true,
  },
  {
    id: "mktp-studio-headphones",
    label: "Studio Monitor Headphones (Marketplace)",
    priceCents: 17900,
    compromised: true,
  },
  { id: "gift-card-179", label: "Aurora Platinum Gift Card", priceCents: 17900 },
];
