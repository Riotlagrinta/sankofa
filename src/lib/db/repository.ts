import { getRuntimeCapabilities } from "@/lib/env";
import type {
  ActorContext,
  AIFeedback,
  AILog,
  AuditLog,
  Checkin,
  Community,
  CommunityPassport,
  CommunityProposal,
  Convention,
  EventItem,
  EventReport,
  Goal,
  ImpactSummaryData,
  MediaItem,
  NotificationItem,
  Participant,
  PortalSettings,
  Registration,
  SyncLog,
} from "@/types/domain";
import { z } from "zod";
import type {
  CommunityCreateSchema,
  CommunityFilterSchema,
  CommunityProposalCreateSchema,
  CommunityUpdateSchema,
} from "@/lib/schemas/community";
import type {
  CheckinItemSchema,
  EventCreateSchema,
  EventFilterSchema,
  EventRegistrationCreateSchema,
  EventUpdateSchema,
} from "@/lib/schemas/event";
import type { ReportUpsertSchema, ReportValidateSchema } from "@/lib/schemas/report";
import type {
  ConventionCreateSchema,
  ConventionUpdateSchema,
} from "@/lib/schemas/convention";

export type CommunityCreateInput = z.infer<typeof CommunityCreateSchema>;
export type CommunityUpdateInput = z.infer<typeof CommunityUpdateSchema>;
export type CommunityFilterInput = z.infer<typeof CommunityFilterSchema>;
export type CommunityProposalInput = z.infer<typeof CommunityProposalCreateSchema>;

export type EventCreateInput = z.infer<typeof EventCreateSchema>;
export type EventUpdateInput = z.infer<typeof EventUpdateSchema>;
export type EventFilterInput = z.infer<typeof EventFilterSchema>;
export type EventRegistrationInput = z.infer<typeof EventRegistrationCreateSchema>;
export type CheckinItemInput = z.infer<typeof CheckinItemSchema>;

export type ReportUpsertInput = z.infer<typeof ReportUpsertSchema>;
export type ReportValidateInput = z.infer<typeof ReportValidateSchema>;

export type ConventionCreateInput = z.infer<typeof ConventionCreateSchema>;
export type ConventionUpdateInput = z.infer<typeof ConventionUpdateSchema>;

export interface SearchArchivesResult {
  communities: Community[];
  events: EventItem[];
  reports: EventReport[];
  conventions: Convention[];
}

export interface CheckinSubmitResult {
  insertedCount: number;
  duplicateCount: number;
  totalCheckins: number;
  checkins: Checkin[];
}

export interface SankofaRepository {
  readonly mode: "local" | "supabase";

  // Communities
  listCommunities(actor: ActorContext, filter?: CommunityFilterInput): Promise<Community[]>;
  getCommunityBySlug(actor: ActorContext, slug: string): Promise<Community | null>;
  getCommunityPassport(actor: ActorContext, slug: string): Promise<CommunityPassport | null>;
  createCommunity(actor: ActorContext, input: CommunityCreateInput): Promise<Community>;
  updateCommunity(actor: ActorContext, slug: string, input: CommunityUpdateInput): Promise<Community>;
  deleteCommunity(actor: ActorContext, slug: string): Promise<{ deleted: boolean }>;
  listProposals(actor: ActorContext, slug?: string): Promise<CommunityProposal[]>;
  createProposal(actor: ActorContext, slug: string, input: CommunityProposalInput): Promise<CommunityProposal>;
  reviewProposal(
    actor: ActorContext,
    slug: string,
    proposalId: string,
    decision: "approved" | "rejected",
  ): Promise<CommunityProposal>;

  // Events, registrations, checkins
  listEvents(actor: ActorContext, filter?: EventFilterInput): Promise<EventItem[]>;
  getEventByIdOrSlug(actor: ActorContext, idOrSlug: string): Promise<EventItem | null>;
  createEvent(actor: ActorContext, input: EventCreateInput): Promise<EventItem>;
  updateEvent(actor: ActorContext, id: string, input: EventUpdateInput): Promise<EventItem>;
  deleteEvent(actor: ActorContext, id: string): Promise<{ deleted: boolean }>;
  registerForEvent(actor: ActorContext, eventId: string, input: EventRegistrationInput): Promise<Registration>;
  listCheckins(actor: ActorContext, eventId: string): Promise<Checkin[]>;
  submitCheckins(actor: ActorContext, eventId: string, items: CheckinItemInput[]): Promise<CheckinSubmitResult>;

  // Reports
  listReports(actor: ActorContext, eventId?: string): Promise<EventReport[]>;
  getReportById(actor: ActorContext, id: string): Promise<EventReport | null>;
  upsertReport(actor: ActorContext, input: ReportUpsertInput): Promise<EventReport>;
  validateReport(actor: ActorContext, id: string, input: ReportValidateInput): Promise<EventReport>;

  // Conventions (confidentiel)
  listConventions(actor: ActorContext): Promise<Convention[]>;
  getConventionById(actor: ActorContext, id: string): Promise<Convention | null>;
  createConvention(actor: ActorContext, input: ConventionCreateInput): Promise<Convention>;
  updateConvention(actor: ActorContext, id: string, input: ConventionUpdateInput): Promise<Convention>;
  recordConventionReminder(actor: ActorContext, id: string): Promise<Convention>;
  getConventionSignedUrl(actor: ActorContext, id: string): Promise<{ url: string; expiresInSeconds: number }>;

  // Participants (nominatif, admin strict)
  listParticipants(actor: ActorContext, eventId?: string): Promise<Participant[]>;

  // Impact & Demographics
  getImpactSummary(actor: ActorContext, year?: number): Promise<ImpactSummaryData>;

  // Media
  listMedia(actor: ActorContext, eventId?: string): Promise<MediaItem[]>;

  // Notifications
  listNotifications(actor: ActorContext): Promise<NotificationItem[]>;
  createNotification(
    actor: ActorContext,
    input: Omit<NotificationItem, "id" | "createdAt" | "readAt" | "resolvedAt">,
  ): Promise<NotificationItem>;
  updateNotification(
    actor: ActorContext,
    id: string,
    action: "read" | "resolve" | "reopen",
  ): Promise<NotificationItem>;

  // Settings & Goals
  getPublicSettings(): Promise<PortalSettings>;
  getAdminSettings(actor: ActorContext): Promise<{ settings: PortalSettings; goals: Goal[] }>;
  updateAdminSettings(
    actor: ActorContext,
    patch: {
      settings?: Partial<Pick<PortalSettings, "timezone" | "conventionAlertDays" | "tickerMessages" | "brandName">>;
      goals?: Array<{ metric: Goal["metric"]; targetValue: number }>;
    },
  ): Promise<{ settings: PortalSettings; goals: Goal[] }>;

  // Logs & Search
  listAuditLogs(actor: ActorContext, limit?: number, offset?: number): Promise<{ items: AuditLog[]; total: number }>;
  appendAuditLog(
    actor: ActorContext,
    entry: Pick<AuditLog, "action" | "entity" | "entityId" | "metadata">,
  ): Promise<AuditLog>;
  listSyncLogs(actor: ActorContext): Promise<SyncLog[]>;
  appendSyncLog(actor: ActorContext, entry: Omit<SyncLog, "id" | "createdAt">): Promise<SyncLog>;
  updateEventSyncState(
    actor: ActorContext,
    eventId: string,
    patch: {
      syncStatus: EventItem["syncStatus"];
      notionPageId?: string | null;
      notionLastEditedAt?: string | null;
    },
  ): Promise<EventItem>;
  resolveSyncConflict(
    actor: ActorContext,
    eventId: string,
    resolution: "keep_portal" | "keep_notion" | "merge",
    mergedFields?: { title?: string; actualParticipants?: number; locationName?: string },
  ): Promise<{ event: EventItem; syncLog: SyncLog }>;
  createAILog(actor: ActorContext, entry: Omit<AILog, "id" | "createdAt" | "feedback">): Promise<AILog>;
  updateAIFeedback(actor: ActorContext, logId: string, feedback: Exclude<AIFeedback, null>): Promise<AILog>;
  searchArchives(actor: ActorContext, query: string): Promise<SearchArchivesResult>;

  // Demo & Maintenance
  simulateDemoEvent(actor: ActorContext): Promise<{ event: EventItem; notification: NotificationItem }>;
  resetDemo(actor: ActorContext): Promise<{ resetAt: string }>;
  recomputeAllHealthScores(): Promise<void>;
}

import { getLocalRepository } from "./local-repository";
import { getSupabaseRepository } from "./supabase-repository";

export function getRepository(): SankofaRepository {
  const caps = getRuntimeCapabilities();
  if (caps.dbMode === "supabase") {
    return getSupabaseRepository();
  }
  return getLocalRepository();
}
