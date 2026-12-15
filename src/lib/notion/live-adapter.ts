import { Client } from "@notionhq/client";
import type { SyncEntity } from "@/types/domain";
import type { NotionSyncAdapter } from "./adapter";
import type {
  NotionDatabaseKey,
  NotionMirrorPage,
  NotionMirrorSnapshot,
  NotionPullRecord,
  NotionPushPayload,
  NotionPushResult,
  NotionSyncSnapshotInput,
} from "./types";

interface LiveNotionConfig {
  token: string;
  databases: Record<NotionDatabaseKey, string>;
}

const ENTITY_TO_DB: Record<SyncEntity, NotionDatabaseKey> = {
  community: "communities",
  event: "events",
  report: "reports",
  convention: "conventions",
};

const NOTION_UUID_RE =
  /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

function isValidNotionPageId(value: string | null | undefined): value is string {
  return Boolean(value && NOTION_UUID_RE.test(value.trim()));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class LiveNotionAdapter implements NotionSyncAdapter {
  public readonly mode = "live" as const;
  private readonly client: Client;
  private readonly databases: Record<NotionDatabaseKey, string>;
  private queue: Promise<unknown> = Promise.resolve();
  private lastCallMs = 0;

  constructor(config: LiveNotionConfig) {
    this.client = new Client({ auth: config.token });
    this.databases = config.databases;
  }

  /**
   * File séquentielle bridée à ~3 req/s (350 ms entre appels) + retry exponentiel sur 429/5xx.
   */
  private enqueueRateLimited<T>(task: () => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const waitMs = Math.max(0, 350 - (Date.now() - this.lastCallMs));
      if (waitMs > 0) await sleep(waitMs);

      let attempt = 0;
      const maxAttempts = 3;
      while (true) {
        this.lastCallMs = Date.now();
        try {
          return await task();
        } catch (err) {
          attempt += 1;
          const status =
            typeof err === "object" && err !== null && "status" in err
              ? Number((err as { status?: unknown }).status)
              : 0;
          const retryable = status === 429 || status === 502 || status === 503;
          if (!retryable || attempt >= maxAttempts) {
            throw err;
          }
          await sleep(400 * Math.pow(2, attempt));
        }
      }
    };

    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  public async pushRecord(
    payload: NotionPushPayload,
    existingIdempotencyKeys: ReadonlySet<string>,
  ): Promise<NotionPushResult> {
    const validNotionPageId = isValidNotionPageId(payload.notionPageId)
      ? payload.notionPageId
      : null;

    // Idempotence : si ce payload exact a déjà été poussé avec succès, aucun doublon créé
    if (validNotionPageId && existingIdempotencyKeys.has(payload.idempotencyKey)) {
      return {
        status: "synced",
        notionPageId: validNotionPageId,
        notionLastEditedAt: payload.localUpdatedAt,
      };
    }

    const dbKey = ENTITY_TO_DB[payload.entity];
    const databaseId = this.databases[dbKey];

    try {
      if (validNotionPageId) {
        const existingPage = await this.enqueueRateLimited(() =>
          this.client.pages.retrieve({ page_id: validNotionPageId }),
        );

        const notionLastEdited =
          "last_edited_time" in existingPage ? existingPage.last_edited_time : "";

        // Détection de conflit : la page Notion a été modifiée plus récemment que la fiche locale
        if (
          notionLastEdited &&
          Date.parse(notionLastEdited) > Date.parse(payload.localUpdatedAt) + 5_000
        ) {
          return {
            status: "conflict",
            notionPageId: validNotionPageId,
            notionLastEditedAt: notionLastEdited,
            conflictPayload: {
              portal: {
                title: payload.title,
                updatedAt: payload.localUpdatedAt,
                ...payload.properties,
              },
              notion: {
                title: payload.title,
                lastEditedTime: notionLastEdited,
              },
            },
          };
        }

        const updated = await this.enqueueRateLimited(() =>
          this.client.pages.update({
            page_id: validNotionPageId,
            properties: {
              Name: {
                title: [{ text: { content: payload.title.slice(0, 200) } }],
              },
            },
          }),
        );

        return {
          status: "synced",
          notionPageId: updated.id,
          notionLastEditedAt:
            "last_edited_time" in updated ? updated.last_edited_time : new Date().toISOString(),
        };
      }

      const created = await this.enqueueRateLimited(() =>
        this.client.pages.create({
          parent: { database_id: databaseId },
          properties: {
            Name: {
              title: [{ text: { content: payload.title.slice(0, 200) } }],
            },
          },
        }),
      );

      return {
        status: "synced",
        notionPageId: created.id,
        notionLastEditedAt:
          "last_edited_time" in created ? created.last_edited_time : new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: "error",
        notionPageId: payload.notionPageId ?? "",
        notionLastEditedAt: new Date().toISOString(),
        errorMessage: error instanceof Error ? error.message : "Erreur API Notion.",
      };
    }
  }

  public async pullChanges(sinceIso?: string): Promise<NotionPullRecord[]> {
    const results: NotionPullRecord[] = [];
    const entries: Array<[NotionDatabaseKey, SyncEntity]> = [
      ["communities", "community"],
      ["events", "event"],
      ["reports", "report"],
      ["conventions", "convention"],
    ];

    for (const [dbKey, entity] of entries) {
      const databaseId = this.databases[dbKey];
      try {
        const dbMeta = await this.enqueueRateLimited(() =>
          this.client.databases.retrieve({ database_id: databaseId }),
        );
        const dataSourceId =
          "data_sources" in dbMeta && Array.isArray(dbMeta.data_sources)
            ? dbMeta.data_sources[0]?.id
            : undefined;
        if (!dataSourceId) continue;

        const queried = await this.enqueueRateLimited(() =>
          this.client.dataSources.query({
            data_source_id: dataSourceId,
            page_size: 25,
          }),
        );

        for (const row of queried.results) {
          if (!("last_edited_time" in row)) continue;
          if (sinceIso && Date.parse(row.last_edited_time) <= Date.parse(sinceIso)) {
            continue;
          }
          results.push({
            entity,
            notionPageId: row.id,
            title: row.id,
            lastEditedAt: row.last_edited_time,
            properties: {},
          });
        }
      } catch {
        // Poursuit les autres bases si une base échoue temporairement
      }
    }

    return results;
  }

  public async getMirrorSnapshot(
    input: NotionSyncSnapshotInput,
  ): Promise<NotionMirrorSnapshot> {
    const mapPage = (
      entity: SyncEntity,
      entityId: string,
      title: string,
      lastEditedAt: string,
      notionPageId: string | null,
      properties: Record<string, unknown>,
    ): NotionMirrorPage => ({
      pageId: notionPageId ?? `pending-${entity}-${entityId.slice(0, 8)}`,
      entity,
      entityId,
      title,
      lastEditedAt,
      properties,
    });

    return {
      lastSyncedAt: new Date().toISOString(),
      databases: {
        communities: input.communities.map((c) =>
          mapPage("community", c.id, c.name, c.updatedAt, c.notionPageId, {
            status: c.status,
            healthScore: c.healthScore,
          }),
        ),
        events: input.events.map((e) =>
          mapPage("event", e.id, e.title, e.updatedAt, e.notionPageId, {
            status: e.status,
            syncStatus: e.syncStatus,
          }),
        ),
        reports: input.reports.map((r) =>
          mapPage("report", r.id, `CR ${r.eventId.slice(0, 6)}`, r.updatedAt, r.notionPageId, {
            status: r.status,
          }),
        ),
        conventions: input.conventions.map((conv) =>
          mapPage("convention", conv.id, conv.title, conv.updatedAt, conv.notionPageId, {
            computedStatus: conv.computedStatus,
          }),
        ),
      },
    };
  }
}
