"use client";

import React, { useMemo, useState } from "react";
import { Search, Users, X } from "lucide-react";
import { fr } from "@/lib/i18n/fr";
import type { Community, CommunityDomain } from "@/types/domain";
import { CommunityCard } from "./CommunityCard";
import { HealthExplainModal } from "./HealthExplainModal";

type DomainFilter = "all" | CommunityDomain;

const DOMAIN_OPTIONS: Array<{ value: DomainFilter; label: string }> = [
  { value: "all", label: fr.domains.all },
  { value: "ia", label: fr.domains.ia },
  { value: "web", label: fr.domains.web },
  { value: "design", label: fr.domains.design },
  { value: "cyber", label: fr.domains.cyber },
  { value: "entre", label: fr.domains.entre },
  { value: "impact", label: fr.domains.impact },
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export interface CommunitiesDirectoryClientProps {
  communities: Community[];
  sparklinesByCommunityId: Record<string, number[]>;
}

export function CommunitiesDirectoryClient({
  communities,
  sparklinesByCommunityId,
}: CommunitiesDirectoryClientProps) {
  const [search, setSearch] = useState("");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [explainedCommunity, setExplainedCommunity] = useState<Community | null>(null);

  const filtered = useMemo(() => {
    const tokens = normalizeText(search).split(/\s+/).filter(Boolean);
    return communities.filter((com) => {
      if (domainFilter !== "all" && com.domain !== domainFilter) return false;
      if (tokens.length === 0) return true;
      const hay = normalizeText(
        `${com.name} ${com.domainLabel} ${com.description} ${com.tags.join(" ")}`,
      );
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [communities, domainFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--mute)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une communauté, un tag, un thème..."
            aria-label="Rechercher une communauté"
            className="min-h-[46px] w-full rounded-xl border border-[var(--line)] bg-[var(--card)] pr-10 pl-10 text-sm text-[var(--txt)] placeholder:text-[var(--mute)]"
          />
          {search.length > 0 ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Effacer la recherche"
              className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="inline-flex items-center gap-2 text-xs text-[var(--mute)]">
          <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>
            {filtered.length} / {communities.length} communauté(s)
          </span>
        </div>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filtrer par domaine"
      >
        {DOMAIN_OPTIONS.map((opt) => {
          const active = domainFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDomainFilter(opt.value)}
              aria-pressed={active}
              className={`min-h-[40px] cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--line)] bg-transparent text-[var(--mute)] hover:border-[var(--accent)] hover:text-[var(--txt)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div
          aria-live="polite"
          className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] p-8 text-center"
        >
          <p className="m-0 font-display text-base font-bold text-[var(--txt)]">
            Aucune communauté ne correspond à cette recherche
          </p>
          <p className="m-0 mt-1 text-sm text-[var(--mute)]">
            Essayez un autre mot-clé ou réinitialisez les filtres de domaine.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setDomainFilter("all");
            }}
            className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div
          aria-live="polite"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filtered.map((com) => (
            <CommunityCard
              key={com.id}
              community={com}
              sparkline12m={sparklinesByCommunityId[com.id] ?? [20, 20, 20]}
              onExplainHealth={setExplainedCommunity}
            />
          ))}
        </div>
      )}

      <HealthExplainModal
        community={explainedCommunity}
        onClose={() => setExplainedCommunity(null)}
      />
    </div>
  );
}
