"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  Lock,
  Presentation,
  Printer,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ActivityHeatmap,
  InclusionRingGauge,
  KpiCounter,
  MonthlyComparisonChart,
} from "@/components/charts/SvgCharts";
import { useSession, useToast } from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";
import type { ComparisonChartSeries, ImpactSummaryData } from "@/types/domain";
import { BoardroomModeOverlay } from "./BoardroomModeOverlay";

const MONTHS_FR = [
  "Jan",
  "Fév",
  "Mar",
  "Avr",
  "Mai",
  "Juin",
  "Juil",
  "Août",
  "Sep",
  "Oct",
  "Nov",
  "Déc",
];

export interface ImpactDashboardProps {
  impact: ImpactSummaryData;
}

export function ImpactDashboard({ impact }: ImpactDashboardProps) {
  const { actor } = useSession();
  const { toast } = useToast();

  const [boardroomOpen, setBoardroomOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState(
    () =>
      `Sur la période 2025-2026, l'Institut français du Togo fédère ${impact.kpi.activeCommunities} communautés tech actives à Lomé et totalise ${impact.kpi.completedEvents} événements réalisés pour ${impact.kpi.totalParticipants} participants. ` +
      `Les jeunes de 15 à 30 ans représentent ${impact.kpi.youth1530Pct} % des publics accueillis et la participation féminine atteint ${impact.kpi.womenPct} %.`,
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiModelLabel, setAiModelLabel] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const canGenerateAi = actor.role === "admin" || actor.role === "direction";

  const youthGoal =
    impact.goals.find((g) => g.metric === "youth_15_30_pct")?.targetValue ?? 60;
  const womenGoal =
    impact.goals.find((g) => g.metric === "women_pct")?.targetValue ?? 40;

  const comparisonSeries = useMemo<ComparisonChartSeries[]>(() => {
    const byMonth = new Map<number, { y2025: number; y2026: number }>();
    for (const p of impact.monthly) {
      const curr = byMonth.get(p.month) ?? { y2025: 0, y2026: 0 };
      if (p.year === 2025) curr.y2025 += p.participantsCount;
      if (p.year === 2026) curr.y2026 += p.participantsCount;
      byMonth.set(p.month, curr);
    }

    const activeMonths = Array.from(byMonth.entries())
      .filter(([, vals]) => vals.y2025 > 0 || vals.y2026 > 0)
      .sort((a, b) => a[0] - b[0]);

    return activeMonths.map(([month, vals]) => ({
      label: MONTHS_FR[month - 1] ?? `M${month}`,
      value2025: vals.y2025,
      value2026: vals.y2026,
    }));
  }, [impact.monthly]);

  const handleGenerateAiSummary = async () => {
    if (!canGenerateAi || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/impact-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodLabel: "2025-2026" }),
      });
      const data = (await res.json().catch(() => null)) as {
        summary?: string;
        model?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.summary) {
        setAiError(
          data?.error?.message ?? "Impossible de générer la synthèse IA pour le moment.",
        );
        return;
      }

      setAiSummary(data.summary);
      setAiModelLabel(data.model ?? "Synthèse ancrée");
      toast("Synthèse d'impact générée. Vous pouvez l'ajuster avant export.");
    } catch {
      setAiError("Erreur réseau lors de la génération de la synthèse.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(aiSummary);
      setCopiedSummary(true);
      toast("Synthèse copiée.");
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      toast("Copie impossible sur ce navigateur.");
    }
  };

  return (
    <div className="space-y-8">
      {/* Barre d'actions d'export en 1 clic */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/impact/print"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white no-underline hover:bg-[var(--accent-dark)]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Bilan PDF institutionnel</span>
          </Link>

          <a
            href="/api/impact/export?format=markdown"
            download="ift-sankofa-impact.md"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
          >
            <FileText className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Markdown</span>
          </a>

          <a
            href="/api/impact/export?format=csv"
            download="ift-sankofa-impact.csv"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
          >
            <Download className="h-4 w-4 text-[var(--palme)]" aria-hidden="true" />
            <span>CSV agrégé</span>
          </a>
        </div>

        <button
          type="button"
          onClick={() => setBoardroomOpen(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent)]/15 px-4 text-xs font-semibold text-[#7BA4FF] hover:bg-[var(--accent)]/25"
        >
          <Presentation className="h-4 w-4" aria-hidden="true" />
          <span>Mode Réunion de direction</span>
        </button>
      </div>

      {/* Bandeau 4 KPIs */}
      <section
        aria-label="Indicateurs clés d'impact"
        className="grid grid-cols-2 border-y border-[var(--line)] md:grid-cols-4"
      >
        <div className="border-r border-b border-[var(--line)] p-5 md:border-b-0">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter value={impact.kpi.activeCommunities} label="communautés actives" />
          </b>
          <span className="text-sm text-[var(--mute)]">communautés actives</span>
        </div>

        <div className="border-b border-[var(--line)] p-5 md:border-r md:border-b-0">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter value={impact.kpi.completedEvents} label="événements réalisés" />
          </b>
          <span className="text-sm text-[var(--mute)]">événements réalisés</span>
        </div>

        <div className="border-r border-[var(--line)] p-5">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter value={impact.kpi.totalParticipants} label="participants" />
          </b>
          <span className="text-sm text-[var(--mute)]">participants cumulés</span>
        </div>

        <div className="p-5">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter
              value={impact.kpi.womenPct}
              suffix=" %"
              label="de participation féminine"
            />
          </b>
          <span className="text-sm text-[var(--mute)]">de participation féminine</span>
        </div>
      </section>

      {/* Jauges d'inclusion */}
      <section className="grid gap-4 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5 md:grid-cols-2">
        <InclusionRingGauge
          percentage={impact.kpi.youth1530Pct}
          target={youthGoal}
          label="Jeunes de 15 à 30 ans"
          color="var(--palme)"
        />
        <InclusionRingGauge
          percentage={impact.kpi.womenPct}
          target={womenGoal}
          label="Participation féminine"
          color="var(--accent)"
        />
      </section>

      {/* Comparaison 2025 vs 2026 + Heatmap */}
      <section className="grid gap-6 lg:grid-cols-2">
        <MonthlyComparisonChart
          title="Participants mensuels : comparatif 2025 vs 2026"
          series={comparisonSeries}
        />
        <ActivityHeatmap points={impact.monthly} />
      </section>

      {/* Synthèse narrative IA éditable avant export */}
      <section className="space-y-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--txt)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Paragraphe de synthèse pour le bilan</span>
            </div>
            <p className="m-0 text-xs text-[var(--mute)]">
              Relisez et ajustez librement ce texte avant de l&apos;intégrer au bilan de direction.
              {aiModelLabel ? ` · Dernier moteur : ${aiModelLabel}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canGenerateAi ? (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleGenerateAiSummary()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{aiLoading ? "Rédaction..." : "Rédiger avec l'IA"}</span>
              </button>
            ) : (
              <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 text-xs text-[var(--mute)]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Génération IA réservée à l&apos;IFT</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3.5 text-xs font-semibold text-[var(--txt)] hover:border-[var(--accent)]"
            >
              {copiedSummary ? (
                <Check className="h-3.5 w-3.5 text-[#3DD598]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedSummary ? "Copié" : "Copier"}</span>
            </button>
          </div>
        </div>

        {aiError ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/15 p-3 text-xs text-[#FCA5A5]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{aiError}</span>
          </div>
        ) : null}

        <label htmlFor="impact-ai-textarea" className="sr-only">
          Texte de synthèse d&apos;impact éditable
        </label>
        <textarea
          id="impact-ai-textarea"
          rows={4}
          value={aiSummary}
          onChange={(e) => setAiSummary(e.target.value)}
          className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-3.5 text-sm leading-relaxed text-[var(--txt)]"
        />
      </section>

      {/* Répartition démographique anonymisée + Histoires d'impact */}
      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
                Répartition démographique anonymisée
              </h2>
              <p className="m-0 text-xs text-[var(--mute)]">
                Toute cellule de moins de 5 personnes est masquée (Loi togolaise n° 2019-014).
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--palme)]/40 bg-[var(--palme)]/15 px-2.5 py-1 text-[0.72rem] font-semibold text-[#3DD598]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Seuil &gt;= 5</span>
            </span>
          </div>

          {impact.demographics.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--mute)]">
              Aucune donnée de check-in enregistrée pour le moment.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                    <th className="py-2.5 pr-3 font-semibold">Tranche d&apos;âge</th>
                    <th className="py-2.5 pr-3 font-semibold">Genre</th>
                    <th className="py-2.5 text-right font-semibold">Effectif</th>
                  </tr>
                </thead>
                <tbody>
                  {impact.demographics.map((cell) => (
                    <tr
                      key={`${cell.ageGroup}-${cell.gender}`}
                      className="border-b border-[var(--line)]/60"
                    >
                      <td className="py-2.5 pr-3 font-medium text-[var(--txt)]">
                        {fr.ageGroup[cell.ageGroup]}
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--mute)]">
                        {fr.gender[cell.gender]}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {cell.isSuppressed ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--orange)]/40 bg-[var(--orange)]/15 px-2 py-0.5 text-[0.7rem] font-semibold text-[#F5B041]">
                            Masqué (&lt; 5 personnes)
                          </span>
                        ) : (
                          <strong className="font-display text-[var(--txt)]">
                            {cell.safeCount ?? 0}
                          </strong>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
              Histoires d&apos;impact validées
            </h2>
            <p className="m-0 text-xs text-[var(--mute)]">
              Extraits de comptes rendus validés avec consentement de diffusion.
            </p>
          </div>

          {impact.highlights.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--mute)]">
              Aucun temps fort validé pour cette période.
            </p>
          ) : (
            <div className="space-y-3">
              {impact.highlights.map((hl) => (
                <article
                  key={hl.eventId}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <strong className="font-display text-[var(--txt)]">{hl.title}</strong>
                    <span className="rounded-full bg-[var(--accent)]/20 px-2 py-0.5 font-semibold tabular-nums text-[#7BA4FF]">
                      {hl.actualParticipants} présents
                    </span>
                  </div>
                  <p className="m-0 mt-1 text-[0.72rem] text-[var(--mute)]">
                    {hl.communityName} · {hl.date.slice(0, 10)}
                  </p>
                  {hl.summary ? (
                    <p className="m-0 mt-2 text-xs leading-relaxed text-[var(--txt)]">
                      {hl.summary}
                    </p>
                  ) : null}
                  <p className="m-0 mt-2 text-[0.68rem] text-[#3DD598]">
                    ✓ Compte rendu validé · diffusion conforme
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <BoardroomModeOverlay
        open={boardroomOpen}
        onClose={() => setBoardroomOpen(false)}
        impact={impact}
      />
    </div>
  );
}
