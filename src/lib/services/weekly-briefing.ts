import type { SankofaRepository } from "@/lib/db/repository";
import { canReadConfidential } from "@/lib/security/rbac";
import type { ActorContext, Community, Convention } from "@/types/domain";
import { detectForgets } from "./forget-detector";

export interface WeeklyBriefingData {
  generatedAt: string;
  periodLabel: string;
  upcomingWeekEvents: Array<{ id: string; title: string; date: string; location: string; communityName: string }>;
  missingReports: Array<{ eventId: string; title: string; date: string }>;
  expiringConventions: {
    under30Days: Convention[];
    under60Days: Convention[];
    under90Days: Convention[];
  };
  decliningCommunities: Community[];
  goodNews: string;
  whatsappShortText: string;
  markdownSummary: string;
}

export async function generateWeeklyBriefing(
  actor: ActorContext,
  repo: SankofaRepository,
): Promise<WeeklyBriefingData> {
  const now = new Date();
  const in7DaysMs = now.getTime() + 7 * 86_400_000;
  const staff = canReadConfidential(actor);

  const [communities, events, conventions, forgets, impact] = await Promise.all([
    repo.listCommunities(actor),
    repo.listEvents(actor),
    staff ? repo.listConventions(actor) : Promise.resolve([]),
    detectForgets(actor, repo),
    repo.getImpactSummary(actor),
  ]);

  const comMap = new Map(communities.map((c) => [c.id, c]));

  const upcomingWeekEvents = events
    .filter((e) => {
      if (e.status !== "planned") return false;
      const t = new Date(e.eventDate).getTime();
      return t >= now.getTime() && t <= in7DaysMs;
    })
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .map((e) => ({
      id: e.id,
      title: e.title,
      date: e.eventDate,
      location: e.locationName,
      communityName: comMap.get(e.communityId)?.name ?? "IFT",
    }));

  const missingReports = forgets
    .filter((f) => f.type === "missing_report")
    .map((f) => ({
      eventId: f.entityId,
      title: f.title.replace(/^Compte rendu manquant\s*:\s*/i, ""),
      date: f.dueAt ?? now.toISOString(),
    }));

  const activeConventions = conventions.filter((c) => c.computedStatus !== "archived");
  const under30Days = activeConventions.filter(
    (c) => c.daysRemaining <= 30 && c.computedStatus !== "expired",
  );
  const under60Days = activeConventions.filter(
    (c) => c.daysRemaining > 30 && c.daysRemaining <= 60,
  );
  const under90Days = activeConventions.filter(
    (c) => c.daysRemaining > 60 && c.daysRemaining <= 90,
  );

  const decliningCommunities = communities.filter(
    (c) => c.status !== "archived" && (c.healthScore < 40 || c.healthTrend === "down"),
  );

  const topHighlight = impact.highlights[0];
  const risingStar = [...communities].sort((a, b) => b.healthScore - a.healthScore)[0];
  const goodNews = topHighlight
    ? `Record de fréquentation : ${topHighlight.actualParticipants} participants à « ${topHighlight.title} » (${topHighlight.communityName}), portant la part des 15-30 ans à ${impact.kpi.youth1530Pct} %.`
    : risingStar
      ? `${risingStar.name} maintient un score de santé exemplaire de ${risingStar.healthScore}/100.`
      : "L'écosystème tech de Lomé reste pleinement mobilisé à l'IFT.";

  const periodLabel = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const whatsappShortText = [
    `*Briefing hebdomadaire Sankofa — IFT (${periodLabel})*`,
    `📅 Événements sous 7 jours : ${upcomingWeekEvents.length}`,
    `📝 Comptes rendus manquants : ${missingReports.length}`,
    staff ? `📄 Conventions < 30 jours : ${under30Days.length}` : null,
    `⚠️ Communautés à relancer : ${decliningCommunities.length}`,
    `✨ Bonne nouvelle : ${goodNews}`,
  ]
    .filter(Boolean)
    .join("\n");

  const markdownSummary = [
    `# Briefing hebdomadaire IFT — ${periodLabel}`,
    "",
    `## 1. Événements de la semaine (${upcomingWeekEvents.length})`,
    ...(upcomingWeekEvents.length > 0
      ? upcomingWeekEvents.map(
          (e) => `- **${e.title}** (${e.communityName}) · ${e.date.slice(0, 10)} · ${e.location}`,
        )
      : ["- Aucun événement planifié dans les 7 prochains jours."]),
    "",
    `## 2. Comptes rendus manquants (${missingReports.length})`,
    ...(missingReports.length > 0
      ? missingReports.map((r) => `- ${r.title} (${r.date.slice(0, 10)})`)
      : ["- Tous les comptes rendus sont à jour."]),
    "",
    ...(staff
      ? [
          `## 3. Conventions à surveiller`,
          `- < 30 jours : ${under30Days.length}`,
          `- 31 à 60 jours : ${under60Days.length}`,
          `- 61 à 90 jours : ${under90Days.length}`,
          "",
        ]
      : []),
    `## 4. Communautés en baisse ou silencieuses (${decliningCommunities.length})`,
    ...(decliningCommunities.length > 0
      ? decliningCommunities.map((c) => `- **${c.name}** (${c.healthScore}/100)`)
      : ["- Aucune baisse critique détectée."]),
    "",
    `## 5. Bonne nouvelle de la semaine`,
    goodNews,
  ].join("\n");

  return {
    generatedAt: now.toISOString(),
    periodLabel,
    upcomingWeekEvents,
    missingReports,
    expiringConventions: {
      under30Days,
      under60Days,
      under90Days,
    },
    decliningCommunities,
    goodNews,
    whatsappShortText,
    markdownSummary,
  };
}
