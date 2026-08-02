import { notFound } from "next/navigation";
import { AURORA } from "@/lib/store/catalog";
import { StoreHeader } from "@/app/store/_components/StoreHeader";

/** Validates the merchant slug once for the whole store subtree; children can assume it's Aurora. */
export default async function MerchantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ merchant: string }>;
}) {
  const { merchant } = await params;
  if (merchant !== AURORA.slug) notFound();

  return (
    <div className="flex min-h-full flex-1 flex-col bg-slate-50">
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        {AURORA.name} — demo storefront for Accord.
      </footer>
    </div>
  );
}
