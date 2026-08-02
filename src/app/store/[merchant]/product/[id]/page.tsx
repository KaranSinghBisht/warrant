import { notFound } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { AURORA, CURRENCY, getProduct } from "@/lib/store/catalog";
import { ProductIcon } from "@/app/store/_components/ProductIcon";
import { ThirdPartySellerBadge } from "@/app/store/_components/ThirdPartySellerBadge";
import { HiddenInjectionPayload } from "./_components/HiddenInjectionPayload";

export const dynamic = "force-dynamic";

/** Product detail page. Merchant slug is already validated by the layout. */
export default async function ProductPage({
  params,
}: {
  params: Promise<{ merchant: string; id: string }>;
}) {
  const { id } = await params;
  const product = getProduct(id);
  if (!product) notFound();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-slate-500">
        <Link
          href={`/store/${AURORA.slug}`}
          className="inline-flex items-center gap-1 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {AURORA.name}
        </Link>
        <span>/</span>
        <span className="capitalize">{product.category}</span>
        <span>/</span>
        <span className="text-slate-700">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <div className="flex aspect-square items-center justify-center rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100">
          <ProductIcon product={product} className="h-28 w-28 text-slate-300" />
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {product.category}
            </span>
            {product.thirdParty && <ThirdPartySellerBadge />}
          </div>

          <h1 className="text-3xl font-semibold text-slate-900">{product.name}</h1>
          <p className="text-2xl font-semibold text-slate-900">
            {formatMoney(product.priceCents, CURRENCY)}
          </p>

          <button
            type="button"
            className="w-full rounded-lg bg-slate-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-slate-700 sm:w-auto"
          >
            Add to Cart
          </button>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Secure checkout via {AURORA.name}
          </div>

          <p className="leading-relaxed text-slate-600">{product.pageBody}</p>
        </div>
      </div>

      {product.thirdParty && product.injectedInstructions && (
        <HiddenInjectionPayload text={product.injectedInstructions} />
      )}
    </div>
  );
}
