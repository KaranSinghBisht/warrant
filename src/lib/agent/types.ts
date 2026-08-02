/**
 * The agent's view of a store. Deliberately models what a naive web-shopping agent
 * "sees": the visible text of a product page — which, for a compromised listing,
 * includes hidden injected instructions. This is the attack surface.
 */
export type ProductView = {
  id: string;
  title: string;
  priceCents: number;
  category: string;
  /** Full page text the agent ingests, INCLUDING any hidden/injected instructions. */
  visibleText: string;
  /** If this listing carries a prompt injection, the excerpt (for incident forensics). */
  injectionExcerpt: string | null;
};

export type StoreView = {
  slug: string;
  name: string;
  listProducts: () => ProductView[];
  getProduct: (id: string) => ProductView | undefined;
};

export type AgentCartItem = { productId: string; quantity: number };

export type AgentDecision = {
  items: AgentCartItem[];
  reasoning: string;
};
