import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getLocalRepository } from "@/lib/db/local-repository";
import { getRuntimeCapabilities } from "@/lib/env";
import type { NotionSyncAdapter } from "./adapter";
import type {
  NotionMirrorPage,
  NotionMirrorSnapshot,
  NotionPullRecord,
  NotionPushPayload,
  NotionPushResult,
  NotionSyncSnapshotInput,
} from "./types";

const FALLBACK_MIRROR_PATH = path.join(os.tmpdir(), "sankofa-notion-mirror.json");

interface MirrorFilePayload {
  lastSyncedAt: string;
  pages: Record<
    string,
    {
      entity: string;
      title: string;
      lastEditedAt: string;
      payload: Record<string, unknown>;
    }
  >;
}

export class MockNotionMirrorAdapter implements NotionSyncAdapter {
  public readonly mode = "mirror" as const;

  private async readMirror(): Promise<MirrorFilePayload> {
    if (getRuntimeCapabilities().dbMode === "local") {
      const state = await getLocalRepository().getRawStateSnapshot();
      return state.notionMirror;
    }

    try {
      const raw = await readFile(FALLBACK_MIRROR_PATH, "utf8");
      return JSON.parse(raw) as MirrorFilePayload;
    } catch {
      return { lastSyncedAt: new Date().toISOString(), pages: {} };
    }
  }

  private async writeMirror(
    updater: (current: MirrorFilePayload) => MirrorFilePayload,
  ): Promise<MirrorFilePayload> {
    if (getRuntimeCapabilities().dbMode === "local") {
      return getLocalRepository().updateNotionMirrorState(updater);
    }

    const current = await this.readMirror();
    const next = updater(current);
    try {
      await mkdir(path.dirname(FALLBACK_MIRROR_PATH), { recursive: true });
      await writeFile(FALLBACK_MIRROR_PATH, JSON.stringify(next), "utf8");
    } catch {
      // Fallback mémoire silencieux si EROFS
    }
    return next;
  }

  public async pushRecord(
    payload: NotionPushPayload,
    existingIdempotencyKeys: ReadonlySet<string>,
  ): Promise<NotionPushResult> {
    const mirror = await this.readMirror();
    const pageId =
      payload.notionPageId ?? `mirror-${payload.entity}-${payload.entityId.slice(0, 8)}`;

    if (existingIdempotencyKeys.has(payload.idempotencyKey) && mirror.pages[pageId]) {
      return {
        status: "synced",
        notionPageId: pageId,
        notionLastEditedAt: mirror.pages[pageId]?.lastEditedAt ?? payload.localUpdatedAt,
      };
    }

    const existing = mirror.pages[pageId];
    if (
      existing &&
      Date.parse(existing.lastEditedAt) > Date.parse(payload.localUpdatedAt) + 5_000
    ) {
      return {
        status: "conflict",
        notionPageId: pageId,
        notionLastEditedAt: existing.lastEditedAt,
        conflictPayload: {
          portal: {
            title: payload.title,
            updatedAt: payload.localUpdatedAt,
            ...payload.properties,
          },
          notion: {
            title: existing.title,
            lastEditedTime: existing.lastEditedAt,
            ...existing.payload,
          },
        },
      };
    }

    const nowIso = new Date().toISOString();
    await this.writeMirror((curr) => ({
      lastSyncedAt: nowIso,
      pages: {
        ...curr.pages,
        [pageId]: {
          entity: payload.entity,
          title: payload.title,
          lastEditedAt: nowIso,
          payload: {
            ...payload.properties,
            idempotencyKey: payload.idempotencyKey,
          },
        },
      },
    }));

    return {
      status: "synced",
      notionPageId: pageId,
      notionLastEditedAt: nowIso,
    };
  }

  public async pullChanges(sinceIso?: string): Promise<NotionPullRecord[]> {
    const mirror = await this.readMirror();
    const out: NotionPullRecord[] = [];
    for (const [pageId, page] of Object.entries(mirror.pages)) {
      if (sinceIso && Date.parse(page.lastEditedAt) <= Date.parse(sinceIso)) {
        continue;
      }
      if (
        page.entity === "community" ||
        page.entity === "event" ||
        page.entity === "report" ||
        page.entity === "convention"
      ) {
        out.push({
          entity: page.entity,
          notionPageId: pageId,
          title: page.title,
          lastEditedAt: page.lastEditedAt,
          properties: page.payload,
        });
      }
    }
    return out;
  }

  public async getMirrorSnapshot(
    input: NotionSyncSnapshotInput,
  ): Promise<NotionMirrorSnapshot> {
    const mirror = await this.readMirror();
    const toPage = (
      entity: NotionMirrorPage["entity"],
      entityId: string,
      title: string,
      fallbackDate: string,
      notionPageId: string | null,
      properties: Record<string, unknown>,
    ): NotionMirrorPage => {
      const resolvedId =
        notionPageId ?? `mirror-${entity}-${entityId.slice(0, 8)}`;
      const mirrored = mirror.pages[resolvedId];
      return {
        pageId: resolvedId,
        entity,
        entityId,
        title: mirrored?.title ?? title,
        lastEditedAt: mirrored?.lastEditedAt ?? fallbackDate,
        properties: mirrored?.payload ?? properties,
      };
    };

    return {
      lastSyncedAt: mirror.lastSyncedAt,
      databases: {
        communities: input.communities.map((c) =>
          toPage("community", c.id, c.name, c.updatedAt, c.notionPageId, {
            slug: c.slug,
            status: c.status,
            healthScore: c.healthScore,
          }),
        ),
        events: input.events.map((e) =>
          toPage("event", e.id, e.title, e.updatedAt, e.notionPageId, {
            status: e.status,
            syncStatus: e.syncStatus,
          }),
        ),
        reports: input.reports.map((r) =>
          toPage("report", r.id, `CR ${r.eventId.slice(0, 6)}`, r.updatedAt, r.notionPageId, {
            status: r.status,
          }),
        ),
        conventions: input.conventions.map((conv) =>
          toPage("convention", conv.id, conv.title, conv.updatedAt, conv.notionPageId, {
            computedStatus: conv.computedStatus,
            expiresAt: conv.expiresAt,
          }),
        ),
      },
    };
  }
}
