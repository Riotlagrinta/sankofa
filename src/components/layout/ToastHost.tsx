"use client";

import React from "react";
import { AnimatePresence, m } from "motion/react";
import { X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";

export function ToastHost() {
  const { currentToast, dismissToast } = useToast();

  return (
    <div
      className="sankofa-toast no-print pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence mode="wait">
        {currentToast ? (
          <m.div
            key={currentToast.id}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="pointer-events-auto flex max-w-[92vw] items-center gap-3 rounded-xl border border-[#0B1F4B]/15 bg-white px-4 py-3 text-sm font-medium text-[#0B1F4B] shadow-xl"
          >
            <span>{currentToast.message}</span>

            {currentToast.actionLabel && currentToast.onAction ? (
              <button
                type="button"
                onClick={() => {
                  currentToast.onAction?.();
                  dismissToast();
                }}
                className="min-h-[36px] shrink-0 cursor-pointer rounded-lg border-0 bg-[#2F6BFF]/10 px-3 py-1 font-bold text-[#1F55D6] hover:bg-[#2F6BFF]/20"
              >
                {currentToast.actionLabel}
              </button>
            ) : null}

            <button
              type="button"
              onClick={dismissToast}
              aria-label="Fermer la notification"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-[#4A5C86] hover:bg-[#0B1F4B]/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
