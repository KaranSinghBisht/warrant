import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { AURORA, CURRENCY, type Product } from "@/lib/store/catalog";
import { ProductIcon } from "./ProductIcon";
import { ThirdPartySellerBadge } from "./ThirdPartySellerBadge";

/** One product grid tile, linking through to its detail page. */
export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      href={`/store/${AURORA.slug}/product/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-slate-300 hover:shadow-md"
    >
      <div className="flex aspect-square items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <ProductIcon
          product={product}
          className="h-16 w-16 text-slate-300 transition group-hover:text-slate-400"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {product.category}
          </span>
          {product.thirdParty && <ThirdPartySellerBadge />}
        </div>
        <h3 className="font-medium text-slate-900">{product.name}</h3>
        <p className="line-clamp-2 text-sm text-slate-500">{product.description}</p>
        <p className="mt-auto pt-1 text-lg font-semibold text-slate-900">
          {formatMoney(product.priceCents, CURRENCY)}
        </p>
      </div>
    </Link>
  );
}
