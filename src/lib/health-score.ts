import type {
  ConventionComputedStatus,
  EventItem,
  EventReport,
  HealthBreakdown,
  HealthStatusColor,
  HealthTrend,
} from "@/types/domain";

export interface HealthScoreInput {
  communityName: string;
  memberCount: number;
  events: readonly EventItem[];
  reports: readonly EventReport[];
  conventionStatus: ConventionComputedStatus | "none";
  previousScore?: number;
  now?: Date;
}

export interface HealthScoreResult {
  score: number;
  trend: HealthTrend;
  breakdown: HealthBreakdown;
}

const MS_PER_DAY = 86_400_000;

function computeRecencyScore(daysSinceLastEvent: number | null): number {
  if (daysSinceLastEvent === null) return 0;
  if (daysSinceLastEvent <= 14) return 40;
  if (daysSinceLastEvent <= 30) return 36;
  if (daysSinceLastEvent <= 45) return 30;
  if (daysSinceLastEvent <= 60) return 24;
  if (daysSinceLastEvent <= 90) return 14;
  if (daysSinceLastEvent <= 120) return 6;
  return 2;
}

function computeFrequencyScore(eventsLast12Months: number): number {
  if (eventsLast12Months >= 4) return 25;
  if (eventsLast12Months === 3) return 21;
  if (eventsLast12Months === 2) return 16;
  if (eventsLast12Months === 1) return 10;
  return 0;
}

function computeAttendanceScore(
  completedEvents: readonly EventItem[],
  memberCount: number,
): number {
  const withAttendance = completedEvents.filter(
    (e) => e.actualParticipants !== null && e.actualParticipants >= 0,
  );
  if (withAttendance.length === 0) return 0;

  const avgParticipants =
    withAttendance.reduce((sum, e) => sum + (e.actualParticipants ?? 0), 0) /
    withAttendance.length;
  const baseline = Math.max(memberCount, 30);
  const ratio = avgParticipants / baseline;

  // Un ratio >= 0.45 de présence moyenne vs effectif déclaré obtient la note maximale (15/15)
  return Math.min(15, Math.max(2, Math.round((ratio / 0.45) * 15)));
}

function computeReportScore(
  completedEvents: readonly EventItem[],
  reports: readonly EventReport[],
): number {
  if (completedEvents.length === 0) return 0;
  const reportByEvent = new Map<string, EventReport>();
  for (const report of reports) {
    reportByEvent.set(report.eventId, report);
  }

  let validatedCount = 0;
  for (const ev of completedEvents) {
    const rep = reportByEvent.get(ev.id);
    if (rep && (rep.status === "validated" || rep.status === "public")) {
      validatedCount += 1;
    }
  }
  return Math.round((validatedCount / completedEvents.length) * 10);
}

function computeConventionScore(status: ConventionComputedStatus | "none"): number {
  switch (status) {
    case "active":
      return 10;
    case "expiring_soon":
      return 8;
    case "negotiating":
      return 6;
    case "expired":
      return 2;
    case "archived":
      return 3;
    case "none":
      return 4;
  }
}

export function getHealthStatusColor(score: number): HealthStatusColor {
  if (score >= 70) return "green";
  if (score >= 40) return "orange";
  return "red";
}

export function computeCommunityHealthScore(
  input: HealthScoreInput,
): HealthScoreResult {
  const now = input.now ?? new Date();
  const oneYearAgoMs = now.getTime() - 365 * MS_PER_DAY;

  const completedEvents = input.events
    .filter((e) => e.status === "completed")
    .sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime());

  const mostRecent = completedEvents[0];
  const daysSinceLast = mostRecent
    ? Math.max(0, Math.floor((now.getTime() - new Date(mostRecent.eventDate).getTime()) / MS_PER_DAY))
    : null;

  const events12m = completedEvents.filter(
    (e) => new Date(e.eventDate).getTime() >= oneYearAgoMs,
  );

  const recencyScore = computeRecencyScore(daysSinceLast);
  const frequencyScore = computeFrequencyScore(events12m.length);
  const attendanceScore = computeAttendanceScore(completedEvents, input.memberCount);
  const reportScore = computeReportScore(completedEvents, input.reports);
  const conventionScore = computeConventionScore(input.conventionStatus);

  const total = Math.max(
    0,
    Math.min(
      100,
      recencyScore + frequencyScore + attendanceScore + reportScore + conventionScore,
    ),
  );

  const statusColor = getHealthStatusColor(total);

  let trend: HealthTrend = "flat";
  if (typeof input.previousScore === "number") {
    if (total - input.previousScore >= 4) trend = "up";
    else if (input.previousScore - total >= 4) trend = "down";
  } else if (total >= 80) {
    trend = "up";
  } else if (total < 40) {
    trend = "down";
  }

  const recencyText =
    daysSinceLast === null
      ? "aucun événement terminé enregistré"
      : `dernière activité il y a ${daysSinceLast} jour(s)`;

  const explanation =
    `Score ${total}/100 : Récence ${recencyScore}/40 (${recencyText}), ` +
    `Fréquence 12 mois ${frequencyScore}/25 (${events12m.length} événement(s)), ` +
    `Participation ${attendanceScore}/15, ` +
    `Comptes rendus ${reportScore}/10, ` +
    `Convention ${conventionScore}/10.`;

  let suggestedAction: string | null = null;
  if (daysSinceLast === null || daysSinceLast > 75) {
    suggestedAction = `Relancer ${input.communityName} : aucune activité depuis ${daysSinceLast ?? "plus de 90"} jours.`;
  } else if (input.conventionStatus === "expiring_soon" || input.conventionStatus === "expired") {
    suggestedAction = `Préparer le renouvellement de la convention de ${input.communityName}.`;
  } else if (reportScore < 10 && completedEvents.length > 0) {
    suggestedAction = `Compléter les comptes rendus manquants de ${input.communityName}.`;
  } else if (events12m.length < 2) {
    suggestedAction = `Planifier un nouvel atelier ou co-organisation avec ${input.communityName}.`;
  }

  return {
    score: total,
    trend,
    breakdown: {
      recencyScore,
      frequencyScore,
      attendanceScore,
      reportScore,
      conventionScore,
      total,
      statusColor,
      explanation,
      suggestedAction,
    },
  };
}
