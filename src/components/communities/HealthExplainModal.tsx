"use client";

import React, { useEffect } from "react";
import { m } from "motion/react";
import { Activity, AlertCircle, X } from "lucide-react";
import type { Community } from "@/types/domain";

export interface HealthExplainModalProps {
  community: Community | null;
  onClose: () => void;
}

export function HealthExplainModal({ community, onClose }: HealthExplainModalProps) {
  useEffect(() => {
    if (!community) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [community, onClose]);

  if (!community) return null;

  const { healthBreakdown: b } = community;
  const rows = [
    { label: "Récence de la dernière activité", value: b.recencyScore, max: 40 },
    { label: "Fréquence sur 12 mois", value: b.frequencyScore, max: 25 },
    { label: "Participation moyenne aux événements", value: b.attendanceScore, max: 15 },
    { label: "Comptes rendus validés / archivés", value: b.reportScore, max: 10 },
    { label: "Statut de convention IFT", value: b.conventionScore, max: 10 },
  ];

  const badgeClass =
    b.statusColor === "green"
      ? "bg-[var(--palme)]/20 text-[#3DD598] border-[var(--palme)]/40"
      : b.statusColor === "orange"
        ? "bg-[var(--orange)]/20 text-[#F5B041] border-[var(--orange)]/40"
        : "bg-[var(--alert)]/25 text-[#FCA5A5] border-[var(--alert)]/50";

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <m.div
        initial={{ opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={`Détail du score de santé de ${community.name}`}
        className="w-full max-w-[540px] rounded-[20px] border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="m-0 font-display text-lg font-bold text-white">
                Score de santé · {community.name}
              </h2>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${badgeClass}`}
            >
              {community.healthScore} / 100
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le détail du score"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="m-0 mb-4 text-xs leading-relaxed text-[#AEBBDD]">{b.explanation}</p>

        <div className="space-y-3">
          {rows.map((row) => {
            const pct = Math.round((row.value / row.max) * 100);
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F2F6FF]">{row.label}</span>
                  <span className="font-display font-bold tabular-nums text-white">
                    {row.value} / {row.max}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{
                      width: "100%",
                      transformOrigin: "left",
                      transform: `scaleX(${Math.max(0.03, pct / 100)})`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {b.suggestedAction ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--orange)]/40 bg-[var(--orange)]/15 p-3 text-xs text-[#FDE68A]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <strong className="block font-semibold">Action suggérée :</strong>
              <span>{b.suggestedAction}</span>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-[var(--palme)]/40 bg-[var(--palme)]/15 p-3 text-xs text-[#6EE7B7]">
            Dynamique saine sur les 5 critères. Aucune relance urgente requise.
          </div>
        )}
      </m.div>
    </div>
  );
}
