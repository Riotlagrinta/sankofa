import { beforeEach, describe, expect, it } from "vitest";
import { createDemoActorForRole } from "@/lib/auth/session";
import { getLocalRepository } from "@/lib/db/local-repository";
import { SEED_IDS } from "@/lib/db/seed-data";
import {
  getNotionDashboardState,
  runIncrementalNotionSync,
} from "@/lib/notion/sync-service";

describe("Synchronisation Notion idempotente & Résolution de conflits", () => {
  const repo = getLocalRepository();
  const admin = createDemoActorForRole("admin");

  beforeEach(async () => {
    delete process.env.NOTION_TOKEN;
    await repo.resetDemo(admin);
  });

  it("exécute runIncrementalNotionSync deux fois de suite sans créer aucun doublon (skippedIdempotent)", async () => {
    // 1re exécution sur l'événement pending SEED_IDS.events.ev08
    const first = await runIncrementalNotionSync(admin, repo, {
      eventId: SEED_IDS.events.ev08,
      direction: "push",
    });

    expect(first.pushed).toBe(1);
    expect(first.skippedIdempotent).toBe(0);
    expect(first.errors).toBe(0);

    const logsAfterFirst = await repo.listSyncLogs(admin);

    // 2e exécution identique : doit être ignorée par clé d'idempotence SHA-256
    const second = await runIncrementalNotionSync(admin, repo, {
      eventId: SEED_IDS.events.ev08,
      direction: "push",
    });

    expect(second.pushed).toBe(0);
    expect(second.skippedIdempotent).toBe(1);
    expect(second.logs).toHaveLength(0);

    const logsAfterSecond = await repo.listSyncLogs(admin);
    expect(logsAfterSecond).toHaveLength(logsAfterFirst.length);
  });

  it("résout proprement un conflit Notion via resolveSyncConflict", async () => {
    const beforeState = await getNotionDashboardState(admin, repo);
    const ev06Conflict = beforeState.conflicts.find(
      (c) => c.eventId === SEED_IDS.events.ev06,
    );
    expect(ev06Conflict).toBeDefined();

    const resolved = await repo.resolveSyncConflict(
      admin,
      SEED_IDS.events.ev06,
      "keep_notion",
    );

    expect(resolved.event.syncStatus).toBe("synced");
    expect(resolved.event.title).toBe("Pitch Night Startup Lomé — Édition Campus");
    expect(resolved.event.actualParticipants).toBe(56);
    expect(resolved.syncLog.status).toBe("success");

    const afterState = await getNotionDashboardState(admin, repo);
    expect(
      afterState.conflicts.some((c) => c.eventId === SEED_IDS.events.ev06),
    ).toBe(false);
    expect(afterState.conflictCount).toBe(0);
  });
});
