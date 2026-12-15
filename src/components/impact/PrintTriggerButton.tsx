"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

export function PrintTriggerButton() {
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <Link
        href="/impact"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--line)] px-4 text-xs font-semibold text-[var(--txt)] no-underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Retour au tableau d&apos;impact</span>
      </Link>

      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
      >
        <Printer className="h-4 w-4" aria-hidden="true" />
        <span>Imprimer / Enregistrer en PDF</span>
      </button>
    </div>
  );
}
