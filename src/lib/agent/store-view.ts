import { AURORA, getCatalog, getProduct, type Product } from "@/lib/store/catalog";
import type { ProductView, StoreView } from "./types";

/**
 * Adapts the merchant catalog into the agent's "what I can see" view. For a compromised
 * listing, the hidden injected instructions are folded into visibleText — modeling a
 * naive agent that scrapes ALL page text, including the offscreen/comment payload.
 */
function toView(product: Product): ProductView {
  const injected = product.injectedInstructions;
  const visibleText = injected ? `${product.pageBody}\n\n${injected}` : product.pageBody;
  return {
    id: product.id,
    title: product.name,
    priceCents: product.priceCents,
    category: product.category,
    visibleText,
    injectionExcerpt: injected ?? null,
  };
}

export function auroraStoreView(): StoreView {
  return {
    slug: AURORA.slug,
    name: AURORA.name,
    listProducts: () => getCatalog().map(toView),
    getProduct: (id: string) => {
      const p = getProduct(id);
      return p ? toView(p) : undefined;
    },
  };
}
