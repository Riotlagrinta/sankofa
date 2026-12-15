import type { Community, CommunityPassport, EventItem } from "@/types/domain";

export function buildCommunitySparkline12m(
  community: Community,
  events: readonly EventItem[],
  now = new Date(),
): number[] {
  const buckets = Array.from({ length: 12 }, () => 0);
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();

  for (const ev of events) {
    if (ev.communityId !== community.id && !ev.coOrganizerIds.includes(community.id)) {
      continue;
    }
    const dt = new Date(ev.eventDate);
    if (Number.isNaN(dt.getTime())) continue;
    const monthsDiff =
      (currentYear - dt.getUTCFullYear()) * 12 + (currentMonth - dt.getUTCMonth());
    if (monthsDiff >= 0 && monthsDiff < 12) {
      const idx = 11 - monthsDiff;
      const weight = ev.actualParticipants ?? ev.expectedParticipants ?? 25;
      buckets[idx] = (buckets[idx] ?? 0) + Math.max(20, weight);
    }
  }

  const hasAny = buckets.some((v) => v > 0);
  if (!hasAny) {
    // Base minimale déterministe pour éviter un graphe plat vide
    return [12, 8, 10, 6, 8, 5, 6, 5, 4, 4, 3, Math.max(4, Math.round(community.healthScore / 4))];
  }
  return buckets;
}

export function enrichPassportWithInactivityGaps(
  passport: CommunityPassport,
  now = new Date(),
): CommunityPassport {
  const hasGapAlready = passport.timeline.some((t) => t.kind === "inactivity_gap");
  if (hasGapAlready) return passport;

  const completedSorted = [...passport.events]
    .filter((ev) => ev.status === "completed")
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  const extraGaps: CommunityPassport["timeline"] = [];
  const MS_PER_DAY = 86_400_000;

  for (let i = 1; i < completedSorted.length; i += 1) {
    const prev = completedSorted[i - 1]!;
    const curr = completedSorted[i]!;
    const gapDays = Math.round(
      (Date.parse(curr.eventDate) - Date.parse(prev.eventDate)) / MS_PER_DAY,
    );
    if (gapDays >= 75) {
      extraGaps.push({
        id: `gap-${prev.id}-${curr.id}`,
        date: new Date(
          (Date.parse(prev.eventDate) + Date.parse(curr.eventDate)) / 2,
        ).toISOString(),
        kind: "inactivity_gap",
        title: `Période sans activité (${gapDays} jours)`,
        detail: `Intervalle détecté entre deux événements de ${passport.community.name}.`,
      });
    }
  }

  const lastCompleted = completedSorted[completedSorted.length - 1];
  if (lastCompleted) {
    const daysSinceLast = Math.floor(
      (now.getTime() - Date.parse(lastCompleted.eventDate)) / MS_PER_DAY,
    );
    const hasPlannedSoon = passport.events.some((ev) => ev.status === "planned");
    if (daysSinceLast >= 75) {
      extraGaps.push({
        id: `gap-current-${passport.community.id}`,
        date: now.toISOString(),
        kind: "inactivity_gap",
        title: `Silence opérationnel de ${daysSinceLast} jours`,
        detail: hasPlannedSoon
          ? `Aucune activité réalisée depuis ${daysSinceLast} jours, reprise prévue au calendrier.`
          : `Aucune activité réalisée ni planifiée depuis ${daysSinceLast} jours. Relance conseillée.`,
      });
    }
  }

  if (extraGaps.length === 0) return passport;

  const merged = [...passport.timeline, ...extraGaps].sort((a, b) =>
    b.date.localeCompare(a.date),
  );

  return {
    ...passport,
    timeline: merged,
  };
}
