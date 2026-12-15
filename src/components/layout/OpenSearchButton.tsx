"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { useDemo } from "@/components/providers/AppProviders";

interface OpenSearchButtonProps {
  label?: string;
  className?: string;
}

export function OpenSearchButton({
  label = "Poser une question",
  className = "",
}: OpenSearchButtonProps) {
  const { openSearch } = useDemo();

  return (
    <button
      type="button"
      onClick={openSearch}
      className={`inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-transparent px-5 py-2.5 text-sm font-semibold text-[var(--txt)] transition-colors hover:bg-[var(--card)] ${className}`}
    >
      <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
