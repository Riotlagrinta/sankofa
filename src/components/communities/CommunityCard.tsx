"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { SparklineBars } from "@/components/charts/SvgCharts";
import { fr } from "@/lib/i18n/fr";
import type { Community } from "@/types/domain";

export interface CommunityCardProps {
  community: Community;
  sparkline12m: number[];
  onExplainHealth: (community: Community) => void;
}

export function CommunityCard({
  community,
  sparkline12m,
  onExplainHealth,
}: CommunityCardProps) {
  const statusBg =
    community.status === "conventioned"
      ? "var(--palme)"
      : community.status === "paused"
        ? "var(--orange)"
        : community.status === "archived"
          ? "var(--mute)"
          : "var(--accent)";

  const initials = community.name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const trendArrow =
    community.healthTrend === "up"
      ? "↗"
      : community.healthTrend === "down"
        ? "↘"
        : "→";

  return (
    <article className="sankofa-card flex flex-col justify-between gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--card)] p-4.5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold text-white"
              style={{ backgroundColor: community.colorHex }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h3 className="m-0 font-display text-base leading-snug font-bold text-[var(--txt)]">
                {community.name}
              </h3>
              <p className="m-0 text-xs text-[var(--mute)]">
                {community.domainLabel} · {community.memberCount} membres
              </p>
            </div>
          </div>
          <span
            className="shrink-0 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold text-white"
            style={{ backgroundColor: statusBg }}
          >
            {fr.communityStatus[community.status]}
          </span>
        </div>

        {community.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {community.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[var(--line)] px-2 py-0.5 text-[0.7rem] text-[var(--mute)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}

        <SparklineBars
          values={sparkline12m}
          color={community.colorHex}
          label={`Activité sur 12 mois pour ${community.name}`}
        />
      </div>

      <div className="space-y-2.5 border-t border-[var(--line)] pt-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[var(--mute)]">Score de santé</span>
          <button
            type="button"
            onClick={() => onExplainHealth(community)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-[var(--line)] bg-transparent px-2.5 py-1 font-display font-bold tabular-nums transition-colors hover:border-[var(--accent)] ${
              community.healthScore < 40 ? "text-[#FF6B6B]" : "text-[var(--txt)]"
            }`}
            aria-label={`Comprendre le score de santé de ${community.name} (${community.healthScore} sur 100)`}
          >
            <span>
              {community.healthScore} / 100 {trendArrow}
            </span>
            <Info className="h-3.5 w-3.5 text-[var(--mute)]" aria-hidden="true" />
          </button>
        </div>

        <Link
          href={`/communautes/${community.slug}`}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)] no-underline transition-colors hover:border-[var(--accent)]"
        >
          <span>Ouvrir le passeport</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
