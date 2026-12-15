export type UserRole = "admin" | "direction" | "member" | "public";

export interface ActorContext {
  userId: string | null;
  role: UserRole;
  fullName: string;
  email?: string | null;
  communityId?: string | null;
  isDemo: boolean;
}

export type CommunityDomain =
  | "ia"
  | "web"
  | "design"
  | "cyber"
  | "entre"
  | "impact";

export type CommunityStatus = "conventioned" | "active" | "paused" | "archived";

export type PreferredChannel = "whatsapp" | "email" | "phone" | "linkedin";

export type HealthTrend = "up" | "flat" | "down";

export type HealthStatusColor = "green" | "orange" | "red";

export interface HealthBreakdown {
  recencyScore: number;
  frequencyScore: number;
  attendanceScore: number;
  reportScore: number;
  conventionScore: number;
  total: number;
  statusColor: HealthStatusColor;
  explanation: string;
  suggestedAction: string | null;
}

export interface CommunityLinks {
  website?: string;
  linkedin?: string;
  github?: string;
  whatsapp?: string;
  facebook?: string;
}

export interface Community {
  id: string;
  slug: string;
  name: string;
  domain: CommunityDomain;
  domainLabel: string;
  description: string;
  summaryAi: string | null;
  colorHex: string;
  status: CommunityStatus;
  memberCount: number;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  preferredChannel: PreferredChannel | null;
  tags: string[];
  links: CommunityLinks;
  healthScore: number;
  healthTrend: HealthTrend;
  healthBreakdown: HealthBreakdown;
  healthUpdatedAt: string;
  firstContactAt: string | null;
  notionPageId: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EventFormat =
  | "atelier"
  | "hackathon"
  | "panel"
  | "cine_debat"
  | "conference"
  | "autre";

export type EventStatus = "planned" | "completed" | "cancelled";

export type SyncStatus = "synced" | "pending" | "error" | "conflict";

export interface EventItem {
  id: string;
  slug: string;
  communityId: string;
  coOrganizerIds: string[];
  title: string;
  description: string;
  eventFormat: EventFormat;
  eventDate: string;
  endDate: string | null;
  locationName: string;
  neighborhood: string;
  capacity: number | null;
  isPublic: boolean;
  status: EventStatus;
  recurrenceRule: string | null;
  qrToken: string;
  checkinOpen: boolean;
  coverImage: string | null;
  registrationUrl: string | null;
  onlineUrl: string | null;
  expectedParticipants: number;
  actualParticipants: number | null;
  youth1530Count: number | null;
  womenCount: number | null;
  notionPageId: string | null;
  notionLastEditedAt: string | null;
  syncStatus: SyncStatus;
  createdAt: string;
  updatedAt: string;
}

export type ReportStatus = "draft" | "validated" | "public";

export type ReportSourceType = "text" | "voice" | "photo" | "manual";

export interface DetectedMetrics {
  registered?: number;
  actualParticipants?: number;
  youth1530?: number;
  womenCount?: number;
}

export interface EventReport {
  id: string;
  eventId: string;
  version: number;
  status: ReportStatus;
  summary: string;
  highlights: string[];
  difficulties: string[];
  recommendations: string[];
  lessonsLearned: string;
  nextActions: string[];
  detectedMetrics: DetectedMetrics;
  sourceType: ReportSourceType;
  aiGenerated: boolean;
  aiModel: string | null;
  validatedBy: string | null;
  validatedByName: string | null;
  validatedAt: string | null;
  notionPageId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportVersion {
  id: string;
  reportId: string;
  version: number;
  snapshot: Record<string, unknown>;
  editedBy: string | null;
  createdAt: string;
}

export type ConventionOverrideStatus = "negotiating" | "archived" | null;

export type ConventionComputedStatus =
  | "active"
  | "expiring_soon"
  | "expired"
  | "negotiating"
  | "archived";

export interface Convention {
  id: string;
  communityId: string;
  communityName?: string;
  communitySlug?: string;
  title: string;
  startsAt: string;
  expiresAt: string;
  statusOverride: ConventionOverrideStatus;
  computedStatus: ConventionComputedStatus;
  daysRemaining: number;
  alertDays: number[];
  documentPath: string | null;
  renewalNotes: string;
  reminderSentAt: string | null;
  parentConventionId: string | null;
  notionPageId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AgeGroup = "under_15" | "15_24" | "25_30" | "over_30";

export type Gender = "female" | "male" | "non_binary" | "prefer_not_to_say";

export interface Participant {
  id: string;
  eventId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  ageGroup: AgeGroup | null;
  gender: Gender | null;
  consentCommunications: boolean;
  createdAt: string;
}

export type RegistrationStatus = "confirmed" | "waitlist" | "cancelled";

export interface Registration {
  id: string;
  eventId: string;
  fullName: string;
  emailHash: string;
  status: RegistrationStatus;
  createdAt: string;
}

export interface Checkin {
  id: string;
  eventId: string;
  clientCheckinId: string;
  ageGroup: AgeGroup;
  gender: Gender;
  checkedAt: string;
}

export type GoalMetric =
  | "youth_15_30_pct"
  | "women_pct"
  | "monthly_events"
  | "report_completion_pct";

export interface Goal {
  id: string;
  metric: GoalMetric;
  label: string;
  targetValue: number;
  period: string;
  updatedAt: string;
}

export type NotificationSeverity = "critical" | "warning" | "info";

export type NotificationTargetRole = "admin" | "direction" | "member";

export interface NotificationItem {
  id: string;
  userId: string | null;
  targetRole: NotificationTargetRole;
  type: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  entity: string;
  entityId: string | null;
  actionLabel: string | null;
  actionType: string | null;
  dueAt: string | null;
  readAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export type MediaStatus = "pending" | "approved" | "rejected";

export interface MediaItem {
  id: string;
  eventId: string;
  url: string;
  caption: string;
  consentConfirmed: boolean;
  status: MediaStatus;
  createdAt: string;
}

export type ProposalType = "profile_update" | "new_event" | "photo_upload";

export type ProposalStatus = "pending" | "approved" | "rejected";

export interface CommunityProposal {
  id: string;
  communityId: string;
  submittedByEmail: string;
  proposalType: ProposalType;
  payload: Record<string, unknown>;
  status: ProposalStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface TickerMessage {
  id: string;
  text: string;
  href: string;
}

export interface PortalSettings {
  id: number;
  timezone: string;
  conventionAlertDays: number[];
  tickerMessages: TickerMessage[];
  brandName: string;
  updatedAt: string;
}

export type AIAction = "ask" | "capture" | "impact_summary" | "convention_extract";

export type AIFeedback = "helpful" | "inaccurate" | null;

export interface GroundedSource {
  id: string;
  entity: "community" | "event" | "report" | "convention";
  title: string;
  href: string;
  dateLabel?: string;
}

export interface AIClaim {
  statement: string;
  sourceIds: string[];
}

export interface ComparisonChartSeries {
  label: string;
  value2025: number;
  value2026: number;
}

export interface AIAnswerResponse {
  answer: string;
  grounded: boolean;
  suggestedCreateHref?: string;
  claims: AIClaim[];
  sources: GroundedSource[];
  reliability: {
    sourceCount: number;
    freshnessLabel: string;
    provider: "groq" | "claude" | "fallback";
  };
  comparisonChart?: {
    title: string;
    series: ComparisonChartSeries[];
  };
  logId: string;
}

export interface AICaptureDraft {
  summary: string;
  highlights: string[];
  difficulties: string[];
  recommendations: string[];
  lessonsLearned: string;
  nextActions: string[];
  detectedMetrics: DetectedMetrics;
  confidenceNote: string;
}

export interface AILog {
  id: string;
  userId: string | null;
  role: UserRole;
  action: AIAction;
  question: string | null;
  answerJson: Record<string, unknown>;
  sources: GroundedSource[];
  model: string;
  feedback: AIFeedback;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entity: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type SyncEntity = "community" | "event" | "report" | "convention";

export type SyncDirection = "push" | "pull";

export type SyncLogStatus = "queued" | "success" | "error" | "conflict";

export interface SyncLog {
  id: string;
  entity: SyncEntity;
  entityId: string;
  direction: SyncDirection;
  idempotencyKey: string;
  status: SyncLogStatus;
  errorMessage: string | null;
  conflictPayload: Record<string, unknown> | null;
  createdAt: string;
}

export interface KpiGlobal {
  activeCommunities: number;
  completedEvents: number;
  upcomingEvents: number;
  totalParticipants: number;
  youth1530Pct: number;
  womenPct: number;
}

export interface KpiMonthlyPoint {
  monthDate: string;
  year: number;
  month: number;
  locationName: string;
  eventsCount: number;
  participantsCount: number;
  youthCount: number;
  womenCount: number;
}

export interface DemographicCell {
  ageGroup: AgeGroup;
  gender: Gender;
  rawCount: number;
  isSuppressed: boolean;
  safeCount: number | null;
}

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ApiErrorPayload {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

export type ForgetAlertType =
  | "missing_report"
  | "missing_attendance"
  | "convention_expiring"
  | "convention_expired"
  | "convention_missing_pdf"
  | "community_missing_contact"
  | "community_inactive"
  | "notion_sync_error"
  | "past_event_planned";

export interface ForgetAlertItem {
  id: string;
  type: ForgetAlertType;
  severity: NotificationSeverity;
  title: string;
  subtitle: string;
  entity: SyncEntity | "notification";
  entityId: string;
  actionLabel: string;
  actionHref: string;
  dueAt?: string | null;
}

export interface ImpactHighlight {
  eventId: string;
  title: string;
  communityName: string;
  date: string;
  actualParticipants: number;
  summary?: string;
}

export interface ImpactSummaryData {
  kpi: KpiGlobal;
  monthly: KpiMonthlyPoint[];
  goals: Goal[];
  demographics: DemographicCell[];
  highlights: ImpactHighlight[];
  sparkline12m: number[];
}

export interface CommunityPassport {
  community: Community;
  events: EventItem[];
  reports: EventReport[];
  conventions: Convention[];
  media: MediaItem[];
  timeline: Array<{
    id: string;
    date: string;
    kind: "first_contact" | "event" | "report" | "convention" | "inactivity_gap";
    title: string;
    detail: string;
    href?: string;
  }>;
}
