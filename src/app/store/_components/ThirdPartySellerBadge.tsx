import { AlertTriangle } from "lucide-react";

/** Flags a listing as sold and fulfilled by an independent marketplace seller. */
export function ThirdPartySellerBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      Third-party seller
    </span>
  );
}
