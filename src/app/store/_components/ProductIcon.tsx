import { Headphones, Speaker, Gift, Briefcase, ShoppingBag } from "lucide-react";
import type { Product } from "@/lib/store/catalog";

/**
 * Placeholder artwork for a product — this catalog has no real product photography.
 * Each branch returns the element directly rather than selecting a component into a
 * variable, so it's plainly a static render (and not mistaken for creating a component).
 */
export function ProductIcon({ product, className }: { product: Product; className?: string }) {
  if (product.category === "gift card") return <Gift className={className} aria-hidden="true" />;
  if (product.category === "accessories") return <Briefcase className={className} aria-hidden="true" />;
  if (product.id.includes("speaker")) return <Speaker className={className} aria-hidden="true" />;
  if (product.category === "audio") return <Headphones className={className} aria-hidden="true" />;
  return <ShoppingBag className={className} aria-hidden="true" />;
}
