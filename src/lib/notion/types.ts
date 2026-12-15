import type {
  Community,
  Convention,
  EventItem,
  EventReport,
  SyncEntity,
  SyncLog,
} from "@/types/domain";

export type NotionDatabaseKey = "communities" | "events" | "reports" | "conventions";

export interface NotionMirrorPage {
  pageId: string;
  entity: SyncEntity;
  entityId: string;
  title: string;
  lastEditedAt: string;
  idempotencyKey?: string;
  properties: Record<string, unknown>;
}

export interface NotionMirrorSnapshot {
  lastSyncedAt: string;
  databases: Record<NotionDatabaseKey, NotionMirrorPage[]>;
}

export interface NotionPushPayload {
  entity: SyncEntity;
  entityId: string;
  notionPageId: string | null;
  localUpdatedAt: string;
  title: string;
  idempotencyKey: string;
  properties: Record<string, unknown>;
}

export interface NotionPushResult {
  status: "synced" | "conflict" | "error";
  notionPageId: string;
  notionLastEditedAt: string;
  conflictPayload?: {
    portal: Record<string, unknown>;
    notion: Record<string, unknown>;
  };
  errorMessage?: string;
}

export interface NotionPullRecord {
  entity: SyncEntity;
  notionPageId: string;
  title: string;
  lastEditedAt: string;
  properties: Record<string, unknown>;
}

export interface NotionSyncSnapshotInput {
  communities: Community[];
  events: EventItem[];
  reports: EventReport[];
  conventions: Convention[];
}

export interface NotionDashboardState {
  mode: "live" | "mirror";
  lastSyncedAt: string;
  databases: Array<{
    key: NotionDatabaseKey;
    label: string;
    count: number;
    sampleTitles: string[];
  }>;
  pendingCount: number;
  errorCount: number;
  conflictCount: number;
  conflicts: Array<{
    eventId: string;
    eventTitle: string;
    syncLogId: string;
    portal: Record<string, unknown>;
    notion: Record<string, unknown>;
  }>;
  recentLogs: SyncLog[];
}
