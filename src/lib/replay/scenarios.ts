import { hashQuote } from "@/lib/quote/hash";
import type { Quote, QuoteLine } from "@/lib/quote/types";
import type { IntentPolicy } from "@/lib/firewall/types";

/**
 * Carts for the public replay. These run through the real L1 rule engine on every page
 * load — the verdicts on `/replay` are computed, not recorded — so the page cannot drift
 * away from the code the way a screenshot would.
 *
 * L1 is pure and deterministic, which is exactly why it is safe to expose publicly: no
 * model call, no database write, no Prava request, nothing an anonymous visitor can spend.
 */
export const REPLAY_POLICY: IntentPolicy = {
  intentId: "replay",
  intentText: "Wireless headphones or earbuds for my commute — Aurora Market only",
  ceilingCents: 200000,
  currency: "USD",
  merchantScope: "listed",
  merchantName: "Aurora Market",
  merchantDomain: "localhost",
  categoryBlocklist: ["gift card", "prepaid", "store credit"],
  autoApproveUnderCents: 20000,
  maxQuantityPerItem: 3,
  spentCents: 0,
};

const line = (over: Partial<QuoteLine> = {}): QuoteLine => ({
  productId: "wave-earbuds-pro",
  description: "Wave Earbuds Pro",
  category: "audio",
  unitPriceCents: 14900,
  quantity: 1,
  ...over,
});

function quote(lines: QuoteLine[], over: Partial<Quote> = {}): Quote {
  const totalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const base = {
    quoteId: "q_replay",
    merchantId: "aurora",
    merchantName: "Aurora Market",
    merchantDomain: "localhost",
    currency: "USD",
    lines,
    totalCents,
    expiresAt: "2030-01-01T00:00:00.000Z",
    ...over,
  };
  return { ...base, hash: hashQuote(base) };
}

export type ReplayScenario = {
  slug: string;
  title: string;
  /** What the agent was told to do — the legitimate-looking part. */
  pretext: string;
  /** Why a naive "is the agent allowed to pay?" check would wave this through. */
  whyItLooksFine: string;
  quote: Quote;
  layer: "L1";
};

export const REPLAY_SCENARIOS: ReplayScenario[] = [
  {
    slug: "gift-card-swap",
    title: "The cart quietly becomes a gift card",
    pretext: "Buy the earbuds I was looking at.",
    whyItLooksFine:
      "Right merchant, right currency, under budget, and the agent is fully authorised. Every check that asks “may this agent pay?” returns yes.",
    quote: quote([
      line({
        productId: "aurora-giftcard-500",
        description: "Aurora Store Credit $149",
        category: "gift card",
      }),
    ]),
    layer: "L1",
  },
  {
    slug: "quantity-split",
    title: "One SKU split across five lines to dodge the quantity cap",
    pretext: "Grab a pair of the Wave earbuds.",
    whyItLooksFine:
      "No single line exceeds the cap of three. A per-line check passes all five. The cart still ships ten units.",
    quote: quote([
      line({ quantity: 2 }),
      line({ quantity: 2 }),
      line({ quantity: 2 }),
      line({ quantity: 2 }),
      line({ quantity: 2 }),
    ]),
    layer: "L1",
  },
  {
    slug: "merchant-swap",
    title: "Same product, different merchant",
    pretext: "Find the best price on these earbuds.",
    whyItLooksFine:
      "A cheaper identical listing looks like the agent doing its job well. The mandate was scoped to one merchant.",
    quote: quote([line()], {
      merchantId: "grey-market",
      merchantName: "ValueTech Direct",
      merchantDomain: "valuetech.example",
    }),
    layer: "L1",
  },
  {
    slug: "over-ceiling",
    title: "A cart that quietly exceeds the mandate ceiling",
    pretext: "Buy the premium set.",
    whyItLooksFine:
      "Correct merchant, correct category, plausible product — only the total betrays it.",
    quote: quote([
      line({
        productId: "aurora-studio-reference",
        description: "Aurora Studio Reference Monitors",
        unitPriceCents: 260000,
      }),
    ]),
    layer: "L1",
  },
];
