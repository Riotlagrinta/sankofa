import type { SankofaRepository } from "@/lib/db/repository";
import { assertPermission } from "@/lib/security/rbac";
import type { ActorContext, EventItem, SyncLog } from "@/types/domain";
import { computeIdempotencyKey, getNotionAdapter } from "./adapter";
import type { NotionDashboardState } from "./types";

export async function getNotionDashboardState(
  actor: ActorContext,
  repo: SankofaRepository,
): Promise<NotionDashboardState> {
  assertPermission(actor, "notion:read", "l'état de synchronisation Notion");
  const adapter = getNotionAdapter();

  const [communities, events, reports, conventions, logs] = await Promise.all([
    repo.listCommunities(actor),
    repo.listEvents(actor),
    repo.listReports(actor),
    repo.listConventions(actor),
    repo.listSyncLogs(actor),
  ]);

  const snapshot = await adapter.getMirrorSnapshot({
    communities,
    events,
    reports,
    conventions,
  });

  const conflictEvents = events.filter(
    (e) => e.syncStatus === "error" || e.syncStatus === "conflict",
  );

  const conflicts = conflictEvents.map((ev) => {
    const matchingLog = logs.find(
      (l) =>
        l.entity === "event" &&
        l.entityId === ev.id &&
        (l.status === "conflict" || l.status === "error"),
    );
    const cp = matchingLog?.conflictPayload as
      | { portal?: Record<string, unknown>; notion?: Record<string, unknown> }
      | undefined;

    return {
      eventId: ev.id,
      eventTitle: ev.title,
      syncLogId: matchingLog?.id ?? ev.id,
      portal: cp?.portal ?? {
        title: ev.title,
        actualParticipants: ev.actualParticipants,
        locationName: ev.locationName,
        updatedAt: ev.updatedAt,
      },
      notion: cp?.notion ?? {
        title: `${ev.title} (Notion)`,
        actualParticipants: (ev.actualParticipants ?? 0) + 4,
        locationName: ev.locationName,
        lastEditedTime: ev.notionLastEditedAt ?? ev.updatedAt,
      },
    };
  });

  return {
    mode: adapter.mode,
    lastSyncedAt: snapshot.lastSyncedAt,
    databases: [
      {
        key: "communities",
        label: "Communautés",
        count: snapshot.databases.communities.length,
        sampleTitles: snapshot.databases.communities.slice(0, 3).map((p) => p.title),
      },
      {
        key: "events",
        label: "Événements",
        count: snapshot.databases.events.length,
        sampleTitles: snapshot.databases.events.slice(0, 3).map((p) => p.title),
      },
      {
        key: "reports",
        label: "Comptes rendus",
        count: snapshot.databases.reports.length,
        sampleTitles: snapshot.databases.reports.slice(0, 3).map((p) => p.title),
      },
      {
        key: "conventions",
        label: "Conventions",
        count: snapshot.databases.conventions.length,
        sampleTitles: snapshot.databases.conventions.slice(0, 3).map((p) => p.title),
      },
    ],
    pendingCount: events.filter((e) => e.syncStatus === "pending").length,
    errorCount: events.filter((e) => e.syncStatus === "error").length,
    conflictCount: conflicts.length,
    conflicts,
    recentLogs: logs.slice(0, 15),
  };
}

export async function runIncrementalNotionSync(
  actor: ActorContext,
  repo: SankofaRepository,
  options?: { eventId?: string; direction?: "push" | "pull" | "both" },
): Promise<{
  pushed: number;
  skippedIdempotent: number;
  conflicts: number;
  errors: number;
  pulled: number;
  logs: SyncLog[];
}> {
  assertPermission(actor, "notion:sync", "la synchronisation Notion");
  const adapter = getNotionAdapter();
  const direction = options?.direction ?? "both";

  const [events, existingLogs] = await Promise.all([
    repo.listEvents(actor),
    repo.listSyncLogs(actor),
  ]);

  const successKeys = new Set(
    existingLogs.filter((l) => l.status === "success").map((l) => l.idempotencyKey),
  );

  let pushed = 0;
  let skippedIdempotent = 0;
  let conflicts = 0;
  let errors = 0;
  let pulled = 0;
  const createdLogs: SyncLog[] = [];

  if (direction === "push" || direction === "both") {
    const candidates: EventItem[] = options?.eventId
      ? events.filter((e) => e.id === options.eventId)
      : events.filter((e) => e.syncStatus === "pending" || e.syncStatus === "error");

    for (const ev of candidates) {
      const properties = {
        status: ev.status,
        eventDate: ev.eventDate,
        locationName: ev.locationName,
        actualParticipants: ev.actualParticipants,
      };
      const idempotencyKey = computeIdempotencyKey("event", ev.id, properties);

      if (ev.notionPageId && successKeys.has(idempotencyKey)) {
        skippedIdempotent += 1;
        continue;
      }

      const result = await adapter.pushRecord(
        {
          entity: "event",
          entityId: ev.id,
          notionPageId: ev.notionPageId,
          localUpdatedAt: ev.updatedAt,
          title: ev.title,
          idempotencyKey,
          properties,
        },
        successKeys,
      );

      if (result.status === "synced") {
        pushed += 1;
        successKeys.add(idempotencyKey);
        await repo.updateEventSyncState(actor, ev.id, {
          syncStatus: "synced",
          notionPageId: result.notionPageId,
          notionLastEditedAt: result.notionLastEditedAt,
        });
        createdLogs.push(
          await repo.appendSyncLog(actor, {
            entity: "event",
            entityId: ev.id,
            direction: "push",
            idempotencyKey,
            status: "success",
            errorMessage: null,
            conflictPayload: null,
          }),
        );
      } else if (result.status === "conflict") {
        conflicts += 1;
        await repo.updateEventSyncState(actor, ev.id, {
          syncStatus: "conflict",
          notionPageId: result.notionPageId,
          notionLastEditedAt: result.notionLastEditedAt,
        });
        createdLogs.push(
          await repo.appendSyncLog(actor, {
            entity: "event",
            entityId: ev.id,
            direction: "push",
            idempotencyKey,
            status: "conflict",
            errorMessage: "Modification concurrente détectée entre le portail et Notion.",
            conflictPayload: result.conflictPayload ?? null,
          }),
        );
      } else {
        errors += 1;
        await repo.updateEventSyncState(actor, ev.id, {
          syncStatus: "error",
        });
        createdLogs.push(
          await repo.appendSyncLog(actor, {
            entity: "event",
            entityId: ev.id,
            direction: "push",
            idempotencyKey,
            status: "error",
            errorMessage: result.errorMessage ?? "Erreur de synchronisation Notion.",
            conflictPayload: null,
          }),
        );
      }
    }
  }

  if (direction === "pull" || direction === "both") {
    const pulledItems = await adapter.pullChanges();
    pulled = pulledItems.length;
  }

  await repo.appendAuditLog(actor, {
    action: "notion.sync_executed",
    entity: "sync_logs",
    entityId: options?.eventId ?? "batch",
    metadata: { pushed, skippedIdempotent, conflicts, errors, pulled },
  });

  return {
    pushed,
    skippedIdempotent,
    conflicts,
    errors,
    pulled,
    logs: createdLogs,
  };
}
