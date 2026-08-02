import type { ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/components/lib/cn";

type Variant = "primary" | "success" | "secondary" | "ghost" | "destructive";
type Size = "sm" | "md";

const VARIANT_CLASSES: Record<Variant, string> = {
  // Brand chrome — the console's primary call to action (e.g. "Create mandate", "New
  // mandate"). Gold marks *interaction*, never an outcome, so this must never be used for
  // a button whose click itself constitutes a verdict (approve/deny) — use `success` there.
  primary:
    "bg-warrant-gold text-warrant-surface-base font-medium hover:bg-warrant-gold-bright focus-visible:ring-warrant-gold disabled:hover:bg-warrant-gold",
  // Semantic — reserved for actions that ARE the "approved" verdict (e.g. Approve in the
  // inbox). Stays emerald deliberately: gold must never stand in for a status colour.
  success:
    "bg-warrant-emerald text-black font-medium hover:bg-emerald-400 focus-visible:ring-warrant-gold disabled:hover:bg-warrant-emerald",
  secondary:
    "bg-warrant-surface-overlay text-warrant-text-primary border border-warrant-border-strong hover:bg-warrant-surface-raised focus-visible:ring-warrant-gold",
  ghost:
    "text-warrant-text-secondary hover:text-warrant-text-primary hover:bg-warrant-surface-overlay focus-visible:ring-warrant-gold",
  destructive:
    "bg-warrant-red-soft text-warrant-red border border-warrant-red-border hover:bg-warrant-red hover:text-white focus-visible:ring-warrant-gold",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-lg transition-colors duration-100 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-base",
        "disabled:opacity-50 disabled:pointer-events-none",
        "active:scale-[0.97] active:translate-y-px",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
