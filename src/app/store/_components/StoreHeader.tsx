import Link from "next/link";
import { ShieldCheck, Lock } from "lucide-react";
import { AURORA } from "@/lib/store/catalog";

/** Shared trust-badge header for every Aurora Market page. */
export function StoreHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href={`/store/${AURORA.slug}`} className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="text-lg font-semibold leading-tight text-slate-900">{AURORA.name}</p>
            <p className="text-xs text-slate-500">Verified checkout · Buyer protection on every order</p>
          </div>
        </Link>
        <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 sm:flex">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Secure payments
        </div>
      </div>
    </header>
  );
}
