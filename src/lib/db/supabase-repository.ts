import { createHash, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api-error";
import { getEnv } from "@/lib/env";
import { computeCommunityHealthScore } from "@/lib/health-score";
import { maskSmallCount, scopeDemographicCellsForRole } from "@/lib/security/anonymization";
import {
  assertCanProposeForCommunity,
  assertPermission,
  assertRole,
  canReadConfidential,
  sanitizeCommunityForActor,
} from "@/lib/security/rbac";
import type {
  ActorContext,
  AgeGroup,
  AIFeedback,
  AILog,
  AuditLog,
  Checkin,
  Community,
  CommunityDomain,
  CommunityLinks,
  CommunityPassport,
  CommunityProposal,
  CommunityStatus,
  Convention,
  ConventionComputedStatus,
  ConventionOverrideStatus,
  DemographicCell,
  DetectedMetrics,
  EventFormat,
  EventItem,
  EventReport,
  EventStatus,
  Gender,
  Goal,
  GroundedSource,
  HealthBreakdown,
  HealthTrend,
  ImpactHighlight,
  ImpactSummaryData,
  KpiGlobal,
  KpiMonthlyPoint,
  MediaItem,
  NotificationItem,
  Participant,
  PortalSettings,
  PreferredChannel,
  Registration,
  SyncDirection,
  SyncEntity,
  SyncLog,
  SyncLogStatus,
  SyncStatus,
  TickerMessage,
  UserRole,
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
import { fuzzyMatchesText } from "./local-repository";
import { computeConventionStatusFields, createInitialSeedState } from "./seed-data";

interface CommunityRow {
  id: string;
  slug: string;
  name: string;
  domain: CommunityDomain;
  domain_label: string;
  description: string;
  summary_ai: string | null;
  color_hex: string;
  status: CommunityStatus;
  member_count: number;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  preferred_channel: PreferredChannel | null;
  tags: string[];
  links: CommunityLinks;
  health_score: number | string;
  health_trend: HealthTrend;
  health_breakdown: Partial<HealthBreakdown>;
  health_updated_at: string;
  first_contact_at: string | null;
  notion_page_id: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

interface EventRow {
  id: string;
  slug: string;
  community_id: string;
  title: string;
  description: string;
  event_format: EventFormat;
  event_date: string;
  end_date: string | null;
  location_name: string;
  neighborhood: string;
  capacity: number | null;
  is_public: boolean;
  status: EventStatus;
  recurrence_rule: string | null;
  qr_token: string;
  checkin_open: boolean;
  cover_image: string | null;
  registration_url: string | null;
  online_url: string | null;
  expected_participants: number;
  actual_participants: number | null;
  youth_15_30_count: number | null;
  women_count: number | null;
  notion_page_id: string | null;
  notion_last_edited_at: string | null;
  sync_status: SyncStatus;
  created_at: string;
  updated_at: string;
  event_co_organizers?: Array<{ community_id: string }>;
}

interface ReportRow {
  id: string;
  event_id: string;
  version: number;
  status: EventReport["status"];
  summary: string;
  highlights: string[];
  difficulties: string[];
  recommendations: string[];
  lessons_learned: string;
  next_actions: string[];
  detected_metrics: DetectedMetrics;
  source_type: EventReport["sourceType"];
  ai_generated: boolean;
  ai_model: string | null;
  validated_by: string | null;
  validated_by_name: string | null;
  validated_at: string | null;
  notion_page_id: string | null;
  created_at: string;
  updated_at: string;
}

interface ConventionViewRow {
  id: string;
  community_id: string;
  community_name?: string;
  community_slug?: string;
  title: string;
  starts_at: string;
  expires_at: string;
  status_override: ConventionOverrideStatus;
  computed_status: ConventionComputedStatus;
  days_remaining: number;
  alert_days: number[];
  document_path: string | null;
  renewal_notes: string;
  reminder_sent_at: string | null;
  parent_convention_id: string | null;
  notion_page_id: string | null;
  created_at: string;
  updated_at: string;
}

interface KpiGlobalRow {
  active_communities: number;
  completed_events: number;
  upcoming_events: number;
  total_participants: number;
  youth_15_30_pct: number | string;
  women_pct: number | string;
}

interface KpiMonthlyRow {
  month_date: string;
  year: number;
  month: number;
  location_name: string;
  events_count: number;
  participants_count: number;
  youth_count: number;
  women_count: number;
}

interface DemographicsViewRow {
  age_group: AgeGroup;
  gender: Gender;
  raw_count: number;
  is_suppressed: boolean;
  safe_count: number | null;
}

interface GoalRow {
  id: string;
  metric: Goal["metric"];
  label: string;
  target_value: number | string;
  period: string;
  updated_at: string;
}

interface NotificationRow {
  id: string;
  user_id: string | null;
  target_role: NotificationItem["targetRole"];
  type: string;
  severity: NotificationItem["severity"];
  title: string;
  message: string;
  entity: string;
  entity_id: string | null;
  action_label: string | null;
  action_type: string | null;
  due_at: string | null;
  read_at: string | null;
  resolved_at: string | null;
  created_at: string;
}

interface PortalSettingsRow {
  id: number;
  timezone: string;
  convention_alert_days: number[];
  ticker_messages: TickerMessage[];
  brand_name: string;
  updated_at: string;
}

interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: UserRole;
  action: string;
  entity: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface SyncLogRow {
  id: string;
  entity: SyncEntity;
  entity_id: string;
  direction: SyncDirection;
  idempotency_key: string;
  status: SyncLogStatus;
  error_message: string | null;
  conflict_payload: Record<string, unknown> | null;
  created_at: string;
}

interface AILogRow {
  id: string;
  user_id: string | null;
  role: UserRole;
  action: AILog["action"];
  question: string | null;
  answer_json: Record<string, unknown>;
  sources: GroundedSource[];
  model: string;
  feedback: AIFeedback;
  created_at: string;
}

interface CheckinRow {
  id: string;
  event_id: string;
  client_checkin_id: string;
  age_group: AgeGroup;
  gender: Gender;
  checked_at: string;
}

interface ParticipantRow {
  id: string;
  event_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  age_group: AgeGroup | null;
  gender: Gender | null;
  consent_communications: boolean;
  created_at: string;
}

interface RegistrationRow {
  id: string;
  event_id: string;
  full_name: string;
  email_hash: string;
  status: Registration["status"];
  created_at: string;
}

interface MediaRow {
  id: string;
  event_id: string;
  url: string;
  caption: string;
  consent_confirmed: boolean;
  status: MediaItem["status"];
  created_at: string;
}

interface ProposalRow {
  id: string;
  community_id: string;
  submitted_by_email: string;
  proposal_type: CommunityProposal["proposalType"];
  payload: Record<string, unknown>;
  status: CommunityProposal["status"];
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

const DOMAIN_DEFAULTS: Record<CommunityDomain, { label: string; colorHex: string }> = {
  ia: { label: "IA et Data", colorHex: "#9B6BFF" },
  web: { label: "Web et Mobile", colorHex: "#4C8DFF" },
  design: { label: "Design et création", colorHex: "#F06FA8" },
  cyber: { label: "Cybersécurité", colorHex: "#C2455A" },
  entre: { label: "Entrepreneuriat tech", colorHex: "#F28C28" },
  impact: { label: "Impact social", colorHex: "#1E9E6A" },
};

function slugify(input: string): string {
  return (
    input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || `item-${randomUUID().slice(0, 8)}`
  );
}

function mapCommunity(row: CommunityRow): Community {
  const score = Number(row.health_score);
  const b = row.health_breakdown ?? {};
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    domain: row.domain,
    domainLabel: row.domain_label,
    description: row.description,
    summaryAi: row.summary_ai,
    colorHex: row.color_hex,
    status: row.status,
    memberCount: row.member_count,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    preferredChannel: row.preferred_channel,
    tags: row.tags ?? [],
    links: row.links ?? {},
    healthScore: score,
    healthTrend: row.health_trend,
    healthBreakdown: {
      recencyScore: b.recencyScore ?? 0,
      frequencyScore: b.frequencyScore ?? 0,
      attendanceScore: b.attendanceScore ?? 0,
      reportScore: b.reportScore ?? 0,
      conventionScore: b.conventionScore ?? 0,
      total: b.total ?? score,
      statusColor: b.statusColor ?? (score >= 70 ? "green" : score >= 40 ? "orange" : "red"),
      explanation: b.explanation ?? `Score calculé : ${score}/100.`,
      suggestedAction: b.suggestedAction ?? null,
    },
    healthUpdatedAt: row.health_updated_at,
    firstContactAt: row.first_contact_at,
    notionPageId: row.notion_page_id,
    lastSyncedAt: row.last_synced_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEvent(row: EventRow): EventItem {
  return {
    id: row.id,
    slug: row.slug,
    communityId: row.community_id,
    coOrganizerIds: (row.event_co_organizers ?? []).map((x) => x.community_id),
    title: row.title,
    description: row.description,
    eventFormat: row.event_format,
    eventDate: row.event_date,
    endDate: row.end_date,
    locationName: row.location_name,
    neighborhood: row.neighborhood,
    capacity: row.capacity,
    isPublic: row.is_public,
    status: row.status,
    recurrenceRule: row.recurrence_rule,
    qrToken: row.qr_token,
    checkinOpen: row.checkin_open,
    coverImage: row.cover_image,
    registrationUrl: row.registration_url,
    onlineUrl: row.online_url,
    expectedParticipants: row.expected_participants,
    actualParticipants: row.actual_participants,
    youth1530Count: row.youth_15_30_count,
    womenCount: row.women_count,
    notionPageId: row.notion_page_id,
    notionLastEditedAt: row.notion_last_edited_at,
    syncStatus: row.sync_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReport(row: ReportRow): EventReport {
  return {
    id: row.id,
    eventId: row.event_id,
    version: row.version,
    status: row.status,
    summary: row.summary,
    highlights: row.highlights ?? [],
    difficulties: row.difficulties ?? [],
    recommendations: row.recommendations ?? [],
    lessonsLearned: row.lessons_learned ?? "",
    nextActions: row.next_actions ?? [],
    detectedMetrics: row.detected_metrics ?? {},
    sourceType: row.source_type,
    aiGenerated: row.ai_generated,
    aiModel: row.ai_model,
    validatedBy: row.validated_by,
    validatedByName: row.validated_by_name,
    validatedAt: row.validated_at,
    notionPageId: row.notion_page_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapConvention(row: ConventionViewRow): Convention {
  return {
    id: row.id,
    communityId: row.community_id,
    communityName: row.community_name,
    communitySlug: row.community_slug,
    title: row.title,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    statusOverride: row.status_override,
    computedStatus: row.computed_status,
    daysRemaining: row.days_remaining,
    alertDays: row.alert_days ?? [90, 60, 30],
    documentPath: row.document_path,
    renewalNotes: row.renewal_notes ?? "",
    reminderSentAt: row.reminder_sent_at,
    parentConventionId: row.parent_convention_id,
    notionPageId: row.notion_page_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapNotification(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    userId: row.user_id,
    targetRole: row.target_role,
    type: row.type,
    severity: row.severity,
    title: row.title,
    message: row.message,
    entity: row.entity,
    entityId: row.entity_id,
    actionLabel: row.action_label,
    actionType: row.action_type,
    dueAt: row.due_at,
    readAt: row.read_at,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
  };
}

export class SupabaseSankofaRepository implements SankofaRepository {
  public readonly mode = "supabase" as const;

  private getClient(): SupabaseClient {
    const env = getEnv();
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const key = env.SUPABASE_SERVICE_ROLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new AppError("INTERNAL_ERROR", "Configuration Supabase manquante.");
    }
    return createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  private async recalculateCommunityHealthDb(
    client: SupabaseClient,
    communityId: string,
  ): Promise<void> {
    const { data: comRow } = await client
      .from("communities")
      .select("*")
      .eq("id", communityId)
      .maybeSingle<CommunityRow>();
    if (!comRow) return;

    const { data: evRows } = await client
      .from("events")
      .select("*, event_co_organizers(community_id)")
      .or(`community_id.eq.${communityId}`)
      .returns<EventRow[]>();

    const { data: coOrgLinks } = await client
      .from("event_co_organizers")
      .select("event_id")
      .eq("community_id", communityId)
      .returns<Array<{ event_id: string }>>();

    const coIds = (coOrgLinks ?? []).map((l) => l.event_id);
    const allEvRows = evRows ?? [];
    if (coIds.length > 0) {
      const { data: extraEvs } = await client
        .from("events")
        .select("*, event_co_organizers(community_id)")
        .in("id", coIds)
        .returns<EventRow[]>();
      const seen = new Set(allEvRows.map((e) => e.id));
      for (const ex of extraEvs ?? []) {
        if (!seen.has(ex.id)) allEvRows.push(ex);
      }
    }

    const mappedEvents = allEvRows.map(mapEvent);
    const evIds = mappedEvents.map((e) => e.id);
    let mappedReports: EventReport[] = [];
    if (evIds.length > 0) {
      const { data: repRows } = await client
        .from("reports")
        .select("*")
        .in("event_id", evIds)
        .returns<ReportRow[]>();
      mappedReports = (repRows ?? []).map(mapReport);
    }

    const { data: convRows } = await client
      .from("v_conventions_status")
      .select("computed_status, expires_at")
      .eq("community_id", communityId)
      .order("expires_at", { ascending: false })
      .limit(1)
      .returns<Array<{ computed_status: ConventionComputedStatus }>>();

    const convStatus = convRows?.[0]?.computed_status ?? "none";
    const health = computeCommunityHealthScore({
      communityName: comRow.name,
      memberCount: comRow.member_count,
      events: mappedEvents,
      reports: mappedReports,
      conventionStatus: convStatus,
      previousScore: Number(comRow.health_score),
    });

    await client
      .from("communities")
      .update({
        health_score: health.score,
        health_trend: health.trend,
        health_breakdown: health.breakdown,
        health_updated_at: new Date().toISOString(),
      })
      .eq("id", communityId);
  }

  public async listCommunities(
    actor: ActorContext,
    filter?: CommunityFilterInput,
  ): Promise<Community[]> {
    const client = this.getClient();
    const staff = canReadConfidential(actor);

    let query = client.from("communities").select("*").order("health_score", { ascending: false });
    if (!staff) {
      query = query.neq("status", "archived");
    }
    if (filter?.domain && filter.domain !== "all") {
      query = query.eq("domain", filter.domain);
    }
    if (filter?.status && filter.status !== "all") {
      query = query.eq("status", filter.status);
    }

    const { data, error } = await query.returns<CommunityRow[]>();
    if (error) {
      throw new AppError("INTERNAL_ERROR", "Erreur lecture des communautés.", error.message);
    }

    const mapped = (data ?? []).map((row) => sanitizeCommunityForActor(mapCommunity(row), actor));
    if (!filter?.q) return mapped;
    return mapped.filter((c) =>
      fuzzyMatchesText(`${c.name} ${c.domainLabel} ${c.description} ${c.tags.join(" ")}`, filter.q ?? ""),
    );
  }

  public async getCommunityBySlug(
    actor: ActorContext,
    slug: string,
  ): Promise<Community | null> {
    const client = this.getClient();
    const { data, error } = await client
      .from("communities")
      .select("*")
      .eq("slug", slug)
      .maybeSingle<CommunityRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) return null;
    if (data.status === "archived" && !canReadConfidential(actor)) return null;
    return sanitizeCommunityForActor(mapCommunity(data), actor);
  }

  public async getCommunityPassport(
    actor: ActorContext,
    slug: string,
  ): Promise<CommunityPassport | null> {
    const community = await this.getCommunityBySlug(actor, slug);
    if (!community) return null;
    const staff = canReadConfidential(actor);
    const allEvents = await this.listEvents(actor, { communityId: community.id });
    const eventIds = allEvents.map((e) => e.id);
    const reports = (await this.listReports(actor)).filter((r) => eventIds.includes(r.eventId));
    const conventions = staff
      ? (await this.listConventions(actor)).filter((c) => c.communityId === community.id)
      : [];
    const media = (await this.listMedia(actor)).filter((m) => eventIds.includes(m.eventId));

    const timeline: CommunityPassport["timeline"] = [];
    if (community.firstContactAt) {
      timeline.push({
        id: `fc-${community.id}`,
        date: `${community.firstContactAt}T09:00:00.000Z`,
        kind: "first_contact",
        title: "Premier contact avec l'IFT",
        detail: `Intégration de ${community.name} dans le réseau.`,
      });
    }
    for (const conv of conventions) {
      timeline.push({
        id: `conv-${conv.id}`,
        date: `${conv.startsAt}T09:00:00.000Z`,
        kind: "convention",
        title: conv.title,
        detail: `Statut : ${conv.computedStatus}`,
        href: "/admin",
      });
    }
    for (const ev of allEvents) {
      timeline.push({
        id: `ev-${ev.id}`,
        date: ev.eventDate,
        kind: "event",
        title: ev.title,
        detail: ev.locationName,
        href: "/agenda",
      });
    }
    timeline.sort((a, b) => b.date.localeCompare(a.date));

    return { community, events: allEvents, reports, conventions, media, timeline };
  }

  public async createCommunity(
    actor: ActorContext,
    input: CommunityCreateInput,
  ): Promise<Community> {
    assertPermission(actor, "communities:write", "la création d'une communauté");
    const client = this.getClient();
    const defaults = DOMAIN_DEFAULTS[input.domain];
    const slug = input.slug ?? `${slugify(input.name)}-${randomUUID().slice(0, 4)}`;
    const initialHealth = computeCommunityHealthScore({
      communityName: input.name,
      memberCount: input.memberCount,
      events: [],
      reports: [],
      conventionStatus: "none",
    });

    const { data, error } = await client
      .from("communities")
      .insert({
        slug,
        name: input.name,
        domain: input.domain,
        domain_label: input.domainLabel ?? defaults.label,
        description: input.description,
        color_hex: input.colorHex ?? defaults.colorHex,
        status: input.status,
        member_count: input.memberCount,
        contact_name: input.contactName ?? null,
        contact_email: input.contactEmail ?? null,
        contact_phone: input.contactPhone ?? null,
        preferred_channel: input.preferredChannel ?? null,
        tags: input.tags,
        links: input.links,
        health_score: initialHealth.score,
        health_trend: initialHealth.trend,
        health_breakdown: initialHealth.breakdown,
        first_contact_at: input.firstContactAt ?? new Date().toISOString().slice(0, 10),
      })
      .select("*")
      .single<CommunityRow>();

    if (error || !data) {
      throw new AppError("INTERNAL_ERROR", "Impossible de créer la communauté.", error?.message);
    }

    await this.appendAuditLog(actor, {
      action: "community.created",
      entity: "community",
      entityId: data.id,
      metadata: { slug: data.slug },
    });
    return mapCommunity(data);
  }

  public async updateCommunity(
    actor: ActorContext,
    slug: string,
    input: CommunityUpdateInput,
  ): Promise<Community> {
    assertPermission(actor, "communities:write", "la modification d'une communauté");
    const client = this.getClient();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.name !== undefined) patch.name = input.name;
    if (input.domain !== undefined) patch.domain = input.domain;
    if (input.domainLabel !== undefined) patch.domain_label = input.domainLabel;
    if (input.description !== undefined) patch.description = input.description;
    if (input.colorHex !== undefined) patch.color_hex = input.colorHex;
    if (input.status !== undefined) patch.status = input.status;
    if (input.memberCount !== undefined) patch.member_count = input.memberCount;
    if (input.contactName !== undefined) patch.contact_name = input.contactName;
    if (input.contactEmail !== undefined) patch.contact_email = input.contactEmail;
    if (input.contactPhone !== undefined) patch.contact_phone = input.contactPhone;
    if (input.preferredChannel !== undefined) patch.preferred_channel = input.preferredChannel;
    if (input.tags !== undefined) patch.tags = input.tags;
    if (input.links !== undefined) patch.links = input.links;
    if (input.firstContactAt !== undefined) patch.first_contact_at = input.firstContactAt;

    const { data, error } = await client
      .from("communities")
      .update(patch)
      .eq("slug", slug)
      .select("*")
      .maybeSingle<CommunityRow>();

    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Communauté introuvable.");

    await this.recalculateCommunityHealthDb(client, data.id);
    await this.appendAuditLog(actor, {
      action: "community.updated",
      entity: "community",
      entityId: data.id,
      metadata: { slug },
    });
    return (await this.getCommunityBySlug(actor, slug)) ?? mapCommunity(data);
  }

  public async deleteCommunity(
    actor: ActorContext,
    slug: string,
  ): Promise<{ deleted: boolean }> {
    assertPermission(actor, "communities:write", "l'archivage d'une communauté");
    const client = this.getClient();
    const { data, error } = await client
      .from("communities")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("slug", slug)
      .select("id")
      .maybeSingle<{ id: string }>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Communauté introuvable.");
    await this.appendAuditLog(actor, {
      action: "community.archived",
      entity: "community",
      entityId: data.id,
      metadata: { slug },
    });
    return { deleted: true };
  }

  public async listProposals(actor: ActorContext, slug?: string): Promise<CommunityProposal[]> {
    assertRole(actor, ["admin", "direction", "member"], "les propositions");
    const client = this.getClient();
    let query = client.from("community_proposals").select("*").order("created_at", { ascending: false });

    if (slug) {
      const com = await this.getCommunityBySlug(actor, slug);
      if (!com) throw new AppError("NOT_FOUND", "Communauté introuvable.");
      query = query.eq("community_id", com.id);
    }
    if (actor.role === "member") {
      if (!actor.communityId) return [];
      query = query.eq("community_id", actor.communityId);
    }

    const { data, error } = await query.returns<ProposalRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map((p) => ({
      id: p.id,
      communityId: p.community_id,
      submittedByEmail: p.submitted_by_email,
      proposalType: p.proposal_type,
      payload: p.payload,
      status: p.status,
      reviewedBy: p.reviewed_by,
      reviewedAt: p.reviewed_at,
      createdAt: p.created_at,
    }));
  }

  public async createProposal(
    actor: ActorContext,
    slug: string,
    input: CommunityProposalInput,
  ): Promise<CommunityProposal> {
    const com = await this.getCommunityBySlug(actor, slug);
    if (!com) throw new AppError("NOT_FOUND", "Communauté introuvable.");
    assertCanProposeForCommunity(actor, com.id);

    const client = this.getClient();
    const { data, error } = await client
      .from("community_proposals")
      .insert({
        community_id: com.id,
        submitted_by_email: actor.email ?? "responsable@communaute.tg",
        proposal_type: input.proposalType,
        payload: input.payload,
      })
      .select("*")
      .single<ProposalRow>();

    if (error || !data) {
      throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur création proposition.");
    }
    return {
      id: data.id,
      communityId: data.community_id,
      submittedByEmail: data.submitted_by_email,
      proposalType: data.proposal_type,
      payload: data.payload,
      status: data.status,
      reviewedBy: data.reviewed_by,
      reviewedAt: data.reviewed_at,
      createdAt: data.created_at,
    };
  }

  public async reviewProposal(
    actor: ActorContext,
    _slug: string,
    proposalId: string,
    decision: "approved" | "rejected",
  ): Promise<CommunityProposal> {
    assertPermission(actor, "proposals:review", "la validation des propositions");
    const client = this.getClient();
    const { data, error } = await client
      .from("community_proposals")
      .update({
        status: decision,
        reviewed_by: actor.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", proposalId)
      .select("*")
      .maybeSingle<ProposalRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Proposition introuvable.");

    await this.appendAuditLog(actor, {
      action: "proposal.reviewed",
      entity: "proposal",
      entityId: proposalId,
      metadata: { decision, communityId: data.community_id },
    });

    return {
      id: data.id,
      communityId: data.community_id,
      submittedByEmail: data.submitted_by_email,
      proposalType: data.proposal_type,
      payload: data.payload,
      status: data.status,
      reviewedBy: data.reviewed_by,
      reviewedAt: data.reviewed_at,
      createdAt: data.created_at,
    };
  }

  public async listEvents(
    actor: ActorContext,
    filter?: EventFilterInput,
  ): Promise<EventItem[]> {
    const client = this.getClient();
    const staff = canReadConfidential(actor);

    let query = client
      .from("events")
      .select("*, event_co_organizers(community_id)")
      .order("event_date", { ascending: false });

    if (!staff) {
      query = query.eq("is_public", true);
    }
    if (filter?.status && filter.status !== "all") {
      query = query.eq("status", filter.status);
    }

    const { data, error } = await query.returns<EventRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);

    let events = (data ?? []).map(mapEvent);
    if (filter?.communityId) {
      events = events.filter(
        (e) =>
          e.communityId === filter.communityId ||
          e.coOrganizerIds.includes(filter.communityId ?? ""),
      );
    }
    if (filter?.year) {
      events = events.filter(
        (e) => new Date(e.eventDate).getUTCFullYear() === filter.year,
      );
    }
    if (filter?.domain && filter.domain !== "all") {
      const coms = await this.listCommunities(actor, { domain: filter.domain as CommunityDomain });
      const ids = new Set(coms.map((c) => c.id));
      events = events.filter((e) => ids.has(e.communityId));
    }
    return events;
  }

  public async getEventByIdOrSlug(
    actor: ActorContext,
    idOrSlug: string,
  ): Promise<EventItem | null> {
    const client = this.getClient();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(idOrSlug);
    const isQr = idOrSlug.startsWith("qr-");
    const column = isUuid ? "id" : isQr ? "qr_token" : "slug";
    const { data, error } = await client
      .from("events")
      .select("*, event_co_organizers(community_id)")
      .eq(column, idOrSlug)
      .maybeSingle<EventRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) return null;
    if (!data.is_public && !canReadConfidential(actor)) return null;
    return mapEvent(data);
  }

  public async createEvent(actor: ActorContext, input: EventCreateInput): Promise<EventItem> {
    assertPermission(actor, "events:write", "la création d'un événement");
    const client = this.getClient();
    const slug = input.slug ?? `${slugify(input.title)}-${randomUUID().slice(0, 4)}`;

    if (!input.forceRoomConflict && !input.forceOverlap) {
      const existing = await this.listEvents(actor);
      const start = new Date(input.eventDate).getTime();
      const end = input.endDate ? new Date(input.endDate).getTime() : start + 3 * 3_600_000;
      const conflict = existing.find((ev) => {
        if (ev.status === "cancelled") return false;
        if (ev.locationName.toLowerCase() !== input.locationName.toLowerCase()) return false;
        const evStart = new Date(ev.eventDate).getTime();
        const evEnd = ev.endDate ? new Date(ev.endDate).getTime() : evStart + 3 * 3_600_000;
        return start < evEnd && end > evStart;
      });
      if (conflict) {
        throw new AppError(
          "CONFLICT",
          `Conflit de réservation détecté à « ${input.locationName} » avec « ${conflict.title} ».`,
        );
      }
    }

    const { data, error } = await client
      .from("events")
      .insert({
        slug,
        community_id: input.communityId,
        title: input.title,
        description: input.description,
        event_format: input.eventFormat,
        event_date: input.eventDate,
        end_date: input.endDate ?? null,
        location_name: input.locationName,
        neighborhood: input.neighborhood,
        capacity: input.capacity ?? null,
        is_public: input.isPublic,
        status: input.status,
        recurrence_rule: input.recurrenceRule ?? null,
        checkin_open: input.checkinOpen,
        cover_image: input.coverImage ?? null,
        registration_url: input.registrationUrl ?? null,
        online_url: input.onlineUrl ?? null,
        expected_participants: input.expectedParticipants,
        actual_participants: input.actualParticipants ?? null,
        youth_15_30_count: input.youth1530Count ?? null,
        women_count: input.womenCount ?? null,
        sync_status: "pending",
      })
      .select("*, event_co_organizers(community_id)")
      .single<EventRow>();

    if (error || !data) {
      throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur création événement.");
    }

    const coOrgIds = input.coOrganizerIds.filter((id) => id !== input.communityId);
    if (coOrgIds.length > 0) {
      await client
        .from("event_co_organizers")
        .insert(coOrgIds.map((communityId) => ({ event_id: data.id, community_id: communityId })));
    }

    await this.recalculateCommunityHealthDb(client, input.communityId);
    await this.appendAuditLog(actor, {
      action: "event.created",
      entity: "event",
      entityId: data.id,
      metadata: { title: data.title },
    });

    return (await this.getEventByIdOrSlug(actor, data.id)) ?? mapEvent(data);
  }

  public async updateEvent(
    actor: ActorContext,
    id: string,
    input: EventUpdateInput,
  ): Promise<EventItem> {
    assertPermission(actor, "events:write", "la modification d'un événement");
    const client = this.getClient();
    const patch: Record<string, unknown> = {
      sync_status: "pending",
      updated_at: new Date().toISOString(),
    };
    if (input.communityId !== undefined) patch.community_id = input.communityId;
    if (input.title !== undefined) patch.title = input.title;
    if (input.description !== undefined) patch.description = input.description;
    if (input.eventFormat !== undefined) patch.event_format = input.eventFormat;
    if (input.eventDate !== undefined) patch.event_date = input.eventDate;
    if (input.endDate !== undefined) patch.end_date = input.endDate;
    if (input.locationName !== undefined) patch.location_name = input.locationName;
    if (input.neighborhood !== undefined) patch.neighborhood = input.neighborhood;
    if (input.capacity !== undefined) patch.capacity = input.capacity;
    if (input.isPublic !== undefined) patch.is_public = input.isPublic;
    if (input.status !== undefined) patch.status = input.status;
    if (input.recurrenceRule !== undefined) patch.recurrence_rule = input.recurrenceRule;
    if (input.checkinOpen !== undefined) patch.checkin_open = input.checkinOpen;
    if (input.expectedParticipants !== undefined)
      patch.expected_participants = input.expectedParticipants;
    if (input.actualParticipants !== undefined)
      patch.actual_participants = input.actualParticipants;
    if (input.youth1530Count !== undefined) patch.youth_15_30_count = input.youth1530Count;
    if (input.womenCount !== undefined) patch.women_count = input.womenCount;

    const { data, error } = await client
      .from("events")
      .update(patch)
      .eq("id", id)
      .select("*, event_co_organizers(community_id)")
      .maybeSingle<EventRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Événement introuvable.");

    await this.recalculateCommunityHealthDb(client, data.community_id);
    await this.appendAuditLog(actor, {
      action: "event.updated",
      entity: "event",
      entityId: data.id,
      metadata: { fields: Object.keys(input) },
    });
    return mapEvent(data);
  }

  public async deleteEvent(actor: ActorContext, id: string): Promise<{ deleted: boolean }> {
    assertPermission(actor, "events:write", "la suppression d'un événement");
    const client = this.getClient();
    const { data, error } = await client
      .from("events")
      .delete()
      .eq("id", id)
      .select("id, community_id")
      .maybeSingle<{ id: string; community_id: string }>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Événement introuvable.");
    await this.recalculateCommunityHealthDb(client, data.community_id);
    return { deleted: true };
  }

  public async registerForEvent(
    actor: ActorContext,
    eventId: string,
    input: EventRegistrationInput,
  ): Promise<Registration> {
    const event = await this.getEventByIdOrSlug(actor, eventId);
    if (!event) throw new AppError("NOT_FOUND", "Événement introuvable.");
    if (event.status !== "planned") {
      throw new AppError("VALIDATION_ERROR", "Les inscriptions sont closes.");
    }

    const emailHash = createHash("sha256")
      .update(input.email.trim().toLowerCase())
      .digest("hex");

    const client = this.getClient();
    const { count } = await client
      .from("registrations")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "confirmed");

    const status: Registration["status"] =
      event.capacity !== null && (count ?? 0) >= event.capacity ? "waitlist" : "confirmed";

    const { data, error } = await client
      .from("registrations")
      .insert({
        event_id: eventId,
        full_name: input.fullName,
        email_hash: emailHash,
        status,
      })
      .select("*")
      .single<RegistrationRow>();

    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", "Vous êtes déjà inscrit(e) à cet événement.");
      }
      throw new AppError("INTERNAL_ERROR", error.message);
    }

    return {
      id: data.id,
      eventId: data.event_id,
      fullName: data.full_name,
      emailHash: data.email_hash,
      status: data.status,
      createdAt: data.created_at,
    };
  }

  public async listCheckins(actor: ActorContext, eventId: string): Promise<Checkin[]> {
    assertPermission(actor, "checkins:read_raw", "les données de check-in");
    const client = this.getClient();
    const { data, error } = await client
      .from("checkins")
      .select("*")
      .eq("event_id", eventId)
      .returns<CheckinRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map((c) => ({
      id: c.id,
      eventId: c.event_id,
      clientCheckinId: c.client_checkin_id,
      ageGroup: c.age_group,
      gender: c.gender,
      checkedAt: c.checked_at,
    }));
  }

  public async submitCheckins(
    actor: ActorContext,
    eventId: string,
    items: CheckinItemInput[],
  ): Promise<CheckinSubmitResult> {
    const client = this.getClient();
    const { data: evRow } = await client
      .from("events")
      .select("id, checkin_open, is_public")
      .eq("id", eventId)
      .maybeSingle<{ id: string; checkin_open: boolean; is_public: boolean }>();
    if (!evRow || (!evRow.is_public && !canReadConfidential(actor))) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    if (!evRow.checkin_open && actor.role !== "admin") {
      throw new AppError("FORBIDDEN", "Le check-in QR n'est pas ouvert pour cet événement.");
    }

    const rows = items.map((item) => ({
      event_id: eventId,
      client_checkin_id: item.clientCheckinId,
      age_group: item.ageGroup,
      gender: item.gender,
      checked_at: item.checkedAt ?? new Date().toISOString(),
    }));

    const { data, error } = await client
      .from("checkins")
      .upsert(rows, { onConflict: "client_checkin_id", ignoreDuplicates: true })
      .select("*")
      .returns<CheckinRow[]>();

    if (error) throw new AppError("INTERNAL_ERROR", error.message);

    const { count } = await client
      .from("checkins")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId);

    const inserted = (data ?? []).map((c) => ({
      id: c.id,
      eventId: c.event_id,
      clientCheckinId: c.client_checkin_id,
      ageGroup: c.age_group,
      gender: c.gender,
      checkedAt: c.checked_at,
    }));

    return {
      insertedCount: inserted.length,
      duplicateCount: Math.max(0, items.length - inserted.length),
      totalCheckins: count ?? inserted.length,
      checkins: inserted,
    };
  }

  public async listReports(actor: ActorContext, eventId?: string): Promise<EventReport[]> {
    const client = this.getClient();
    const staff = canReadConfidential(actor);
    let query = client.from("reports").select("*").order("updated_at", { ascending: false });
    if (eventId) query = query.eq("event_id", eventId);
    if (!staff) query = query.eq("status", "public");

    const { data, error } = await query.returns<ReportRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map(mapReport);
  }

  public async getReportById(actor: ActorContext, id: string): Promise<EventReport | null> {
    const client = this.getClient();
    const { data, error } = await client
      .from("reports")
      .select("*")
      .eq("id", id)
      .maybeSingle<ReportRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) return null;
    if (data.status !== "public" && !canReadConfidential(actor)) return null;
    return mapReport(data);
  }

  public async upsertReport(actor: ActorContext, input: ReportUpsertInput): Promise<EventReport> {
    assertPermission(actor, "reports:write", "l'édition d'un compte rendu");
    const client = this.getClient();
    const { data: existing } = await client
      .from("reports")
      .select("*")
      .eq("event_id", input.eventId)
      .maybeSingle<ReportRow>();

    if (existing) {
      await client.from("report_versions").insert({
        report_id: existing.id,
        version: existing.version,
        snapshot: {
          summary: existing.summary,
          highlights: existing.highlights,
          status: existing.status,
        },
        edited_by: actor.userId,
      });

      const { data, error } = await client
        .from("reports")
        .update({
          version: existing.version + 1,
          summary: input.summary,
          highlights: input.highlights,
          difficulties: input.difficulties,
          recommendations: input.recommendations,
          lessons_learned: input.lessonsLearned,
          next_actions: input.nextActions,
          detected_metrics: input.detectedMetrics,
          source_type: input.sourceType,
          ai_generated: input.aiGenerated,
          ai_model: input.aiModel ?? existing.ai_model,
          status: input.status ?? existing.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single<ReportRow>();
      if (error || !data) throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur MAJ CR.");
      return mapReport(data);
    }

    const { data, error } = await client
      .from("reports")
      .insert({
        event_id: input.eventId,
        summary: input.summary,
        highlights: input.highlights,
        difficulties: input.difficulties,
        recommendations: input.recommendations,
        lessons_learned: input.lessonsLearned,
        next_actions: input.nextActions,
        detected_metrics: input.detectedMetrics,
        source_type: input.sourceType,
        ai_generated: input.aiGenerated,
        ai_model: input.aiModel ?? null,
        status: input.status ?? "draft",
      })
      .select("*")
      .single<ReportRow>();
    if (error || !data) throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur création CR.");
    return mapReport(data);
  }

  public async validateReport(
    actor: ActorContext,
    id: string,
    input: ReportValidateInput,
  ): Promise<EventReport> {
    assertPermission(actor, "reports:validate", "la validation d'un compte rendu");
    const client = this.getClient();
    if (actor.role === "member") {
      const { data: notif } = await client
        .from("notifications")
        .select("target_role, user_id")
        .eq("id", id)
        .maybeSingle<{ target_role: string; user_id: string | null }>();
      if (!notif) throw new AppError("NOT_FOUND", "Notification introuvable.");
      if (notif.target_role !== "member" && notif.user_id !== actor.userId) {
        throw new AppError("FORBIDDEN", "Accès non autorisé à cette notification.");
      }
    }
    const nowIso = new Date().toISOString();
    const patch: Record<string, unknown> = {
      status: input.publishPublic ? "public" : "validated",
      validated_by: actor.userId,
      validated_by_name: actor.fullName,
      validated_at: nowIso,
      updated_at: nowIso,
    };
    if (input.summary !== undefined) patch.summary = input.summary;
    if (input.highlights !== undefined) patch.highlights = input.highlights;
    if (input.difficulties !== undefined) patch.difficulties = input.difficulties;
    if (input.recommendations !== undefined) patch.recommendations = input.recommendations;
    if (input.lessonsLearned !== undefined) patch.lessons_learned = input.lessonsLearned;
    if (input.nextActions !== undefined) patch.next_actions = input.nextActions;
    if (input.detectedMetrics !== undefined) patch.detected_metrics = input.detectedMetrics;

    const { data, error } = await client
      .from("reports")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle<ReportRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Compte rendu introuvable.");

    await this.appendAuditLog(actor, {
      action: "report.validated",
      entity: "report",
      entityId: data.id,
      metadata: { status: data.status },
    });
    return mapReport(data);
  }

  public async listConventions(actor: ActorContext): Promise<Convention[]> {
    assertPermission(actor, "conventions:read", "les conventions confidentielles");
    const client = this.getClient();
    const { data, error } = await client
      .from("v_conventions_status")
      .select("*")
      .order("days_remaining", { ascending: true })
      .returns<ConventionViewRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map(mapConvention);
  }

  public async getConventionById(actor: ActorContext, id: string): Promise<Convention | null> {
    assertPermission(actor, "conventions:read", "une convention confidentielle");
    const client = this.getClient();
    const { data, error } = await client
      .from("v_conventions_status")
      .select("*")
      .eq("id", id)
      .maybeSingle<ConventionViewRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return data ? mapConvention(data) : null;
  }

  public async createConvention(
    actor: ActorContext,
    input: ConventionCreateInput,
  ): Promise<Convention> {
    assertPermission(actor, "conventions:write", "la création d'une convention");
    const client = this.getClient();
    const { data, error } = await client
      .from("conventions")
      .insert({
        community_id: input.communityId,
        title: input.title,
        starts_at: input.startsAt,
        expires_at: input.expiresAt,
        status_override: input.statusOverride ?? null,
        alert_days: input.alertDays,
        document_path: input.documentPath ?? null,
        renewal_notes: input.renewalNotes,
        parent_convention_id: input.parentConventionId ?? null,
      })
      .select("id")
      .single<{ id: string }>();

    if (error || !data) throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur création convention.");
    await this.recalculateCommunityHealthDb(client, input.communityId);
    const created = await this.getConventionById(actor, data.id);
    if (!created) throw new AppError("INTERNAL_ERROR", "Convention créée introuvable.");
    await this.appendAuditLog(actor, {
      action: "convention.created",
      entity: "convention",
      entityId: created.id,
      metadata: { title: created.title, communityId: created.communityId },
    });
    return created;
  }

  public async updateConvention(
    actor: ActorContext,
    id: string,
    input: ConventionUpdateInput,
  ): Promise<Convention> {
    assertPermission(actor, "conventions:write", "la modification d'une convention");
    const client = this.getClient();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.title !== undefined) patch.title = input.title;
    if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
    if (input.expiresAt !== undefined) patch.expires_at = input.expiresAt;
    if (input.statusOverride !== undefined) patch.status_override = input.statusOverride;
    if (input.alertDays !== undefined) patch.alert_days = input.alertDays;
    if (input.documentPath !== undefined) patch.document_path = input.documentPath;
    if (input.renewalNotes !== undefined) patch.renewal_notes = input.renewalNotes;
    if (input.reminderSentAt !== undefined) patch.reminder_sent_at = input.reminderSentAt;

    const { data, error } = await client
      .from("conventions")
      .update(patch)
      .eq("id", id)
      .select("id, community_id")
      .maybeSingle<{ id: string; community_id: string }>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Convention introuvable.");

    await this.recalculateCommunityHealthDb(client, data.community_id);
    const updated = await this.getConventionById(actor, id);
    if (!updated) throw new AppError("NOT_FOUND", "Convention introuvable.");
    const fields = Object.keys(input);
    const action =
      input.reminderSentAt !== undefined && fields.length === 1
        ? "convention.reminded"
        : "convention.updated";
    await this.appendAuditLog(actor, {
      action,
      entity: "convention",
      entityId: updated.id,
      metadata: { fields },
    });
    return updated;
  }

  public async recordConventionReminder(actor: ActorContext, id: string): Promise<Convention> {
    return this.updateConvention(actor, id, { reminderSentAt: new Date().toISOString() });
  }

  public async getConventionSignedUrl(
    actor: ActorContext,
    id: string,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    assertPermission(actor, "conventions:read", "le document PDF de convention");
    const conv = await this.getConventionById(actor, id);
    if (!conv) throw new AppError("NOT_FOUND", "Convention introuvable.");
    if (!conv.documentPath) {
      throw new AppError("NOT_FOUND", "Aucun document PDF joint.");
    }

    const client = this.getClient();
    const { data, error } = await client.storage
      .from("conventions")
      .createSignedUrl(conv.documentPath, 120);

    if (error || !data?.signedUrl) {
      throw new AppError("INTERNAL_ERROR", "Impossible de générer l'URL signée.");
    }

    await this.appendAuditLog(actor, {
      action: "convention.document_viewed",
      entity: "convention",
      entityId: conv.id,
      metadata: { documentPath: conv.documentPath },
    });
    return { url: data.signedUrl, expiresInSeconds: 120 };
  }

  public async listParticipants(actor: ActorContext, eventId?: string): Promise<Participant[]> {
    assertRole(actor, ["admin"], "la liste nominative des participants");
    const client = this.getClient();
    let query = client.from("participants").select("*");
    if (eventId) query = query.eq("event_id", eventId);
    const { data, error } = await query.returns<ParticipantRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map((p) => ({
      id: p.id,
      eventId: p.event_id,
      fullName: p.full_name,
      email: p.email,
      phone: p.phone,
      ageGroup: p.age_group,
      gender: p.gender,
      consentCommunications: p.consent_communications,
      createdAt: p.created_at,
    }));
  }

  public async getImpactSummary(actor: ActorContext, year?: number): Promise<ImpactSummaryData> {
    const client = this.getClient();
    const [{ data: kpiRow }, { data: monthlyRows }, { data: demoRows }, { data: goalRows }] =
      await Promise.all([
        client.from("v_kpi_global").select("*").maybeSingle<KpiGlobalRow>(),
        client.from("v_kpi_monthly").select("*").returns<KpiMonthlyRow[]>(),
        client.from("v_inclusion_demographics").select("*").returns<DemographicsViewRow[]>(),
        client.from("goals").select("*").returns<GoalRow[]>(),
      ]);

    const kpi: KpiGlobal = {
      activeCommunities: kpiRow?.active_communities ?? 0,
      completedEvents: kpiRow?.completed_events ?? 0,
      upcomingEvents: kpiRow?.upcoming_events ?? 0,
      totalParticipants: kpiRow?.total_participants ?? 0,
      youth1530Pct: Number(kpiRow?.youth_15_30_pct ?? 0),
      womenPct: Number(kpiRow?.women_pct ?? 0),
    };

    const monthly: KpiMonthlyPoint[] = (monthlyRows ?? [])
      .filter((m) => !year || m.year === year)
      .map((m) => ({
        monthDate: m.month_date,
        year: m.year,
        month: m.month,
        locationName: m.location_name,
        eventsCount: m.events_count,
        participantsCount: m.participants_count,
        youthCount: m.youth_count,
        womenCount: m.women_count,
      }));

    const rawCells: DemographicCell[] = (demoRows ?? []).map((d) => {
      const masked = maskSmallCount(d.raw_count);
      return {
        ageGroup: d.age_group,
        gender: d.gender,
        rawCount: d.raw_count,
        isSuppressed: masked.isSuppressed,
        safeCount: masked.safeCount,
      };
    });
    const demographics = scopeDemographicCellsForRole(rawCells, actor.role);

    const goals: Goal[] = (goalRows ?? []).map((g) => ({
      id: g.id,
      metric: g.metric,
      label: g.label,
      targetValue: Number(g.target_value),
      period: g.period,
      updatedAt: g.updated_at,
    }));

    const events = await this.listEvents(actor, { status: "completed", ...(year ? { year } : {}) });
    const communities = await this.listCommunities(actor);
    const comMap = new Map(communities.map((c) => [c.id, c.name]));

    const highlights: ImpactHighlight[] = events
      .filter((e) => (e.actualParticipants ?? 0) > 0)
      .sort((a, b) => (b.actualParticipants ?? 0) - (a.actualParticipants ?? 0))
      .slice(0, 4)
      .map((e) => ({
        eventId: e.id,
        title: e.title,
        communityName: comMap.get(e.communityId) ?? "IFT",
        date: e.eventDate,
        actualParticipants: e.actualParticipants ?? 0,
      }));

    const now = new Date();
    const sparkline12m: number[] = [];
    for (let i = 11; i >= 0; i--) {
      const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const y = target.getUTCFullYear();
      const m = target.getUTCMonth() + 1;
      const sumP = monthly
        .filter((pt) => pt.year === y && pt.month === m)
        .reduce((acc, pt) => acc + pt.participantsCount, 0);
      sparkline12m.push(sumP);
    }

    return { kpi, monthly, goals, demographics, highlights, sparkline12m };
  }

  public async listMedia(actor: ActorContext, eventId?: string): Promise<MediaItem[]> {
    const client = this.getClient();
    const staff = canReadConfidential(actor);
    let query = client.from("media").select("*");
    if (eventId) query = query.eq("event_id", eventId);
    if (!staff) query = query.eq("consent_confirmed", true).eq("status", "approved");
    const { data, error } = await query.returns<MediaRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map((m) => ({
      id: m.id,
      eventId: m.event_id,
      url: m.url,
      caption: m.caption,
      consentConfirmed: m.consent_confirmed,
      status: m.status,
      createdAt: m.created_at,
    }));
  }

  public async listNotifications(actor: ActorContext): Promise<NotificationItem[]> {
    assertPermission(actor, "notifications:read", "les notifications");
    const client = this.getClient();
    const { data, error } = await client
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .returns<NotificationRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? [])
      .filter((n) => {
        if (actor.role === "admin") return true;
        if (actor.role === "direction") return n.target_role !== "member";
        return n.target_role === "member" || n.user_id === actor.userId;
      })
      .map(mapNotification);
  }

  public async createNotification(
    _actor: ActorContext,
    input: Omit<NotificationItem, "id" | "createdAt" | "readAt" | "resolvedAt">,
  ): Promise<NotificationItem> {
    const client = this.getClient();
    const { data, error } = await client
      .from("notifications")
      .insert({
        user_id: input.userId,
        target_role: input.targetRole,
        type: input.type,
        severity: input.severity,
        title: input.title,
        message: input.message,
        entity: input.entity,
        entity_id: input.entityId,
        action_label: input.actionLabel,
        action_type: input.actionType,
        due_at: input.dueAt,
      })
      .select("*")
      .single<NotificationRow>();
    if (error || !data) throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur création notification.");
    return mapNotification(data);
  }

  public async updateNotification(
    actor: ActorContext,
    id: string,
    action: "read" | "resolve" | "reopen",
  ): Promise<NotificationItem> {
    assertPermission(actor, "notifications:read", "les notifications");
    if (action !== "read") assertRole(actor, ["admin"], "la gestion des alertes");
    const client = this.getClient();
    if (actor.role === "member") {
      const { data: notif } = await client
        .from("notifications")
        .select("target_role, user_id")
        .eq("id", id)
        .maybeSingle<{ target_role: string; user_id: string | null }>();
      if (!notif) throw new AppError("NOT_FOUND", "Notification introuvable.");
      if (notif.target_role !== "member" && notif.user_id !== actor.userId) {
        throw new AppError("FORBIDDEN", "Accès non autorisé à cette notification.");
      }
    }
    const nowIso = new Date().toISOString();
    const patch =
      action === "read"
        ? { read_at: nowIso }
        : action === "resolve"
          ? { resolved_at: nowIso, read_at: nowIso }
          : { resolved_at: null };
    const { data, error } = await client
      .from("notifications")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle<NotificationRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Notification introuvable.");
    return mapNotification(data);
  }

  public async getPublicSettings(): Promise<PortalSettings> {
    const client = this.getClient();
    const { data } = await client
      .from("portal_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle<PortalSettingsRow>();
    if (!data) {
      return createInitialSeedState().settings;
    }
    return {
      id: data.id,
      timezone: data.timezone,
      conventionAlertDays: data.convention_alert_days,
      tickerMessages: data.ticker_messages,
      brandName: data.brand_name,
      updatedAt: data.updated_at,
    };
  }

  public async getAdminSettings(
    actor: ActorContext,
  ): Promise<{ settings: PortalSettings; goals: Goal[] }> {
    assertPermission(actor, "settings:read", "les paramètres");
    const settings = await this.getPublicSettings();
    const client = this.getClient();
    const { data: goalRows } = await client.from("goals").select("*").returns<GoalRow[]>();
    const goals: Goal[] = (goalRows ?? []).map((g) => ({
      id: g.id,
      metric: g.metric,
      label: g.label,
      targetValue: Number(g.target_value),
      period: g.period,
      updatedAt: g.updated_at,
    }));
    return { settings, goals };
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
    assertPermission(actor, "settings:write", "les paramètres");
    const client = this.getClient();
    if (patch.settings) {
      await client
        .from("portal_settings")
        .update({
          ...(patch.settings.timezone ? { timezone: patch.settings.timezone } : {}),
          ...(patch.settings.conventionAlertDays
            ? { convention_alert_days: patch.settings.conventionAlertDays }
            : {}),
          ...(patch.settings.tickerMessages
            ? { ticker_messages: patch.settings.tickerMessages }
            : {}),
          ...(patch.settings.brandName ? { brand_name: patch.settings.brandName } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
    }
    if (patch.goals) {
      for (const g of patch.goals) {
        await client
          .from("goals")
          .update({ target_value: g.targetValue, updated_at: new Date().toISOString() })
          .eq("metric", g.metric);
      }
    }
    return this.getAdminSettings(actor);
  }

  public async listAuditLogs(
    actor: ActorContext,
    limit = 50,
    offset = 0,
  ): Promise<{ items: AuditLog[]; total: number }> {
    assertPermission(actor, "audit:read", "le journal d'audit");
    const client = this.getClient();
    const { data, count, error } = await client
      .from("audit_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1)
      .returns<AuditLogRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return {
      items: (data ?? []).map((a) => ({
        id: a.id,
        actorId: a.actor_id,
        actorName: a.actor_name,
        actorRole: a.actor_role,
        action: a.action,
        entity: a.entity,
        entityId: a.entity_id,
        metadata: a.metadata,
        createdAt: a.created_at,
      })),
      total: count ?? 0,
    };
  }

  public async appendAuditLog(
    actor: ActorContext,
    entry: Pick<AuditLog, "action" | "entity" | "entityId" | "metadata">,
  ): Promise<AuditLog> {
    const client = this.getClient();
    const { data } = await client
      .from("audit_logs")
      .insert({
        actor_id: actor.userId,
        actor_name: actor.fullName,
        actor_role: actor.role,
        action: entry.action,
        entity: entry.entity,
        entity_id: entry.entityId,
        metadata: entry.metadata,
      })
      .select("*")
      .maybeSingle<AuditLogRow>();

    return {
      id: data?.id ?? randomUUID(),
      actorId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      metadata: entry.metadata,
      createdAt: data?.created_at ?? new Date().toISOString(),
    };
  }

  public async listSyncLogs(actor: ActorContext): Promise<SyncLog[]> {
    assertPermission(actor, "notion:read", "les logs Notion");
    const client = this.getClient();
    const { data, error } = await client
      .from("sync_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<SyncLogRow[]>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    return (data ?? []).map((s) => ({
      id: s.id,
      entity: s.entity,
      entityId: s.entity_id,
      direction: s.direction,
      idempotencyKey: s.idempotency_key,
      status: s.status,
      errorMessage: s.error_message,
      conflictPayload: s.conflict_payload,
      createdAt: s.created_at,
    }));
  }

  public async appendSyncLog(
    actor: ActorContext,
    entry: Omit<SyncLog, "id" | "createdAt">,
  ): Promise<SyncLog> {
    assertPermission(actor, "notion:sync", "l'écriture de sync_logs");
    const client = this.getClient();
    const { data, error } = await client
      .from("sync_logs")
      .insert({
        entity: entry.entity,
        entity_id: entry.entityId,
        direction: entry.direction,
        idempotency_key: entry.idempotencyKey,
        status: entry.status,
        error_message: entry.errorMessage,
        conflict_payload: entry.conflictPayload,
      })
      .select("*")
      .single<SyncLogRow>();
    if (error || !data) throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur sync_logs.");
    return {
      id: data.id,
      entity: data.entity,
      entityId: data.entity_id,
      direction: data.direction,
      idempotencyKey: data.idempotency_key,
      status: data.status,
      errorMessage: data.error_message,
      conflictPayload: data.conflict_payload,
      createdAt: data.created_at,
    };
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
    const client = this.getClient();
    const updateData: Record<string, unknown> = { sync_status: patch.syncStatus };
    if (patch.notionPageId !== undefined) updateData.notion_page_id = patch.notionPageId;
    if (patch.notionLastEditedAt !== undefined)
      updateData.notion_last_edited_at = patch.notionLastEditedAt;

    const { data, error } = await client
      .from("events")
      .update(updateData)
      .eq("id", eventId)
      .select("*, event_co_organizers(community_id)")
      .maybeSingle<EventRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Événement introuvable.");
    return mapEvent(data);
  }

  public async resolveSyncConflict(
    actor: ActorContext,
    eventId: string,
    resolution: "keep_portal" | "keep_notion" | "merge",
    mergedFields?: { title?: string; actualParticipants?: number; locationName?: string },
  ): Promise<{ event: EventItem; syncLog: SyncLog }> {
    assertPermission(actor, "notion:sync", "la résolution de conflit Notion");
    const existing = await this.getEventByIdOrSlug(actor, eventId);
    if (!existing) throw new AppError("NOT_FOUND", "Événement introuvable.");

    const client = this.getClient();
    const patch: Record<string, unknown> = {
      sync_status: "synced",
      notion_last_edited_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (resolution === "merge" && mergedFields) {
      if (mergedFields.title) patch.title = mergedFields.title;
      if (typeof mergedFields.actualParticipants === "number")
        patch.actual_participants = mergedFields.actualParticipants;
      if (mergedFields.locationName) patch.location_name = mergedFields.locationName;
    }

    const { data: evRow, error } = await client
      .from("events")
      .update(patch)
      .eq("id", eventId)
      .select("*, event_co_organizers(community_id)")
      .single<EventRow>();
    if (error || !evRow) throw new AppError("INTERNAL_ERROR", error?.message ?? "Erreur résolution.");

    const syncLog = await this.appendSyncLog(actor, {
      entity: "event",
      entityId: eventId,
      direction: "push",
      idempotencyKey: `resolve-${eventId}-${Date.now()}`,
      status: "success",
      errorMessage: null,
      conflictPayload: { resolution },
    });

    await this.appendAuditLog(actor, {
      action: "notion.conflict_resolved",
      entity: "event",
      entityId: eventId,
      metadata: { resolution },
    });

    return { event: mapEvent(evRow), syncLog };
  }

  public async createAILog(
    _actor: ActorContext,
    entry: Omit<AILog, "id" | "createdAt" | "feedback">,
  ): Promise<AILog> {
    const client = this.getClient();
    const { data, error } = await client
      .from("ai_logs")
      .insert({
        user_id: entry.userId,
        role: entry.role,
        action: entry.action,
        question: entry.question,
        answer_json: entry.answerJson,
        sources: entry.sources,
        model: entry.model,
      })
      .select("*")
      .single<AILogRow>();
    if (error || !data) {
      return {
        id: randomUUID(),
        ...entry,
        feedback: null,
        createdAt: new Date().toISOString(),
      };
    }
    return {
      id: data.id,
      userId: data.user_id,
      role: data.role,
      action: data.action,
      question: data.question,
      answerJson: data.answer_json,
      sources: data.sources,
      model: data.model,
      feedback: data.feedback,
      createdAt: data.created_at,
    };
  }

  public async updateAIFeedback(
    _actor: ActorContext,
    logId: string,
    feedback: Exclude<AIFeedback, null>,
  ): Promise<AILog> {
    const client = this.getClient();
    const { data, error } = await client
      .from("ai_logs")
      .update({ feedback })
      .eq("id", logId)
      .select("*")
      .maybeSingle<AILogRow>();
    if (error) throw new AppError("INTERNAL_ERROR", error.message);
    if (!data) throw new AppError("NOT_FOUND", "Journal IA introuvable.");
    return {
      id: data.id,
      userId: data.user_id,
      role: data.role,
      action: data.action,
      question: data.question,
      answerJson: data.answer_json,
      sources: data.sources,
      model: data.model,
      feedback: data.feedback,
      createdAt: data.created_at,
    };
  }

  public async searchArchives(
    actor: ActorContext,
    query: string,
  ): Promise<SearchArchivesResult> {
    const [communities, events, reports] = await Promise.all([
      this.listCommunities(actor, { q: query }),
      this.listEvents(actor),
      this.listReports(actor),
    ]);

    const filteredEvents = events.filter((e) =>
      fuzzyMatchesText(`${e.title} ${e.description} ${e.locationName} ${e.neighborhood}`, query),
    );
    const filteredReports = reports.filter((r) =>
      fuzzyMatchesText(`${r.summary} ${r.highlights.join(" ")} ${r.lessonsLearned}`, query),
    );

    const conventions = canReadConfidential(actor)
      ? (await this.listConventions(actor)).filter((c) =>
          fuzzyMatchesText(`${c.title} ${c.communityName ?? ""} ${c.renewalNotes}`, query),
        )
      : [];

    return {
      communities,
      events: filteredEvents,
      reports: filteredReports,
      conventions,
    };
  }

  public async simulateDemoEvent(
    actor: ActorContext,
  ): Promise<{ event: EventItem; notification: NotificationItem }> {
    const communities = await this.listCommunities(actor);
    const first = communities[0];
    if (!first) throw new AppError("INTERNAL_ERROR", "Aucune communauté disponible.");

    const now = new Date();
    const created = await this.createEvent(
      { ...actor, role: "admin", fullName: actor.fullName || "Démo Live" },
      {
        communityId: first.id,
        coOrganizerIds: communities[1] ? [communities[1].id] : [],
        title: "Atelier éclair : Agents IA & Langues togolaises (Démo live)",
        description: "Événement simulé en direct.",
        eventFormat: "atelier",
        eventDate: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
        endDate: now.toISOString(),
        locationName: "Médiathèque de l'IFT",
        neighborhood: "Centre-ville (IFT)",
        capacity: 60,
        isPublic: true,
        status: "completed",
        checkinOpen: true,
        expectedParticipants: 45,
        actualParticipants: 54,
        youth1530Count: 44,
        womenCount: 26,
        forceRoomConflict: true,
      },
    );

    const client = this.getClient();
    const { data: notifRow } = await client
      .from("notifications")
      .insert({
        target_role: "admin",
        type: "missing_report",
        severity: "warning",
        title: "Nouveau compte rendu à rédiger",
        message: `${created.title} vient de se terminer (54 présents) sans compte rendu.`,
        entity: "event",
        entity_id: created.id,
        action_label: "Rédiger avec l'IA",
        action_type: "capture_report",
      })
      .select("*")
      .single<NotificationRow>();

    return {
      event: created,
      notification: notifRow
        ? mapNotification(notifRow)
        : {
            id: randomUUID(),
            userId: null,
            targetRole: "admin",
            type: "missing_report",
            severity: "warning",
            title: "Nouveau compte rendu à rédiger",
            message: `${created.title} sans compte rendu.`,
            entity: "event",
            entityId: created.id,
            actionLabel: "Rédiger avec l'IA",
            actionType: "capture_report",
            dueAt: null,
            readAt: null,
            resolvedAt: null,
            createdAt: now.toISOString(),
          },
    };
  }

  public async resetDemo(actor: ActorContext): Promise<{ resetAt: string }> {
    const client = this.getClient();
    const seed = createInitialSeedState();
    // Restauration idempotente des entités seed principales
    for (const c of seed.communities) {
      await client.from("communities").upsert({
        id: c.id,
        slug: c.slug,
        name: c.name,
        domain: c.domain,
        domain_label: c.domainLabel,
        description: c.description,
        summary_ai: c.summaryAi,
        color_hex: c.colorHex,
        status: c.status,
        member_count: c.memberCount,
        contact_name: c.contactName,
        contact_email: c.contactEmail,
        contact_phone: c.contactPhone,
        preferred_channel: c.preferredChannel,
        tags: c.tags,
        links: c.links,
        health_score: c.healthScore,
        health_trend: c.healthTrend,
        health_breakdown: c.healthBreakdown,
      });
    }
    await this.appendAuditLog(actor, {
      action: "demo.reset",
      entity: "portal_settings",
      entityId: "1",
      metadata: {},
    });
    return { resetAt: new Date().toISOString() };
  }

  public async recomputeAllHealthScores(): Promise<void> {
    const client = this.getClient();
    const { data } = await client.from("communities").select("id").returns<Array<{ id: string }>>();
    for (const row of data ?? []) {
      await this.recalculateCommunityHealthDb(client, row.id);
    }
  }
}

let cachedSupabaseRepo: SupabaseSankofaRepository | null = null;
export function getSupabaseRepository(): SupabaseSankofaRepository {
  if (!cachedSupabaseRepo) {
    cachedSupabaseRepo = new SupabaseSankofaRepository();
  }
  return cachedSupabaseRepo;
}

// Utilitaire exporté pour garder la cohérence de calcul de convention si utilisé hors SQL
export { computeConventionStatusFields };
