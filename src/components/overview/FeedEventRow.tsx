import { feedKindVisual } from "@/components/overview/feed-kind";
import { Timestamp } from "@/components/shared/Timestamp";
import type { WarrantEvent } from "@/components/lib/types";
import { cn } from "@/components/lib/cn";
import type { Tone } from "@/components/lib/status";

const DOT_CLASSES: Record<Tone, string> = {
  neutral: "bg-warrant-text-tertiary",
  success: "bg-warrant-emerald",
  warning: "bg-warrant-amber",
  danger: "bg-warrant-red",
  info: "bg-warrant-blue",
};

const ICON_BG_CLASSES: Record<Tone, string> = {
  neutral: "bg-warrant-surface-overlay text-warrant-text-secondary",
  success: "bg-warrant-emerald-soft text-warrant-emerald",
  warning: "bg-warrant-amber-soft text-warrant-amber",
  danger: "bg-warrant-red-soft text-warrant-red",
  info: "bg-warrant-blue-soft text-warrant-blue",
};

export function FeedEventRow({ event }: { event: WarrantEvent }) {
  const { icon: Icon, tone, label } = feedKindVisual(event);

  return (
    <div className="flex items-start gap-3 border-b border-warrant-border px-1 py-3 last:border-0">
      <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", ICON_BG_CLASSES[tone])}>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[tone])} aria-hidden="true" />
          <span className="text-[11px] font-medium tracking-wide text-warrant-gold-label uppercase">{label}</span>
        </div>
        <p className="mt-0.5 text-sm leading-snug text-warrant-text-primary">{event.message}</p>
      </div>
      <Timestamp iso={event.createdAt} className="shrink-0 pt-0.5 text-xs" />
    </div>
  );
}
