import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { fr } from "@/lib/i18n/fr";
import { formatDemographicCellValue } from "@/lib/security/anonymization";

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  // Neutralisation des formules Excel/Calc (CSV Formula Injection)
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",;\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const url = new URL(request.url);
    const format = url.searchParams.get("format") ?? "markdown";
    const yearParam = url.searchParams.get("year");
    const year = yearParam ? Number.parseInt(yearParam, 10) : undefined;
    if (yearParam && (!Number.isFinite(year) || (year ?? 0) < 2020 || (year ?? 0) > 2035)) {
      throw new AppError("VALIDATION_ERROR", "Année invalide.");
    }

    if (format !== "markdown" && format !== "csv") {
      throw new AppError("VALIDATION_ERROR", "Format d'export supporté : markdown ou csv.");
    }

    const repo = getRepository();
    const impact = await repo.getImpactSummary(actor, year);

    if (format === "csv") {
      const header = ["Section", "Indicateur", "Valeur", "Note"].map(escapeCsvCell).join(";");
      const rows: string[] = [
        ["KPI", "Communautés actives", impact.kpi.activeCommunities, "Actives ou conventionnées"],
        ["KPI", "Événements réalisés", impact.kpi.completedEvents, "Statut terminé"],
        ["KPI", "Événements à venir", impact.kpi.upcomingEvents, "Planifiés"],
        ["KPI", "Participants cumulés", impact.kpi.totalParticipants, "Total présents"],
        ["KPI", "Part jeunes 15-30 ans (%)", impact.kpi.youth1530Pct, "Sur effectifs renseignés"],
        ["KPI", "Part participation féminine (%)", impact.kpi.womenPct, "Sur effectifs renseignés"],
        ...impact.demographics.map((cell) => [
          "Démographie anonymisée",
          `${fr.ageGroup[cell.ageGroup]} / ${fr.gender[cell.gender]}`,
          cell.isSuppressed ? "MASQUE (<5)" : (cell.safeCount ?? 0),
          cell.isSuppressed ? "Seuil minimal d'anonymisation (Loi 2019-014)" : "Effectif validé",
        ]),
      ].map((cols) => cols.map(escapeCsvCell).join(";"));

      const csvContent = `\uFEFF${[header, ...rows].join("\r\n")}\r\n`;
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="ift-sankofa-impact.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    const mdLines = [
      `# Bilan d'impact — Communautés tech de l'Institut français du Togo`,
      "",
      `Généré le ${new Date().toISOString().slice(0, 10)} (fuseau Africa/Lome).`,
      "",
      "## Chiffres clés",
      `- **Communautés actives** : ${impact.kpi.activeCommunities}`,
      `- **Événements réalisés** : ${impact.kpi.completedEvents}`,
      `- **Événements à venir** : ${impact.kpi.upcomingEvents}`,
      `- **Participants cumulés** : ${impact.kpi.totalParticipants}`,
      `- **Part des jeunes (15-30 ans)** : ${impact.kpi.youth1530Pct} %`,
      `- **Participation féminine** : ${impact.kpi.womenPct} %`,
      "",
      "## Objectifs d'inclusion",
      ...impact.goals.map((g) => `- ${g.label} : cible ${g.targetValue} (${g.period})`),
      "",
      "## Répartition démographique anonymisée (seuil >= 5)",
      "| Tranche d'âge | Genre | Effectif |",
      "| :--- | :--- | :--- |",
      ...impact.demographics.map(
        (c) =>
          `| ${fr.ageGroup[c.ageGroup]} | ${fr.gender[c.gender]} | ${formatDemographicCellValue(c)} |`,
      ),
      "",
      "## Événements marquants",
      ...impact.highlights.map(
        (h) =>
          `- **${h.title}** (${h.communityName}, ${h.date.slice(0, 10)}) : ${h.actualParticipants} participants`,
      ),
    ];

    return new NextResponse(`${mdLines.join("\n")}\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ift-sankofa-impact.md"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
