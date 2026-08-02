import { AURORA, getCatalog } from "@/lib/store/catalog";
import { ProductCard } from "@/app/store/_components/ProductCard";

export const dynamic = "force-dynamic";

/** Product grid for Aurora Market. Merchant slug is already validated by the layout. */
export default function StorePage() {
  const products = getCatalog();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">Shop {AURORA.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Audio gear and accessories, sold directly by Aurora Market and select marketplace
          sellers.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
