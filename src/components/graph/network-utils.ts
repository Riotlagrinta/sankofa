import type { Community, CommunityDomain, EventItem } from "@/types/domain";

export const GRAPH_WIDTH = 560;
export const GRAPH_HEIGHT = 440;
export const IFT_CENTER_X = 280;
export const IFT_CENTER_Y = 220;
export const IFT_NODE_ID = "ift";

export type YearFilter = "all" | "2025" | "2026";
export type DomainFilter = "all" | CommunityDomain;

export const DOMAIN_LEGEND: ReadonlyArray<{
  domain: CommunityDomain;
  shortLabel: string;
  colorHex: string;
}> = [
  { domain: "ia", shortLabel: "IA & Data", colorHex: "#9B6BFF" },
  { domain: "web", shortLabel: "Web & Mobile", colorHex: "#4C8DFF" },
  { domain: "design", shortLabel: "Design", colorHex: "#F06FA8" },
  { domain: "cyber", shortLabel: "Cybersécurité", colorHex: "#C2455A" },
  { domain: "entre", shortLabel: "Entrepreneuriat", colorHex: "#F28C28" },
  { domain: "impact", shortLabel: "Impact social", colorHex: "#1E9E6A" },
];

export interface GraphNodeData {
  id: string;
  label: string;
  slug: string | null;
  domain: CommunityDomain | "ift";
  domainLabel: string;
  colorHex: string;
  radius: number;
  memberCount: number;
  healthScore: number;
  statusLabel: string;
  isPulse: boolean;
  isDimmed: boolean;
  nextEventTitle: string | null;
  nextEventDateLabel: string | null;
  x: number;
  y: number;
}

export interface GraphLinkData {
  id: string;
  sourceId: string;
  targetId: string;
  kind: "ift" | "coorg";
}

export function computeNodeRadius(memberCount: number): number {
  return Math.max(18, Math.min(34, Math.round(14 + Math.sqrt(Math.max(memberCount, 10)) * 1.15)));
}

export function formatShortEventDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Africa/Lome",
      day: "numeric",
      month: "short",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function buildDeterministicGraphData(
  communities: readonly Community[],
  events: readonly EventItem[],
  domainFilter: DomainFilter,
  yearFilter: YearFilter,
  referenceNowMs?: number,
): { nodes: GraphNodeData[]; links: GraphLinkData[] } {
  const nowMs = referenceNowMs ?? Date.now();
  const in30DaysMs = nowMs + 30 * 86_400_000;

  const eventsForYear =
    yearFilter === "all"
      ? events
      : events.filter((ev) => String(new Date(ev.eventDate).getUTCFullYear()) === yearFilter);

  const activeCommunityIdsForYear = new Set<string>();
  for (const ev of eventsForYear) {
    activeCommunityIdsForYear.add(ev.communityId);
    for (const coId of ev.coOrganizerIds) {
      activeCommunityIdsForYear.add(coId);
    }
  }

  const visibleCommunities = communities.filter((com) => {
    if (domainFilter !== "all" && com.domain !== domainFilter) return false;
    if (yearFilter !== "all" && !activeCommunityIdsForYear.has(com.id)) return false;
    return true;
  });

  const iftNode: GraphNodeData = {
    id: IFT_NODE_ID,
    label: "IFT",
    slug: null,
    domain: "ift",
    domainLabel: "Institut français du Togo",
    colorHex: "#FFFFFF",
    radius: 40,
    memberCount: 0,
    healthScore: 100,
    statusLabel: "Pôle central",
    isPulse: false,
    isDimmed: false,
    nextEventTitle: null,
    nextEventDateLabel: null,
    x: IFT_CENTER_X,
    y: IFT_CENTER_Y,
  };

  const total = Math.max(visibleCommunities.length, 1);
  const nodes: GraphNodeData[] = [iftNode];

  visibleCommunities.forEach((com, idx) => {
    const angle = (idx / total) * Math.PI * 2 - Math.PI / 2;
    const orbit = idx % 2 === 0 ? 150 : 126;
    const x = Math.round(IFT_CENTER_X + Math.cos(angle) * orbit);
    const y = Math.round(IFT_CENTER_Y + Math.sin(angle) * orbit);

    const relatedPlanned = events
      .filter(
        (ev) =>
          ev.status === "planned" &&
          (ev.communityId === com.id || ev.coOrganizerIds.includes(com.id)),
      )
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

    const nextEv = relatedPlanned[0] ?? null;
    const isPulse = relatedPlanned.some((ev) => {
      const evMs = Date.parse(ev.eventDate);
      return Number.isFinite(evMs) && evMs >= nowMs - 86_400_000 && evMs <= in30DaysMs;
    });

    nodes.push({
      id: com.id,
      label: com.name,
      slug: com.slug,
      domain: com.domain,
      domainLabel: com.domainLabel,
      colorHex: com.colorHex,
      radius: computeNodeRadius(com.memberCount),
      memberCount: com.memberCount,
      healthScore: com.healthScore,
      statusLabel:
        com.status === "conventioned"
          ? "Conventionnée"
          : com.status === "paused"
            ? "En pause"
            : com.status === "archived"
              ? "Archivée"
              : "Active",
      isPulse,
      isDimmed: com.healthScore < 40,
      nextEventTitle: nextEv ? nextEv.title : null,
      nextEventDateLabel: nextEv ? formatShortEventDate(nextEv.eventDate) : null,
      x,
      y,
    });
  });

  const visibleIds = new Set(nodes.map((n) => n.id));
  const links: GraphLinkData[] = [];
  const edgeKeys = new Set<string>();

  for (const com of visibleCommunities) {
    const key = `${IFT_NODE_ID}::${com.id}`;
    edgeKeys.add(key);
    links.push({
      id: key,
      sourceId: IFT_NODE_ID,
      targetId: com.id,
      kind: "ift",
    });
  }

  for (const ev of eventsForYear) {
    if (!visibleIds.has(ev.communityId)) continue;
    for (const coId of ev.coOrganizerIds) {
      if (!visibleIds.has(coId) || coId === ev.communityId) continue;
      const [firstId, secondId] =
        ev.communityId < coId ? [ev.communityId, coId] : [coId, ev.communityId];
      const key = `${firstId}::${secondId}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      links.push({
        id: key,
        sourceId: firstId,
        targetId: secondId,
        kind: "coorg",
      });
    }
  }

  return { nodes, links };
}
