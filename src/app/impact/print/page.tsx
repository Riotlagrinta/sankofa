import React from "react";
import type { Metadata } from "next";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { fr } from "@/lib/i18n/fr";
import {
  InclusionRingGauge,
  MonthlyComparisonChart,
} from "@/components/charts/SvgCharts";
import { PrintTriggerButton } from "@/components/impact/PrintTriggerButton";
import type { ComparisonChartSeries } from "@/types/domain";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bilan d'impact imprimable (PDF)",
  description:
    "Version institutionnelle imprimable du bilan d'impact des communautés tech de l'Institut français du Togo.",
};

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

export default async function ImpactPrintPage() {
  const actor = await getActorContext();
  const impact = await getRepository().getImpactSummary(actor);

  const lomeDate = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const youthGoal =
    impact.goals.find((g) => g.metric === "youth_15_30_pct")?.targetValue ?? 60;
  const womenGoal =
    impact.goals.find((g) => g.metric === "women_pct")?.targetValue ?? 40;

  const byMonth = new Map<number, { y2025: number; y2026: number }>();
  for (const p of impact.monthly) {
    const curr = byMonth.get(p.month) ?? { y2025: 0, y2026: 0 };
    if (p.year === 2025) curr.y2025 += p.participantsCount;
    if (p.year === 2026) curr.y2026 += p.participantsCount;
    byMonth.set(p.month, curr);
  }
  const comparisonSeries: ComparisonChartSeries[] = Array.from(byMonth.entries())
    .filter(([, vals]) => vals.y2025 > 0 || vals.y2026 > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([month, vals]) => ({
      label: MONTHS_FR[month - 1] ?? `M${month}`,
      value2025: vals.y2025,
      value2026: vals.y2026,
    }));

  return (
    <div className="space-y-6 pb-10">
      <PrintTriggerButton />

      <article className="space-y-6 rounded-3xl border border-[var(--line)] bg-[var(--card)] p-6 sm:p-8">
        {/* En-tête institutionnel IFT */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] pb-5">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#2F6BFF] font-display text-sm font-extrabold text-white">
              IFT
            </span>
            <div>
              <p className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                Institut français du Togo · Lomé
              </p>
              <h1 className="m-0 font-display text-2xl font-extrabold text-[var(--txt)]">
                Bilan d&apos;impact des communautés tech
              </h1>
            </div>
          </div>
          <div className="text-right text-xs text-[var(--mute)]">
            <div>Édité le {lomeDate}</div>
            <div>Fuseau : Africa/Lome (UTC+0)</div>
          </div>
        </header>

        {/* Chiffres clés */}
        <section className="print-avoid-break grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--line)] p-4">
            <span className="block text-xs text-[var(--mute)]">Communautés actives</span>
            <b className="font-display text-3xl font-extrabold tabular-nums text-[var(--txt)]">
              {impact.kpi.activeCommunities}
            </b>
          </div>
          <div className="rounded-2xl border border-[var(--line)] p-4">
            <span className="block text-xs text-[var(--mute)]">Événements réalisés</span>
            <b className="font-display text-3xl font-extrabold tabular-nums text-[var(--txt)]">
              {impact.kpi.completedEvents}
            </b>
          </div>
          <div className="rounded-2xl border border-[var(--line)] p-4">
            <span className="block text-xs text-[var(--mute)]">Participants cumulés</span>
            <b className="font-display text-3xl font-extrabold tabular-nums text-[var(--txt)]">
              {impact.kpi.totalParticipants.toLocaleString("fr-FR")}
            </b>
          </div>
          <div className="rounded-2xl border border-[var(--line)] p-4">
            <span className="block text-xs text-[var(--mute)]">Jeunes 15–30 ans</span>
            <b className="font-display text-3xl font-extrabold tabular-nums text-[var(--txt)]">
              {impact.kpi.youth1530Pct} %
            </b>
          </div>
        </section>

        {/* Jauges d'inclusion */}
        <section className="print-avoid-break grid gap-4 rounded-2xl border border-[var(--line)] p-5 sm:grid-cols-2">
          <InclusionRingGauge
            percentage={impact.kpi.youth1530Pct}
            target={youthGoal}
            label="Jeunes de 15 à 30 ans"
            color="#1E9E6A"
          />
          <InclusionRingGauge
            percentage={impact.kpi.womenPct}
            target={womenGoal}
            label="Participation féminine"
            color="#2F6BFF"
          />
        </section>

        {/* Graphique vectoriel SVG */}
        <section className="print-avoid-break">
          <MonthlyComparisonChart
            title="Comparatif mensuel de participation (2025 vs 2026)"
            series={comparisonSeries}
          />
        </section>

        {/* Temps forts */}
        <section className="print-avoid-break space-y-3">
          <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
            Synthèse des événements marquants
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {impact.highlights.map((hl) => (
              <div key={hl.eventId} className="rounded-xl border border-[var(--line)] p-3.5 text-xs">
                <strong className="block font-display text-sm text-[var(--txt)]">
                  {hl.title}
                </strong>
                <span className="text-[var(--mute)]">
                  {hl.communityName} · {hl.date.slice(0, 10)} · {hl.actualParticipants} présents
                </span>
                {hl.summary ? (
                  <p className="m-0 mt-1.5 leading-relaxed text-[var(--txt)]">
                    {hl.summary}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        {/* Démographie anonymisée */}
        <section className="print-avoid-break space-y-2">
          <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
            Répartition démographique anonymisée (seuil &gt;= 5)
          </h2>
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                <th className="py-2 pr-3">Tranche d&apos;âge</th>
                <th className="py-2 pr-3">Genre</th>
                <th className="py-2 text-right">Effectif</th>
              </tr>
            </thead>
            <tbody>
              {impact.demographics.map((cell) => (
                <tr key={`${cell.ageGroup}-${cell.gender}`} className="border-b border-[var(--line)]/60">
                  <td className="py-1.5 pr-3 text-[var(--txt)]">{fr.ageGroup[cell.ageGroup]}</td>
                  <td className="py-1.5 pr-3 text-[var(--mute)]">{fr.gender[cell.gender]}</td>
                  <td className="py-1.5 text-right tabular-nums text-[var(--txt)]">
                    {cell.isSuppressed ? "Masqué (< 5 personnes)" : (cell.safeCount ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </article>
    </div>
  );
}
