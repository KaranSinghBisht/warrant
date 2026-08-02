"use client";

import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/components/lib/cn";

/** Three-layer modal: backdrop fade, panel spring, content below. Closes on Escape, backdrop click, or the X. */
export function Modal({
  open,
  onClose,
  title,
  children,
  widthClassName = "w-full max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  widthClassName?: string;
}) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="warrant-modal-title"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", visualDuration: 0.35, bounce: 0.18 }}
            className={cn(
              "relative z-10 max-h-[85vh] overflow-y-auto rounded-2xl border border-warrant-border-strong bg-warrant-surface-panel shadow-2xl",
              widthClassName,
            )}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-warrant-border bg-warrant-surface-panel px-6 py-4">
              <h2 id="warrant-modal-title" className="text-sm font-medium text-warrant-text-primary">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-warrant-text-tertiary transition-colors hover:bg-warrant-surface-overlay hover:text-warrant-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
