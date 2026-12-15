import { createHash } from "node:crypto";
import { getEnv, getRuntimeCapabilities } from "@/lib/env";
import type { SyncEntity } from "@/types/domain";
import type {
  NotionMirrorSnapshot,
  NotionPullRecord,
  NotionPushPayload,
  NotionPushResult,
  NotionSyncSnapshotInput,
} from "./types";

export interface NotionSyncAdapter {
  readonly mode: "live" | "mirror";
  pushRecord(
    payload: NotionPushPayload,
    existingIdempotencyKeys: ReadonlySet<string>,
  ): Promise<NotionPushResult>;
  pullChanges(sinceIso?: string): Promise<NotionPullRecord[]>;
  getMirrorSnapshot(input: NotionSyncSnapshotInput): Promise<NotionMirrorSnapshot>;
}

export function computeIdempotencyKey(
  entity: SyncEntity,
  entityId: string,
  properties: Record<string, unknown>,
): string {
  const canonical = JSON.stringify(properties, Object.keys(properties).sort());
  return createHash("sha256")
    .update(`${entity}:${entityId}:${canonical}`)
    .digest("hex");
}

import { LiveNotionAdapter } from "./live-adapter";
import { MockNotionMirrorAdapter } from "./mock-adapter";

export function getNotionAdapter(): NotionSyncAdapter {
  const caps = getRuntimeCapabilities();
  const env = getEnv();

  if (
    caps.notionMode === "live" &&
    env.NOTION_TOKEN &&
    env.NOTION_COMMUNITIES_DB_ID &&
    env.NOTION_EVENTS_DB_ID &&
    env.NOTION_REPORTS_DB_ID &&
    env.NOTION_CONVENTIONS_DB_ID
  ) {
    return new LiveNotionAdapter({
      token: env.NOTION_TOKEN,
      databases: {
        communities: env.NOTION_COMMUNITIES_DB_ID,
        events: env.NOTION_EVENTS_DB_ID,
        reports: env.NOTION_REPORTS_DB_ID,
        conventions: env.NOTION_CONVENTIONS_DB_ID,
      },
    });
  }

  return new MockNotionMirrorAdapter();
}
