"use client";

import React, { useEffect } from "react";
import { m } from "motion/react";
import { Presentation, X } from "lucide-react";
import { InclusionRingGauge } from "@/components/charts/SvgCharts";
import type { ImpactSummaryData } from "@/types/domain";

export interface BoardroomModeOverlayProps {
  open: boolean;
  onClose: () => void;
  impact: ImpactSummaryData;
}

export function BoardroomModeOverlay({
  open,
  onClose,
  impact,
}: BoardroomModeOverlayProps) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) return null;

  const youthGoal =
    impact.goals.find((g) => g.metric === "youth_15_30_pct")?.targetValue ?? 60;
  const womenGoal =
    impact.goals.find((g) => g.metric === "women_pct")?.targetValue ?? 40;

  const fiveMetrics = [
    {
      label: "Communautés actives",
      value: impact.kpi.activeCommunities.toLocaleString("fr-FR"),
      note: "Partenaires suivis à Lomé",
    },
    {
      label: "Événements réalisés",
      value: impact.kpi.completedEvents.toLocaleString("fr-FR"),
      note: `${impact.kpi.upcomingEvents} à venir`,
    },
    {
      label: "Participants cumulés",
      value: impact.kpi.totalParticipants.toLocaleString("fr-FR"),
      note: "Présences comptabilisées",
    },
    {
      label: "Jeunes (15–30 ans)",
      value: `${impact.kpi.youth1530Pct} %`,
      note: `Objectif IFT : ${youthGoal} %`,
    },
    {
      label: "Participation féminine",
      value: `${impact.kpi.womenPct} %`,
      note: `Objectif IFT : ${womenGoal} %`,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Réunion de direction — Synthèse des 5 chiffres clés"
      className="no-print fixed inset-0 z-50 overflow-y-auto bg-[#0B1F4B] p-6 text-[#F2F6FF] sm:p-10"
    >
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        className="mx-auto flex min-h-full max-w-[1160px] flex-col justify-between gap-8"
      >
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#2F6BFF] font-display text-sm font-extrabold text-white">
              IFT
            </span>
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9DBBFF]">
                <Presentation className="h-4 w-4" aria-hidden="true" />
                <span>Réunion de direction · Institut français du Togo</span>
              </div>
              <h1 className="m-0 font-display text-2xl font-extrabold text-white sm:text-3xl">
                Bilan d&apos;impact des communautés tech
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Quitter (Esc)</span>
          </button>
        </header>

        <section
          aria-label="Les 5 chiffres essentiels"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {fiveMetrics.map((item) => (
            <div
              key={item.label}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-white/15 bg-white/8 p-5"
            >
              <span className="text-xs font-semibold text-[#AEBBDD]">{item.label}</span>
              <b className="font-display text-4xl font-extrabold tabular-nums text-white sm:text-5xl">
                {item.value}
              </b>
              <span className="text-xs text-[#9DBBFF]">{item.note}</span>
            </div>
          ))}
        </section>

        <section className="grid gap-6 rounded-3xl border border-white/15 bg-white/6 p-6 md:grid-cols-2">
          <InclusionRingGauge
            percentage={impact.kpi.youth1530Pct}
            target={youthGoal}
            label="Objectif Jeunes de 15 à 30 ans"
            color="#1E9E6A"
          />
          <InclusionRingGauge
            percentage={impact.kpi.womenPct}
            target={womenGoal}
            label="Objectif Participation féminine"
            color="#2F6BFF"
          />
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs text-[#AEBBDD]">
          <span>
            Données agrégées et anonymisées (seuil &gt;= 5, Loi togolaise n° 2019-014)
          </span>
          <span>Sankofa · Institut français du Togo, Lomé</span>
        </footer>
      </m.div>
    </div>
  );
}
