import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { AppError } from "@/lib/api-error";
import { computeCommunityHealthScore } from "@/lib/health-score";
import { anonymizeDemographicCells, scopeDemographicCellsForRole } from "@/lib/security/anonymization";
import {
  assertCanProposeForCommunity,
  assertPermission,
  assertRole,
  canReadConfidential,
  sanitizeCommunityForActor,
} from "@/lib/security/rbac";
import type {
  ActorContext,
  AIFeedback,
  AILog,
  AuditLog,
  Checkin,
  Community,
  CommunityDomain,
  CommunityPassport,
  CommunityProposal,
  Convention,
  EventItem,
  EventReport,
  Goal,
  ImpactHighlight,
  ImpactSummaryData,
  KpiGlobal,
  KpiMonthlyPoint,
  MediaItem,
  NotificationItem,
  Participant,
  PortalSettings,
  Registration,
  SyncLog,
} from "@/types/domain";
import type {
  CheckinItemInput,
  CheckinSubmitResult,
  CommunityCreateInput,
  CommunityFilterInput,
  CommunityProposalInput,
  CommunityUpdateInput,
  ConventionCreateInput,
  ConventionUpdateInput,
  EventCreateInput,
  EventFilterInput,
  EventRegistrationInput,
  EventUpdateInput,
  ReportUpsertInput,
  ReportValidateInput,
  SankofaRepository,
  SearchArchivesResult,
} from "./repository";
import {
  computeConventionStatusFields,
  createInitialSeedState,
  type SankofaStoreState,
} from "./seed-data";

const DOMAIN_DEFAULTS: Record<CommunityDomain, { label: string; colorHex: string }> = {
  ia: { label: "IA et Data", colorHex: "#9B6BFF" },
  web: { label: "Web et Mobile", colorHex: "#4C8DFF" },
  design: { label: "Design et création", colorHex: "#F06FA8" },
  cyber: { label: "Cybersécurité", colorHex: "#C2455A" },
  entre: { label: "Entrepreneuriat tech", colorHex: "#F28C28" },
  impact: { label: "Impact social", colorHex: "#1E9E6A" },
};

const STORE_FILE_PATH = path.join(os.tmpdir(), "sankofa-demo-store.json");

const globalStoreHost = globalThis as typeof globalThis & {
  __sankofaStore?: SankofaStoreState;
  __sankofaStoreLoaded?: boolean;
  __sankofaWriteQueue?: Promise<void>;
  __sankofaLocalRepo?: LocalSankofaRepository;
};

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72) || `item-${randomUUID().slice(0, 8)}`;
}

function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const top = prev[j] ?? i;
      const left = curr[j - 1] ?? j;
      const diag = prev[j - 1] ?? 0;
      curr[j] = Math.min(top + 1, left + 1, diag + cost);
    }
    prev = curr;
  }
  return prev[b.length] ?? Math.max(a.length, b.length);
}

export function fuzzyMatchesText(haystack: string, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  const text = normalizeSearchText(haystack);
  if (text.includes(q)) return true;

  const queryTokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return true;
  const textTokens = text.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

  return queryTokens.every((qt) => {
    if (text.includes(qt)) return true;
    const maxDist = qt.length >= 7 ? 2 : qt.length >= 4 ? 1 : 0;
    if (maxDist === 0) return false;
    return textTokens.some((tt) => Math.abs(tt.length - qt.length) <= maxDist && levenshtein(tt, qt) <= maxDist);
  });
}

async function loadStateFromDiskIfNeeded(): Promise<SankofaStoreState> {
  if (globalStoreHost.__sankofaStore && globalStoreHost.__sankofaStoreLoaded) {
    return globalStoreHost.__sankofaStore;
  }

  try {
    const raw = await readFile(STORE_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as SankofaStoreState;
    if (Array.isArray(parsed.communities) && Array.isArray(parsed.events)) {
      globalStoreHost.__sankofaStore = parsed;
      globalStoreHost.__sankofaStoreLoaded = true;
      return parsed;
    }
  } catch {
    // Absence du fichier ou environnement restreint : fallback seed en mémoire
  }

  const fresh = createInitialSeedState();
  globalStoreHost.__sankofaStore = fresh;
  globalStoreHost.__sankofaStoreLoaded = true;
  return fresh;
}

function enqueueDiskPersist(state: SankofaStoreState): Promise<void> {
  const snapshot = JSON.stringify(state);
  const current = globalStoreHost.__sankofaWriteQueue ?? Promise.resolve();
  const next = current
    .then(async () => {
      try {
        await mkdir(path.dirname(STORE_FILE_PATH), { recursive: true });
        await writeFile(STORE_FILE_PATH, snapshot, "utf8");
      } catch {
        // Fallback silencieux mémoire en cas d'EROFS (ex: Vercel edge/read-only)
      }
    })
    .catch(() => {
      // Garde la chaîne résiliente
    });
  globalStoreHost.__sankofaWriteQueue = next;
  return next;
}

function enrichConvention(conv: Convention, communities: readonly Community[]): Convention {
  const com = communities.find((c) => c.id === conv.communityId);
  const computed = computeConventionStatusFields(conv);
  return {
    ...conv,
    communityName: com?.name ?? conv.communityName,
    communitySlug: com?.slug ?? conv.communitySlug,
    computedStatus: computed.computedStatus,
    daysRemaining: computed.daysRemaining,
  };
}

export class LocalSankofaRepository implements SankofaRepository {
  public readonly mode = "local" as const;

  private async getState(): Promise<SankofaStoreState> {
    return loadStateFromDiskIfNeeded();
  }

  private async commitState(state: SankofaStoreState): Promise<void> {
    globalStoreHost.__sankofaStore = state;
    globalStoreHost.__sankofaStoreLoaded = true;
    await enqueueDiskPersist(state);
  }

  private recalculateCommunityHealth(state: SankofaStoreState, communityId: string): void {
    const idx = state.communities.findIndex((c) => c.id === communityId);
    if (idx < 0) return;
    const community = state.communities[idx];
    if (!community) return;

    const relatedEvents = state.events.filter(
      (ev) => ev.communityId === community.id || ev.coOrganizerIds.includes(community.id),
    );
    const relatedReports = state.reports.filter((rep) =>
      relatedEvents.some((ev) => ev.id === rep.eventId),
    );
    const convs = state.conventions
      .filter((c) => c.communityId === community.id)
      .map((c) => enrichConvention(c, state.communities))
      .sort((a, b) => b.expiresAt.localeCompare(a.expiresAt));
    const latestConv = convs[0];

    const result = computeCommunityHealthScore({
      communityName: community.name,
      memberCount: community.memberCount,
      events: relatedEvents,
      reports: relatedReports,
      conventionStatus: latestConv ? latestConv.computedStatus : "none",
      previousScore: community.healthScore,
    });

    state.communities[idx] = {
      ...community,
      healthScore: result.score,
      healthTrend: result.trend,
      healthBreakdown: result.breakdown,
      healthUpdatedAt: new Date().toISOString(),
    };
  }

  private pushAudit(
    state: SankofaStoreState,
    actor: ActorContext,
    action: string,
    entity: string,
    entityId: string,
    metadata: Record<string, unknown> = {},
  ): AuditLog {
    const entry: AuditLog = {
      id: randomUUID(),
      actorId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action,
      entity,
      entityId,
      metadata,
      createdAt: new Date().toISOString(),
    };
    state.auditLogs.unshift(entry);
    if (state.auditLogs.length > 500) {
      state.auditLogs.length = 500;
    }
    return entry;
  }

  public async getRawStateSnapshot(): Promise<SankofaStoreState> {
    return this.getState();
  }

  public async listCommunities(
    actor: ActorContext,
    filter?: CommunityFilterInput,
  ): Promise<Community[]> {
    const state = await this.getState();
    const staff = canReadConfidential(actor);

    return state.communities
      .filter((c) => {
        if (!staff && c.status === "archived") return false;
        if (filter?.domain && filter.domain !== "all" && c.domain !== filter.domain) return false;
        if (filter?.status && filter.status !== "all" && c.status !== filter.status) return false;
        if (filter?.q) {
          const hay = `${c.name} ${c.domainLabel} ${c.description} ${c.tags.join(" ")}`;
          if (!fuzzyMatchesText(hay, filter.q)) return false;
        }
        return true;
      })
      .map((c) => sanitizeCommunityForActor(c, actor));
  }

  public async getCommunityBySlug(
    actor: ActorContext,
    slug: string,
  ): Promise<Community | null> {
    const state = await this.getState();
    const com = state.communities.find((c) => c.slug === slug);
    if (!com) return null;
    if (com.status === "archived" && !canReadConfidential(actor)) {
      return null;
    }
    return sanitizeCommunityForActor(com, actor);
  }

  public async getCommunityPassport(
    actor: ActorContext,
    slug: string,
  ): Promise<CommunityPassport | null> {
    const state = await this.getState();
    const community = await this.getCommunityBySlug(actor, slug);
    if (!community) return null;

    const staff = canReadConfidential(actor);
    const events = state.events
      .filter(
        (ev) =>
          (ev.communityId === community.id || ev.coOrganizerIds.includes(community.id)) &&
          (ev.isPublic || staff),
      )
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));

    const eventIds = new Set(events.map((e) => e.id));
    const reports = state.reports.filter(
      (r) => eventIds.has(r.eventId) && (staff || r.status === "public"),
    );

    const conventions = staff
      ? state.conventions
          .filter((c) => c.communityId === community.id)
          .map((c) => enrichConvention(c, state.communities))
      : [];

    const media = state.media.filter(
      (m) => eventIds.has(m.eventId) && (staff || (m.consentConfirmed && m.status === "approved")),
    );

    const timeline: CommunityPassport["timeline"] = [];
    if (community.firstContactAt) {
      timeline.push({
        id: `fc-${community.id}`,
        date: `${community.firstContactAt}T09:00:00.000Z`,
        kind: "first_contact",
        title: "Premier contact avec l'IFT",
        detail: `Intégration de ${community.name} dans le réseau des communautés partenaires.`,
      });
    }

    for (const conv of conventions) {
      timeline.push({
        id: `conv-${conv.id}`,
        date: `${conv.startsAt}T09:00:00.000Z`,
        kind: "convention",
        title: conv.title,
        detail: `Statut : ${conv.computedStatus} (échéance ${conv.expiresAt})`,
        href: "/admin",
      });
    }

    for (const ev of events) {
      timeline.push({
        id: `ev-${ev.id}`,
        date: ev.eventDate,
        kind: "event",
        title: ev.title,
        detail: `${ev.locationName}${ev.actualParticipants ? ` · ${ev.actualParticipants} présents` : ""}`,
        href: `/agenda?event=${ev.slug}`,
      });
    }

    for (const rep of reports) {
      timeline.push({
        id: `rep-${rep.id}`,
        date: rep.validatedAt ?? rep.updatedAt,
        kind: "report",
        title: "Compte rendu archivé",
        detail: rep.summary.slice(0, 140),
        href: `/agenda`,
      });
    }

    timeline.sort((a, b) => b.date.localeCompare(a.date));

    return {
      community,
      events,
      reports,
      conventions,
      media,
      timeline,
    };
  }

  public async createCommunity(
    actor: ActorContext,
    input: CommunityCreateInput,
  ): Promise<Community> {
    assertPermission(actor, "communities:write", "la création d'une communauté");
    const state = await this.getState();

    const baseSlug = input.slug ?? slugify(input.name);
    let slug = baseSlug;
    let suffix = 2;
    while (state.communities.some((c) => c.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const nowIso = new Date().toISOString();
    const defaults = DOMAIN_DEFAULTS[input.domain];
    const newId = randomUUID();

    const initialHealth = computeCommunityHealthScore({
      communityName: input.name,
      memberCount: input.memberCount,
      events: [],
      reports: [],
      conventionStatus: "none",
    });

    const created: Community = {
      id: newId,
      slug,
      name: input.name,
      domain: input.domain,
      domainLabel: input.domainLabel ?? defaults.label,
      description: input.description,
      summaryAi: null,
      colorHex: input.colorHex ?? defaults.colorHex,
      status: input.status,
      memberCount: input.memberCount,
      contactName: input.contactName ?? null,
      contactEmail: input.contactEmail ?? null,
      contactPhone: input.contactPhone ?? null,
      preferredChannel: input.preferredChannel ?? null,
      tags: input.tags,
      links: input.links,
      healthScore: initialHealth.score,
      healthTrend: initialHealth.trend,
      healthBreakdown: initialHealth.breakdown,
      healthUpdatedAt: nowIso,
      firstContactAt: input.firstContactAt ?? nowIso.slice(0, 10),
      notionPageId: null,
      lastSyncedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.communities.push(created);
    this.pushAudit(state, actor, "community.created", "community", created.id, {
      name: created.name,
      slug: created.slug,
    });
    await this.commitState(state);
    return { ...created };
  }

  public async updateCommunity(
    actor: ActorContext,
    slug: string,
    input: CommunityUpdateInput,
  ): Promise<Community> {
    assertPermission(actor, "communities:write", "la modification d'une communauté");
    const state = await this.getState();
    const idx = state.communities.findIndex((c) => c.slug === slug);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }
    const existing = state.communities[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }

    const updated: Community = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.domain !== undefined
        ? {
            domain: input.domain,
            domainLabel: input.domainLabel ?? DOMAIN_DEFAULTS[input.domain].label,
            colorHex: input.colorHex ?? DOMAIN_DEFAULTS[input.domain].colorHex,
          }
        : {}),
      ...(input.domainLabel !== undefined ? { domainLabel: input.domainLabel } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.colorHex !== undefined ? { colorHex: input.colorHex } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.memberCount !== undefined ? { memberCount: input.memberCount } : {}),
      ...(input.contactName !== undefined ? { contactName: input.contactName } : {}),
      ...(input.contactEmail !== undefined ? { contactEmail: input.contactEmail } : {}),
      ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
      ...(input.preferredChannel !== undefined ? { preferredChannel: input.preferredChannel } : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ...(input.links !== undefined ? { links: { ...existing.links, ...input.links } } : {}),
      ...(input.firstContactAt !== undefined ? { firstContactAt: input.firstContactAt } : {}),
      updatedAt: new Date().toISOString(),
    };

    state.communities[idx] = updated;
    this.recalculateCommunityHealth(state, updated.id);
    this.pushAudit(state, actor, "community.updated", "community", updated.id, {
      slug: updated.slug,
      fields: Object.keys(input),
    });
    await this.commitState(state);
    return { ...(state.communities[idx] ?? updated) };
  }

  public async deleteCommunity(
    actor: ActorContext,
    slug: string,
  ): Promise<{ deleted: boolean }> {
    assertPermission(actor, "communities:write", "l'archivage d'une communauté");
    const state = await this.getState();
    const idx = state.communities.findIndex((c) => c.slug === slug);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }
    const existing = state.communities[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }
    state.communities[idx] = {
      ...existing,
      status: "archived",
      updatedAt: new Date().toISOString(),
    };
    this.pushAudit(state, actor, "community.archived", "community", existing.id, { slug });
    await this.commitState(state);
    return { deleted: true };
  }

  public async listProposals(actor: ActorContext, slug?: string): Promise<CommunityProposal[]> {
    assertRole(actor, ["admin", "direction", "member"], "les propositions communautaires");
    const state = await this.getState();
    let targetCommunityId: string | null = null;
    if (slug) {
      const com = state.communities.find((c) => c.slug === slug);
      if (!com) throw new AppError("NOT_FOUND", "Communauté introuvable.");
      targetCommunityId = com.id;
    }

    return state.proposals.filter((p) => {
      if (targetCommunityId && p.communityId !== targetCommunityId) return false;
      if (actor.role === "member") {
        return p.communityId === actor.communityId;
      }
      return true;
    });
  }

  public async createProposal(
    actor: ActorContext,
    slug: string,
    input: CommunityProposalInput,
  ): Promise<CommunityProposal> {
    const state = await this.getState();
    const community = state.communities.find((c) => c.slug === slug);
    if (!community) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }
    assertCanProposeForCommunity(actor, community.id);

    const proposal: CommunityProposal = {
      id: randomUUID(),
      communityId: community.id,
      submittedByEmail: actor.email ?? "responsable@communaute.tg",
      proposalType: input.proposalType,
      payload: input.payload,
      status: "pending",
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    };

    state.proposals.unshift(proposal);
    this.pushAudit(state, actor, "proposal.created", "community", community.id, {
      proposalId: proposal.id,
      proposalType: proposal.proposalType,
    });
    await this.commitState(state);
    return { ...proposal };
  }

  public async reviewProposal(
    actor: ActorContext,
    slug: string,
    proposalId: string,
    decision: "approved" | "rejected",
  ): Promise<CommunityProposal> {
    assertPermission(actor, "proposals:review", "la validation des propositions");
    const state = await this.getState();
    const community = state.communities.find((c) => c.slug === slug);
    if (!community) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }
    const idx = state.proposals.findIndex(
      (p) => p.id === proposalId && p.communityId === community.id,
    );
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Proposition introuvable.");
    }
    const existing = state.proposals[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Proposition introuvable.");
    }

    const updated: CommunityProposal = {
      ...existing,
      status: decision,
      reviewedBy: actor.userId,
      reviewedAt: new Date().toISOString(),
    };
    state.proposals[idx] = updated;

    if (decision === "approved" && updated.proposalType === "profile_update") {
      const desc = updated.payload.description;
      const memberCount = updated.payload.memberCount;
      const comIdx = state.communities.findIndex((c) => c.id === community.id);
      if (comIdx >= 0 && state.communities[comIdx]) {
        state.communities[comIdx] = {
          ...state.communities[comIdx],
          ...(typeof desc === "string" && desc.trim() ? { description: desc.trim() } : {}),
          ...(typeof memberCount === "number" && memberCount >= 0 ? { memberCount } : {}),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    this.pushAudit(state, actor, `proposal.${decision}`, "community", community.id, {
      proposalId,
    });
    await this.commitState(state);
    return { ...updated };
  }

  public async listEvents(
    actor: ActorContext,
    filter?: EventFilterInput,
  ): Promise<EventItem[]> {
    const state = await this.getState();
    const staff = canReadConfidential(actor);
    const domainCommunities = filter?.domain && filter.domain !== "all"
      ? new Set(state.communities.filter((c) => c.domain === filter.domain).map((c) => c.id))
      : null;

    return state.events
      .filter((ev) => {
        if (!staff && !ev.isPublic) return false;
        if (filter?.communityId && ev.communityId !== filter.communityId && !ev.coOrganizerIds.includes(filter.communityId)) {
          return false;
        }
        if (domainCommunities && !domainCommunities.has(ev.communityId)) {
          return false;
        }
        if (filter?.status && filter.status !== "all" && ev.status !== filter.status) {
          return false;
        }
        if (filter?.year) {
          const evYear = new Date(ev.eventDate).getUTCFullYear();
          if (evYear !== filter.year) return false;
        }
        return true;
      })
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate))
      .map((e) => ({ ...e, coOrganizerIds: [...e.coOrganizerIds] }));
  }

  public async getEventByIdOrSlug(
    actor: ActorContext,
    idOrSlug: string,
  ): Promise<EventItem | null> {
    const state = await this.getState();
    const ev = state.events.find(
      (e) => e.id === idOrSlug || e.slug === idOrSlug || e.qrToken === idOrSlug,
    );
    if (!ev) return null;
    if (!ev.isPublic && !canReadConfidential(actor)) return null;
    return { ...ev, coOrganizerIds: [...ev.coOrganizerIds] };
  }

  public async createEvent(actor: ActorContext, input: EventCreateInput): Promise<EventItem> {
    assertPermission(actor, "events:write", "la création d'un événement");
    const state = await this.getState();

    const com = state.communities.find((c) => c.id === input.communityId);
    if (!com) {
      throw new AppError("VALIDATION_ERROR", "Communauté organisatrice introuvable.");
    }

    // Détection de conflit de salle/horaire IFT
    if (!input.forceRoomConflict && !input.forceOverlap) {
      const targetStart = new Date(input.eventDate).getTime();
      const targetEnd = input.endDate ? new Date(input.endDate).getTime() : targetStart + 3 * 3_600_000;
      const roomConflict = state.events.find((ev) => {
        if (ev.status === "cancelled") return false;
        if (normalizeSearchText(ev.locationName) !== normalizeSearchText(input.locationName)) {
          return false;
        }
        const evStart = new Date(ev.eventDate).getTime();
        const evEnd = ev.endDate ? new Date(ev.endDate).getTime() : evStart + 3 * 3_600_000;
        return targetStart < evEnd && targetEnd > evStart;
      });

      if (roomConflict) {
        throw new AppError(
          "CONFLICT",
          `Conflit de réservation détecté à « ${input.locationName} » avec l'événement « ${roomConflict.title} ».`,
          { conflictingEventId: roomConflict.id, conflictingTitle: roomConflict.title },
        );
      }
    }

    const baseSlug = input.slug ?? slugify(input.title);
    let slug = baseSlug;
    let suffix = 2;
    while (state.events.some((e) => e.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const nowIso = new Date().toISOString();
    const created: EventItem = {
      id: randomUUID(),
      slug,
      communityId: input.communityId,
      coOrganizerIds: input.coOrganizerIds.filter((cid) => cid !== input.communityId),
      title: input.title,
      description: input.description,
      eventFormat: input.eventFormat,
      eventDate: input.eventDate,
      endDate: input.endDate ?? null,
      locationName: input.locationName,
      neighborhood: input.neighborhood,
      capacity: input.capacity ?? null,
      isPublic: input.isPublic,
      status: input.status,
      recurrenceRule: input.recurrenceRule ?? null,
      qrToken: `qr-${randomUUID().replace(/-/g, "").slice(0, 16)}`,
      checkinOpen: input.checkinOpen,
      coverImage: input.coverImage ?? null,
      registrationUrl: input.registrationUrl ?? null,
      onlineUrl: input.onlineUrl ?? null,
      expectedParticipants: input.expectedParticipants,
      actualParticipants: input.actualParticipants ?? null,
      youth1530Count: input.youth1530Count ?? null,
      womenCount: input.womenCount ?? null,
      notionPageId: null,
      notionLastEditedAt: null,
      syncStatus: "pending",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.events.unshift(created);
    this.recalculateCommunityHealth(state, created.communityId);
    for (const coId of created.coOrganizerIds) {
      this.recalculateCommunityHealth(state, coId);
    }
    this.pushAudit(state, actor, "event.created", "event", created.id, {
      title: created.title,
      locationName: created.locationName,
    });
    await this.commitState(state);
    return { ...created };
  }

  public async updateEvent(
    actor: ActorContext,
    id: string,
    input: EventUpdateInput,
  ): Promise<EventItem> {
    assertPermission(actor, "events:write", "la mise à jour d'un événement");
    const state = await this.getState();
    const idx = state.events.findIndex((e) => e.id === id);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    const existing = state.events[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }

    const updated: EventItem = {
      ...existing,
      ...(input.communityId !== undefined ? { communityId: input.communityId } : {}),
      ...(input.coOrganizerIds !== undefined ? { coOrganizerIds: input.coOrganizerIds } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.eventFormat !== undefined ? { eventFormat: input.eventFormat } : {}),
      ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.locationName !== undefined ? { locationName: input.locationName } : {}),
      ...(input.neighborhood !== undefined ? { neighborhood: input.neighborhood } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.recurrenceRule !== undefined ? { recurrenceRule: input.recurrenceRule } : {}),
      ...(input.checkinOpen !== undefined ? { checkinOpen: input.checkinOpen } : {}),
      ...(input.coverImage !== undefined ? { coverImage: input.coverImage } : {}),
      ...(input.registrationUrl !== undefined ? { registrationUrl: input.registrationUrl } : {}),
      ...(input.onlineUrl !== undefined ? { onlineUrl: input.onlineUrl } : {}),
      ...(input.expectedParticipants !== undefined
        ? { expectedParticipants: input.expectedParticipants }
        : {}),
      ...(input.actualParticipants !== undefined
        ? { actualParticipants: input.actualParticipants }
        : {}),
      ...(input.youth1530Count !== undefined ? { youth1530Count: input.youth1530Count } : {}),
      ...(input.womenCount !== undefined ? { womenCount: input.womenCount } : {}),
      syncStatus: "pending",
      updatedAt: new Date().toISOString(),
    };

    if (
      updated.actualParticipants !== null &&
      ((updated.youth1530Count !== null && updated.youth1530Count > updated.actualParticipants) ||
        (updated.womenCount !== null && updated.womenCount > updated.actualParticipants))
    ) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Les sous-comptages jeunes/femmes ne peuvent pas dépasser l'effectif total.",
      );
    }

    state.events[idx] = updated;
    this.recalculateCommunityHealth(state, updated.communityId);
    for (const coId of updated.coOrganizerIds) {
      this.recalculateCommunityHealth(state, coId);
    }
    this.pushAudit(state, actor, "event.updated", "event", updated.id, {
      fields: Object.keys(input),
    });
    await this.commitState(state);
    return { ...updated };
  }

  public async deleteEvent(actor: ActorContext, id: string): Promise<{ deleted: boolean }> {
    assertPermission(actor, "events:write", "la suppression d'un événement");
    const state = await this.getState();
    const idx = state.events.findIndex((e) => e.id === id);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    const removed = state.events[idx];
    if (!removed) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    state.events.splice(idx, 1);
    state.reports = state.reports.filter((r) => r.eventId !== id);
    this.recalculateCommunityHealth(state, removed.communityId);
    this.pushAudit(state, actor, "event.deleted", "event", id, { title: removed.title });
    await this.commitState(state);
    return { deleted: true };
  }

  public async registerForEvent(
    _actor: ActorContext,
    eventId: string,
    input: EventRegistrationInput,
  ): Promise<Registration> {
    const state = await this.getState();
    const event = state.events.find((e) => e.id === eventId);
    if (!event || !event.isPublic) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    if (event.status !== "planned") {
      throw new AppError(
        "VALIDATION_ERROR",
        "Les inscriptions sont uniquement ouvertes pour les événements à venir.",
      );
    }

    const emailHash = createHash("sha256")
      .update(input.email.trim().toLowerCase())
      .digest("hex");

    const duplicate = state.registrations.find(
      (r) => r.eventId === eventId && r.emailHash === emailHash && r.status !== "cancelled",
    );
    if (duplicate) {
      throw new AppError("CONFLICT", "Vous êtes déjà inscrit(e) à cet événement.");
    }

    const confirmedCount = state.registrations.filter(
      (r) => r.eventId === eventId && r.status === "confirmed",
    ).length;

    const status: Registration["status"] =
      event.capacity !== null && confirmedCount >= event.capacity ? "waitlist" : "confirmed";

    const registration: Registration = {
      id: randomUUID(),
      eventId,
      fullName: input.fullName,
      emailHash,
      status,
      createdAt: new Date().toISOString(),
    };
    state.registrations.push(registration);
    await this.commitState(state);
    return { ...registration };
  }

  public async listCheckins(actor: ActorContext, eventId: string): Promise<Checkin[]> {
    assertPermission(actor, "checkins:read_raw", "les données de présence terrain");
    const state = await this.getState();
    return state.checkins.filter((c) => c.eventId === eventId);
  }

  public async submitCheckins(
    actor: ActorContext,
    eventId: string,
    items: CheckinItemInput[],
  ): Promise<CheckinSubmitResult> {
    const state = await this.getState();
    const evIdx = state.events.findIndex((e) => e.id === eventId);
    if (evIdx < 0) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    const event = state.events[evIdx];
    if (!event) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    if (!event.isPublic && !canReadConfidential(actor)) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }

    if (!event.checkinOpen && actor.role !== "admin") {
      throw new AppError(
        "FORBIDDEN",
        "Le check-in QR n'est pas ouvert pour cet événement.",
      );
    }

    let insertedCount = 0;
    let duplicateCount = 0;
    const inserted: Checkin[] = [];

    for (const item of items) {
      const exists = state.checkins.some(
        (c) => c.clientCheckinId === item.clientCheckinId,
      );
      if (exists) {
        duplicateCount += 1;
        continue;
      }

      const record: Checkin = {
        id: randomUUID(),
        eventId,
        clientCheckinId: item.clientCheckinId,
        ageGroup: item.ageGroup,
        gender: item.gender,
        checkedAt: item.checkedAt ?? new Date().toISOString(),
      };
      state.checkins.push(record);
      inserted.push(record);
      insertedCount += 1;
    }

    const totalForEvent = state.checkins.filter((c) => c.eventId === eventId);
    const youthCount = totalForEvent.filter(
      (c) => c.ageGroup === "15_24" || c.ageGroup === "25_30",
    ).length;
    const womenCount = totalForEvent.filter((c) => c.gender === "female").length;

    if (insertedCount > 0) {
      state.events[evIdx] = {
        ...event,
        actualParticipants: Math.max(event.actualParticipants ?? 0, totalForEvent.length),
        youth1530Count: Math.max(event.youth1530Count ?? 0, youthCount),
        womenCount: Math.max(event.womenCount ?? 0, womenCount),
        updatedAt: new Date().toISOString(),
      };
      await this.commitState(state);
    }

    return {
      insertedCount,
      duplicateCount,
      totalCheckins: totalForEvent.length,
      checkins: inserted,
    };
  }

  public async listReports(actor: ActorContext, eventId?: string): Promise<EventReport[]> {
    const state = await this.getState();
    const staff = canReadConfidential(actor);

    return state.reports
      .filter((r) => {
        if (eventId && r.eventId !== eventId) return false;
        if (!staff && r.status !== "public") return false;
        return true;
      })
      .map((r) => ({ ...r }));
  }

  public async getReportById(actor: ActorContext, id: string): Promise<EventReport | null> {
    const state = await this.getState();
    const report = state.reports.find((r) => r.id === id);
    if (!report) return null;
    if (!canReadConfidential(actor) && report.status !== "public") {
      return null;
    }
    return { ...report };
  }

  public async upsertReport(actor: ActorContext, input: ReportUpsertInput): Promise<EventReport> {
    assertPermission(actor, "reports:write", "l'édition d'un compte rendu");
    const state = await this.getState();
    const ev = state.events.find((e) => e.id === input.eventId);
    if (!ev) {
      throw new AppError("NOT_FOUND", "Événement associé introuvable.");
    }

    const nowIso = new Date().toISOString();
    const existingIdx = state.reports.findIndex((r) => r.eventId === input.eventId);

    if (existingIdx >= 0) {
      const existing = state.reports[existingIdx];
      if (!existing) {
        throw new AppError("NOT_FOUND", "Compte rendu introuvable.");
      }

      state.reportVersions.push({
        id: randomUUID(),
        reportId: existing.id,
        version: existing.version,
        snapshot: {
          summary: existing.summary,
          highlights: existing.highlights,
          difficulties: existing.difficulties,
          recommendations: existing.recommendations,
          lessonsLearned: existing.lessonsLearned,
          nextActions: existing.nextActions,
          status: existing.status,
        },
        editedBy: actor.userId,
        createdAt: nowIso,
      });

      const updated: EventReport = {
        ...existing,
        version: existing.version + 1,
        summary: input.summary,
        highlights: input.highlights,
        difficulties: input.difficulties,
        recommendations: input.recommendations,
        lessonsLearned: input.lessonsLearned,
        nextActions: input.nextActions,
        detectedMetrics: input.detectedMetrics,
        sourceType: input.sourceType,
        aiGenerated: input.aiGenerated,
        aiModel: input.aiModel ?? existing.aiModel,
        status: input.status ?? existing.status,
        updatedAt: nowIso,
      };
      state.reports[existingIdx] = updated;
      this.pushAudit(state, actor, "report.updated", "report", updated.id, {
        eventId: input.eventId,
        version: updated.version,
      });
      await this.commitState(state);
      return { ...updated };
    }

    const created: EventReport = {
      id: randomUUID(),
      eventId: input.eventId,
      version: 1,
      status: input.status ?? "draft",
      summary: input.summary,
      highlights: input.highlights,
      difficulties: input.difficulties,
      recommendations: input.recommendations,
      lessonsLearned: input.lessonsLearned,
      nextActions: input.nextActions,
      detectedMetrics: input.detectedMetrics,
      sourceType: input.sourceType,
      aiGenerated: input.aiGenerated,
      aiModel: input.aiModel ?? null,
      validatedBy: null,
      validatedByName: null,
      validatedAt: null,
      notionPageId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.reports.unshift(created);
    this.pushAudit(state, actor, "report.created", "report", created.id, {
      eventId: input.eventId,
      aiGenerated: created.aiGenerated,
    });
    await this.commitState(state);
    return { ...created };
  }

  public async validateReport(
    actor: ActorContext,
    id: string,
    input: ReportValidateInput,
  ): Promise<EventReport> {
    assertPermission(actor, "reports:validate", "la validation d'un compte rendu");
    const state = await this.getState();
    const idx = state.reports.findIndex((r) => r.id === id);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Compte rendu introuvable.");
    }
    const existing = state.reports[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Compte rendu introuvable.");
    }

    const nowIso = new Date().toISOString();
    const updated: EventReport = {
      ...existing,
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.highlights !== undefined ? { highlights: input.highlights } : {}),
      ...(input.difficulties !== undefined ? { difficulties: input.difficulties } : {}),
      ...(input.recommendations !== undefined ? { recommendations: input.recommendations } : {}),
      ...(input.lessonsLearned !== undefined ? { lessonsLearned: input.lessonsLearned } : {}),
      ...(input.nextActions !== undefined ? { nextActions: input.nextActions } : {}),
      ...(input.detectedMetrics !== undefined ? { detectedMetrics: input.detectedMetrics } : {}),
      status: input.publishPublic ? "public" : "validated",
      validatedBy: actor.userId,
      validatedByName: actor.fullName,
      validatedAt: nowIso,
      updatedAt: nowIso,
    };
    state.reports[idx] = updated;

    // Synchroniser aussi les effectifs validés sur l'événement associé si fournis
    const evIdx = state.events.findIndex((e) => e.id === updated.eventId);
    if (evIdx >= 0 && state.events[evIdx]) {
      const ev = state.events[evIdx];
      const dm = updated.detectedMetrics;
      state.events[evIdx] = {
        ...ev,
        status: "completed",
        ...(dm.actualParticipants !== undefined ? { actualParticipants: dm.actualParticipants } : {}),
        ...(dm.youth1530 !== undefined ? { youth1530Count: dm.youth1530 } : {}),
        ...(dm.womenCount !== undefined ? { womenCount: dm.womenCount } : {}),
        syncStatus: "pending",
        updatedAt: nowIso,
      };
      this.recalculateCommunityHealth(state, ev.communityId);
    }

    this.pushAudit(state, actor, "report.validated", "report", updated.id, {
      status: updated.status,
      validatedByName: actor.fullName,
    });
    await this.commitState(state);
    return { ...updated };
  }

  public async listConventions(actor: ActorContext): Promise<Convention[]> {
    assertPermission(actor, "conventions:read", "les conventions confidentielles");
    const state = await this.getState();
    return state.conventions
      .map((c) => enrichConvention(c, state.communities))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }

  public async getConventionById(actor: ActorContext, id: string): Promise<Convention | null> {
    assertPermission(actor, "conventions:read", "une convention confidentielle");
    const state = await this.getState();
    const conv = state.conventions.find((c) => c.id === id);
    if (!conv) return null;
    return enrichConvention(conv, state.communities);
  }

  public async createConvention(
    actor: ActorContext,
    input: ConventionCreateInput,
  ): Promise<Convention> {
    assertPermission(actor, "conventions:write", "la création d'une convention");
    const state = await this.getState();
    const com = state.communities.find((c) => c.id === input.communityId);
    if (!com) {
      throw new AppError("VALIDATION_ERROR", "Communauté introuvable.");
    }

    const nowIso = new Date().toISOString();
    const computed = computeConventionStatusFields({
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      statusOverride: input.statusOverride ?? null,
    });

    const created: Convention = {
      id: randomUUID(),
      communityId: input.communityId,
      communityName: com.name,
      communitySlug: com.slug,
      title: input.title,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      statusOverride: input.statusOverride ?? null,
      computedStatus: computed.computedStatus,
      daysRemaining: computed.daysRemaining,
      alertDays: input.alertDays,
      documentPath: input.documentPath ?? null,
      renewalNotes: input.renewalNotes,
      reminderSentAt: null,
      parentConventionId: input.parentConventionId ?? null,
      notionPageId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.conventions.push(created);
    this.recalculateCommunityHealth(state, created.communityId);
    this.pushAudit(state, actor, "convention.created", "convention", created.id, {
      title: created.title,
      communityId: created.communityId,
    });
    await this.commitState(state);
    return { ...created };
  }

  public async updateConvention(
    actor: ActorContext,
    id: string,
    input: ConventionUpdateInput,
  ): Promise<Convention> {
    assertPermission(actor, "conventions:write", "la modification d'une convention");
    const state = await this.getState();
    const idx = state.conventions.findIndex((c) => c.id === id);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Convention introuvable.");
    }
    const existing = state.conventions[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Convention introuvable.");
    }

    const nextStarts = input.startsAt ?? existing.startsAt;
    const nextExpires = input.expiresAt ?? existing.expiresAt;
    if (nextExpires < nextStarts) {
      throw new AppError(
        "VALIDATION_ERROR",
        "La date d'expiration doit être postérieure ou égale à la date de début.",
      );
    }

    const merged: Convention = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      startsAt: nextStarts,
      expiresAt: nextExpires,
      ...(input.statusOverride !== undefined ? { statusOverride: input.statusOverride } : {}),
      ...(input.alertDays !== undefined ? { alertDays: input.alertDays } : {}),
      ...(input.documentPath !== undefined ? { documentPath: input.documentPath } : {}),
      ...(input.renewalNotes !== undefined ? { renewalNotes: input.renewalNotes } : {}),
      ...(input.reminderSentAt !== undefined ? { reminderSentAt: input.reminderSentAt } : {}),
      updatedAt: new Date().toISOString(),
    };

    const enriched = enrichConvention(merged, state.communities);
    state.conventions[idx] = enriched;
    this.recalculateCommunityHealth(state, enriched.communityId);
    this.pushAudit(state, actor, "convention.updated", "convention", enriched.id, {
      fields: Object.keys(input),
    });
    await this.commitState(state);
    return { ...enriched };
  }

  public async recordConventionReminder(actor: ActorContext, id: string): Promise<Convention> {
    assertPermission(actor, "conventions:write", "l'envoi d'une relance de convention");
    return this.updateConvention(actor, id, {
      reminderSentAt: new Date().toISOString(),
    });
  }

  public async getConventionSignedUrl(
    actor: ActorContext,
    id: string,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    assertPermission(actor, "conventions:read", "le téléchargement du PDF de convention");
    const state = await this.getState();
    const conv = state.conventions.find((c) => c.id === id);
    if (!conv) {
      throw new AppError("NOT_FOUND", "Convention introuvable.");
    }
    if (!conv.documentPath) {
      throw new AppError(
        "NOT_FOUND",
        "Aucun document PDF n'est encore rattaché à cette convention.",
      );
    }

    this.pushAudit(state, actor, "convention.document_viewed", "convention", conv.id, {
      documentPath: conv.documentPath,
    });
    await this.commitState(state);

    return {
      url: `/api/conventions/${conv.id}/signed-url?preview=1`,
      expiresInSeconds: 120,
    };
  }

  public async listParticipants(actor: ActorContext, eventId?: string): Promise<Participant[]> {
    assertRole(actor, ["admin"], "la liste nominative des participants");
    const state = await this.getState();
    return state.participants.filter((p) => !eventId || p.eventId === eventId);
  }

  public async getImpactSummary(
    actor: ActorContext,
    year?: number,
  ): Promise<ImpactSummaryData> {
    const state = await this.getState();
    const now = new Date();

    const activeCommunities = state.communities.filter(
      (c) => c.status === "active" || c.status === "conventioned",
    ).length;

    const completedEventsAll = state.events.filter((e) => {
      if (e.status !== "completed") return false;
      if (year && new Date(e.eventDate).getUTCFullYear() !== year) return false;
      return true;
    });

    const upcomingEvents = state.events.filter(
      (e) => e.status === "planned" && new Date(e.eventDate).getTime() >= now.getTime(),
    ).length;

    const totalParticipants = completedEventsAll.reduce(
      (sum, e) => sum + (e.actualParticipants ?? 0),
      0,
    );

    const youthDenominator = completedEventsAll
      .filter((e) => e.actualParticipants !== null && e.youth1530Count !== null)
      .reduce((sum, e) => sum + (e.actualParticipants ?? 0), 0);
    const youthNumerator = completedEventsAll
      .filter((e) => e.actualParticipants !== null && e.youth1530Count !== null)
      .reduce((sum, e) => sum + (e.youth1530Count ?? 0), 0);

    const womenDenominator = completedEventsAll
      .filter((e) => e.actualParticipants !== null && e.womenCount !== null)
      .reduce((sum, e) => sum + (e.actualParticipants ?? 0), 0);
    const womenNumerator = completedEventsAll
      .filter((e) => e.actualParticipants !== null && e.womenCount !== null)
      .reduce((sum, e) => sum + (e.womenCount ?? 0), 0);

    const kpi: KpiGlobal = {
      activeCommunities,
      completedEvents: completedEventsAll.length,
      upcomingEvents,
      totalParticipants,
      youth1530Pct:
        youthDenominator > 0 ? Math.round((youthNumerator / youthDenominator) * 1000) / 10 : 0,
      womenPct:
        womenDenominator > 0 ? Math.round((womenNumerator / womenDenominator) * 1000) / 10 : 0,
    };

    const monthlyMap = new Map<string, KpiMonthlyPoint>();
    for (const ev of completedEventsAll) {
      const d = new Date(ev.eventDate);
      const evYear = d.getUTCFullYear();
      const evMonth = d.getUTCMonth() + 1;
      const monthDate = `${evYear}-${String(evMonth).padStart(2, "0")}-01`;
      const key = `${monthDate}::${ev.locationName}`;
      const existing = monthlyMap.get(key);
      if (existing) {
        existing.eventsCount += 1;
        existing.participantsCount += ev.actualParticipants ?? 0;
        existing.youthCount += ev.youth1530Count ?? 0;
        existing.womenCount += ev.womenCount ?? 0;
      } else {
        monthlyMap.set(key, {
          monthDate,
          year: evYear,
          month: evMonth,
          locationName: ev.locationName,
          eventsCount: 1,
          participantsCount: ev.actualParticipants ?? 0,
          youthCount: ev.youth1530Count ?? 0,
          womenCount: ev.womenCount ?? 0,
        });
      }
    }

    const monthly = Array.from(monthlyMap.values()).sort((a, b) =>
      a.monthDate.localeCompare(b.monthDate),
    );

    const rawCells = anonymizeDemographicCells(state.checkins);
    const demographics = scopeDemographicCellsForRole(rawCells, actor.role);

    const highlights: ImpactHighlight[] = completedEventsAll
      .filter((e) => (e.actualParticipants ?? 0) > 0)
      .sort((a, b) => (b.actualParticipants ?? 0) - (a.actualParticipants ?? 0))
      .slice(0, 4)
      .map((ev) => {
        const com = state.communities.find((c) => c.id === ev.communityId);
        const rep = state.reports.find(
          (r) => r.eventId === ev.id && (r.status === "public" || canReadConfidential(actor)),
        );
        return {
          eventId: ev.id,
          title: ev.title,
          communityName: com?.name ?? "IFT",
          date: ev.eventDate,
          actualParticipants: ev.actualParticipants ?? 0,
          ...(rep ? { summary: rep.summary } : {}),
        };
      });

    // Sparkline sur 12 derniers mois (participants normalisés)
    const sparkline12m: number[] = [];
    for (let i = 11; i >= 0; i--) {
      const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const y = target.getUTCFullYear();
      const m = target.getUTCMonth() + 1;
      const sumP = completedEventsAll
        .filter((e) => {
          const ed = new Date(e.eventDate);
          return ed.getUTCFullYear() === y && ed.getUTCMonth() + 1 === m;
        })
        .reduce((acc, e) => acc + (e.actualParticipants ?? 0), 0);
      sparkline12m.push(sumP);
    }

    return {
      kpi,
      monthly,
      goals: state.goals.map((g) => ({ ...g })),
      demographics,
      highlights,
      sparkline12m,
    };
  }

  public async listMedia(actor: ActorContext, eventId?: string): Promise<MediaItem[]> {
    const state = await this.getState();
    const staff = canReadConfidential(actor);
    return state.media.filter((m) => {
      if (eventId && m.eventId !== eventId) return false;
      if (!staff && (!m.consentConfirmed || m.status !== "approved")) return false;
      return true;
    });
  }

  public async listNotifications(actor: ActorContext): Promise<NotificationItem[]> {
    assertPermission(actor, "notifications:read", "le centre de notifications");
    const state = await this.getState();
    return state.notifications
      .filter((n) => {
        if (actor.role === "admin") return true;
        if (actor.role === "direction") return n.targetRole === "direction" || n.targetRole === "admin";
        return n.targetRole === "member" || n.userId === actor.userId;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public async createNotification(
    _actor: ActorContext,
    input: Omit<NotificationItem, "id" | "createdAt" | "readAt" | "resolvedAt">,
  ): Promise<NotificationItem> {
    const state = await this.getState();
    const created: NotificationItem = {
      id: randomUUID(),
      ...input,
      readAt: null,
      resolvedAt: null,
      createdAt: new Date().toISOString(),
    };
    state.notifications.unshift(created);
    await this.commitState(state);
    return { ...created };
  }

  public async updateNotification(
    actor: ActorContext,
    id: string,
    action: "read" | "resolve" | "reopen",
  ): Promise<NotificationItem> {
    assertPermission(actor, "notifications:read", "la mise à jour d'une notification");
    if (action !== "read" && actor.role !== "admin") {
      assertRole(actor, ["admin"], "la résolution d'une alerte");
    }
    const state = await this.getState();
    const idx = state.notifications.findIndex((n) => n.id === id);
    if (idx < 0) {
      throw new AppError("NOT_FOUND", "Notification introuvable.");
    }
    const existing = state.notifications[idx];
    if (!existing) {
      throw new AppError("NOT_FOUND", "Notification introuvable.");
    }
    if (
      actor.role === "member" &&
      existing.targetRole !== "member" &&
      existing.userId !== actor.userId
    ) {
      throw new AppError("FORBIDDEN", "Accès non autorisé à cette notification.");
    }

    const nowIso = new Date().toISOString();
    const updated: NotificationItem = {
      ...existing,
      ...(action === "read" ? { readAt: nowIso } : {}),
      ...(action === "resolve" ? { resolvedAt: nowIso, readAt: existing.readAt ?? nowIso } : {}),
      ...(action === "reopen" ? { resolvedAt: null } : {}),
    };
    state.notifications[idx] = updated;
    await this.commitState(state);
    return { ...updated };
  }

  public async getPublicSettings(): Promise<PortalSettings> {
    const state = await this.getState();
    return { ...state.settings };
  }

  public async getAdminSettings(
    actor: ActorContext,
  ): Promise<{ settings: PortalSettings; goals: Goal[] }> {
    assertPermission(actor, "settings:read", "les paramètres du portail");
    const state = await this.getState();
    return {
      settings: { ...state.settings },
      goals: state.goals.map((g) => ({ ...g })),
    };
  }

  public async updateAdminSettings(
    actor: ActorContext,
    patch: {
      settings?: Partial<
        Pick<PortalSettings, "timezone" | "conventionAlertDays" | "tickerMessages" | "brandName">
      >;
      goals?: Array<{ metric: Goal["metric"]; targetValue: number }>;
    },
  ): Promise<{ settings: PortalSettings; goals: Goal[] }> {
    assertPermission(actor, "settings:write", "la modification des paramètres");
    const state = await this.getState();
    const nowIso = new Date().toISOString();

    if (patch.settings) {
      state.settings = {
        ...state.settings,
        ...patch.settings,
        updatedAt: nowIso,
      };
    }

    if (patch.goals) {
      for (const item of patch.goals) {
        const gIdx = state.goals.findIndex((g) => g.metric === item.metric);
        if (gIdx >= 0 && state.goals[gIdx]) {
          state.goals[gIdx] = {
            ...state.goals[gIdx],
            targetValue: item.targetValue,
            updatedAt: nowIso,
          };
        }
      }
    }

    this.pushAudit(state, actor, "settings.updated", "portal_settings", "1", {
      updatedGoals: patch.goals?.length ?? 0,
    });
    await this.commitState(state);
    return {
      settings: { ...state.settings },
      goals: state.goals.map((g) => ({ ...g })),
    };
  }

  public async listAuditLogs(
    actor: ActorContext,
    limit = 50,
    offset = 0,
  ): Promise<{ items: AuditLog[]; total: number }> {
    assertPermission(actor, "audit:read", "le journal d'audit");
    const state = await this.getState();
    const sorted = [...state.auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      items: sorted.slice(offset, offset + limit),
      total: sorted.length,
    };
  }

  public async appendAuditLog(
    actor: ActorContext,
    entry: Pick<AuditLog, "action" | "entity" | "entityId" | "metadata">,
  ): Promise<AuditLog> {
    const state = await this.getState();
    const created = this.pushAudit(
      state,
      actor,
      entry.action,
      entry.entity,
      entry.entityId,
      entry.metadata,
    );
    await this.commitState(state);
    return created;
  }

  public async listSyncLogs(actor: ActorContext): Promise<SyncLog[]> {
    assertPermission(actor, "notion:read", "le journal de synchronisation Notion");
    const state = await this.getState();
    return [...state.syncLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public async appendSyncLog(
    actor: ActorContext,
    entry: Omit<SyncLog, "id" | "createdAt">,
  ): Promise<SyncLog> {
    assertPermission(actor, "notion:sync", "l'écriture dans le journal Notion");
    const state = await this.getState();
    const created: SyncLog = {
      id: randomUUID(),
      ...entry,
      createdAt: new Date().toISOString(),
    };
    state.syncLogs.unshift(created);
    await this.commitState(state);
    return { ...created };
  }

  public async updateEventSyncState(
    actor: ActorContext,
    eventId: string,
    patch: {
      syncStatus: EventItem["syncStatus"];
      notionPageId?: string | null;
      notionLastEditedAt?: string | null;
    },
  ): Promise<EventItem> {
    assertPermission(actor, "notion:sync", "la mise à jour de l'état de synchronisation");
    const state = await this.getState();
    const idx = state.events.findIndex((e) => e.id === eventId);
    if (idx < 0 || !state.events[idx]) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    const updated: EventItem = {
      ...state.events[idx],
      syncStatus: patch.syncStatus,
      ...(patch.notionPageId !== undefined ? { notionPageId: patch.notionPageId } : {}),
      ...(patch.notionLastEditedAt !== undefined
        ? { notionLastEditedAt: patch.notionLastEditedAt }
        : {}),
    };
    state.events[idx] = updated;
    await this.commitState(state);
    return { ...updated };
  }

  public async updateNotionMirrorState(
    updater: (mirror: SankofaStoreState["notionMirror"]) => SankofaStoreState["notionMirror"],
  ): Promise<SankofaStoreState["notionMirror"]> {
    const state = await this.getState();
    state.notionMirror = updater(state.notionMirror);
    await this.commitState(state);
    return state.notionMirror;
  }

  public async resolveSyncConflict(
    actor: ActorContext,
    eventId: string,
    resolution: "keep_portal" | "keep_notion" | "merge",
    mergedFields?: { title?: string; actualParticipants?: number; locationName?: string },
  ): Promise<{ event: EventItem; syncLog: SyncLog }> {
    assertPermission(actor, "notion:sync", "la résolution de conflit Notion");
    const state = await this.getState();
    const evIdx = state.events.findIndex((e) => e.id === eventId);
    if (evIdx < 0 || !state.events[evIdx]) {
      throw new AppError("NOT_FOUND", "Événement en conflit introuvable.");
    }

    const existingEvent = state.events[evIdx];
    const conflictLog = state.syncLogs.find(
      (s) => s.entity === "event" && s.entityId === eventId && s.status === "conflict",
    );

    const notionData = (conflictLog?.conflictPayload?.notion ?? {}) as {
      title?: string;
      actualParticipants?: number;
      locationName?: string;
    };

    const nowIso = new Date().toISOString();
    let nextEvent: EventItem = {
      ...existingEvent,
      syncStatus: "synced",
      notionLastEditedAt: nowIso,
      updatedAt: nowIso,
    };

    if (resolution === "keep_notion") {
      nextEvent = {
        ...nextEvent,
        title: typeof notionData.title === "string" ? notionData.title : existingEvent.title,
        actualParticipants:
          typeof notionData.actualParticipants === "number"
            ? notionData.actualParticipants
            : existingEvent.actualParticipants,
        locationName:
          typeof notionData.locationName === "string"
            ? notionData.locationName
            : existingEvent.locationName,
      };
    } else if (resolution === "merge" && mergedFields) {
      nextEvent = {
        ...nextEvent,
        ...(mergedFields.title ? { title: mergedFields.title } : {}),
        ...(typeof mergedFields.actualParticipants === "number"
          ? { actualParticipants: mergedFields.actualParticipants }
          : {}),
        ...(mergedFields.locationName ? { locationName: mergedFields.locationName } : {}),
      };
    }

    state.events[evIdx] = nextEvent;

    if (conflictLog) {
      conflictLog.status = "success";
      conflictLog.errorMessage = null;
    }

    const syncLog: SyncLog = {
      id: randomUUID(),
      entity: "event",
      entityId: eventId,
      direction: "push",
      idempotencyKey: `resolve-${eventId}-${Date.now()}`,
      status: "success",
      errorMessage: null,
      conflictPayload: { resolution },
      createdAt: nowIso,
    };
    state.syncLogs.unshift(syncLog);
    this.pushAudit(state, actor, "notion.conflict_resolved", "event", eventId, {
      resolution,
    });
    await this.commitState(state);

    return { event: { ...nextEvent }, syncLog };
  }

  public async createAILog(
    _actor: ActorContext,
    entry: Omit<AILog, "id" | "createdAt" | "feedback">,
  ): Promise<AILog> {
    const state = await this.getState();
    const created: AILog = {
      id: randomUUID(),
      ...entry,
      feedback: null,
      createdAt: new Date().toISOString(),
    };
    state.aiLogs.unshift(created);
    if (state.aiLogs.length > 300) {
      state.aiLogs.length = 300;
    }
    await this.commitState(state);
    return { ...created };
  }

  public async updateAIFeedback(
    _actor: ActorContext,
    logId: string,
    feedback: Exclude<AIFeedback, null>,
  ): Promise<AILog> {
    const state = await this.getState();
    const idx = state.aiLogs.findIndex((l) => l.id === logId);
    if (idx < 0 || !state.aiLogs[idx]) {
      throw new AppError("NOT_FOUND", "Journal IA introuvable.");
    }
    state.aiLogs[idx] = {
      ...state.aiLogs[idx],
      feedback,
    };
    await this.commitState(state);
    return { ...state.aiLogs[idx] };
  }

  public async searchArchives(
    actor: ActorContext,
    query: string,
  ): Promise<SearchArchivesResult> {
    const state = await this.getState();
    const staff = canReadConfidential(actor);

    const communities = state.communities
      .filter((c) => {
        if (!staff && c.status === "archived") return false;
        const hay = `${c.name} ${c.domainLabel} ${c.description} ${c.tags.join(" ")}`;
        return fuzzyMatchesText(hay, query);
      })
      .map((c) => sanitizeCommunityForActor(c, actor));

    const events = state.events.filter((e) => {
      if (!staff && !e.isPublic) return false;
      const hay = `${e.title} ${e.description} ${e.locationName} ${e.neighborhood} ${e.eventFormat}`;
      return fuzzyMatchesText(hay, query);
    });

    const reports = state.reports.filter((r) => {
      if (!staff && r.status !== "public") return false;
      const hay = `${r.summary} ${r.highlights.join(" ")} ${r.lessonsLearned} ${r.recommendations.join(" ")}`;
      return fuzzyMatchesText(hay, query);
    });

    // Sécurité critique : les conventions ne sont JAMAIS exposées à public ou member
    const conventions = staff
      ? state.conventions
          .map((c) => enrichConvention(c, state.communities))
          .filter((c) => {
            const hay = `${c.title} ${c.communityName ?? ""} ${c.computedStatus} ${c.renewalNotes}`;
            return fuzzyMatchesText(hay, query);
          })
      : [];

    return { communities, events, reports, conventions };
  }

  public async simulateDemoEvent(
    actor: ActorContext,
  ): Promise<{ event: EventItem; notification: NotificationItem }> {
    const state = await this.getState();
    const now = new Date();
    const nowIso = now.toISOString();
    const iaCom = state.communities[0];
    const webCom = state.communities[1];
    if (!iaCom) {
      throw new AppError("INTERNAL_ERROR", "Données de démonstration introuvables.");
    }

    const eventId = randomUUID();
    const simulatedEvent: EventItem = {
      id: eventId,
      slug: `atelier-demo-temps-reel-${Date.now().toString().slice(-5)}`,
      communityId: iaCom.id,
      coOrganizerIds: webCom ? [webCom.id] : [],
      title: "Atelier éclair : Agents IA & Langues togolaises (Démo live)",
      description:
        "Événement simulé en direct pour démontrer la réactivité du graphe, des alertes mémoire et des jauges.",
      eventFormat: "atelier",
      eventDate: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      endDate: nowIso,
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 60,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: `qr-demo-${randomUUID().slice(0, 8)}`,
      checkinOpen: true,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 45,
      actualParticipants: 54,
      youth1530Count: 44,
      womenCount: 26,
      notionPageId: null,
      notionLastEditedAt: null,
      syncStatus: "pending",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.events.unshift(simulatedEvent);

    const notification: NotificationItem = {
      id: randomUUID(),
      userId: null,
      targetRole: "admin",
      type: "missing_report",
      severity: "warning",
      title: "Nouveau compte rendu à rédiger",
      message: `${simulatedEvent.title} vient de se terminer (54 présents) sans compte rendu.`,
      entity: "event",
      entityId: simulatedEvent.id,
      actionLabel: "Rédiger avec l'IA",
      actionType: "capture_report",
      dueAt: new Date(now.getTime() + 48 * 3_600_000).toISOString(),
      readAt: null,
      resolvedAt: null,
      createdAt: nowIso,
    };
    state.notifications.unshift(notification);

    this.recalculateCommunityHealth(state, iaCom.id);
    if (webCom) this.recalculateCommunityHealth(state, webCom.id);
    this.pushAudit(state, actor, "demo.simulate_event", "event", simulatedEvent.id, {
      title: simulatedEvent.title,
    });
    await this.commitState(state);

    return { event: simulatedEvent, notification };
  }

  public async resetDemo(actor: ActorContext): Promise<{ resetAt: string }> {
    const fresh = createInitialSeedState();
    this.pushAudit(fresh, actor, "demo.reset", "portal_settings", "1", {});
    await this.commitState(fresh);
    return { resetAt: new Date().toISOString() };
  }

  public async recomputeAllHealthScores(): Promise<void> {
    const state = await this.getState();
    for (const c of state.communities) {
      this.recalculateCommunityHealth(state, c.id);
    }
    await this.commitState(state);
  }
}

export function getLocalRepository(): LocalSankofaRepository {
  if (!globalStoreHost.__sankofaLocalRepo) {
    globalStoreHost.__sankofaLocalRepo = new LocalSankofaRepository();
  }
  return globalStoreHost.__sankofaLocalRepo;
}
