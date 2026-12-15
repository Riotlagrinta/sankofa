import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postDemoReset } from "@/app/api/demo/reset/route";
import { POST as postDemoSimulate } from "@/app/api/demo/simulate-event/route";
import { POST as postCheckin } from "@/app/api/events/[id]/checkin/route";
import { GET as getImpactExport } from "@/app/api/impact/export/route";
import { createDemoActorForRole } from "@/lib/auth/session";
import { getLocalRepository } from "@/lib/db/local-repository";
import { SEED_IDS } from "@/lib/db/seed-data";
import type { EventItem, NotificationItem } from "@/types/domain";

describe("Démo Jury (simulate-event / reset) & Check-in batch idempotent", () => {
  const repo = getLocalRepository();
  const admin = createDemoActorForRole("admin");
  const originalDemoMode = process.env.DEMO_MODE;

  beforeEach(async () => {
    process.env.DEMO_MODE = "enabled";
    await repo.resetDemo(admin);
  });

  afterEach(() => {
    if (originalDemoMode === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = originalDemoMode;
  });

  it("simule un événement démo avec alerte associée puis restaure un état identique via reset", async () => {
    const initialEvents = await repo.listEvents(admin, { status: "all" });
    const initialNotifs = await repo.listNotifications(admin);

    const simRes = await postDemoSimulate(
      new Request("http://localhost:3000/api/demo/simulate-event", {
        method: "POST",
      }),
    );
    expect(simRes.status).toBe(201);
    const simPayload = (await simRes.json()) as {
      event: EventItem;
      notification: NotificationItem;
    };
    expect(simPayload.event.title).toContain("Démo live");
    expect(simPayload.notification.type).toBe("missing_report");

    const afterSimEvents = await repo.listEvents(admin, { status: "all" });
    const afterSimNotifs = await repo.listNotifications(admin);
    expect(afterSimEvents).toHaveLength(initialEvents.length + 1);
    expect(afterSimNotifs).toHaveLength(initialNotifs.length + 1);

    const resetRes1 = await postDemoReset(
      new Request("http://localhost:3000/api/demo/reset", { method: "POST" }),
    );
    expect(resetRes1.status).toBe(200);

    const eventsAfterReset1 = await repo.listEvents(admin, { status: "all" });
    expect(eventsAfterReset1.map((e) => e.id)).toEqual(initialEvents.map((e) => e.id));

    // Deuxième cycle simulate -> reset : résultat structurellement identique
    await postDemoSimulate(
      new Request("http://localhost:3000/api/demo/simulate-event", { method: "POST" }),
    );
    const resetRes2 = await postDemoReset(
      new Request("http://localhost:3000/api/demo/reset", { method: "POST" }),
    );
    expect(resetRes2.status).toBe(200);

    const eventsAfterReset2 = await repo.listEvents(admin, { status: "all" });
    expect(eventsAfterReset2.map((e) => e.id)).toEqual(eventsAfterReset1.map((e) => e.id));
    expect(eventsAfterReset2).toHaveLength(initialEvents.length);
  });

  it("gère le batch POST /api/events/[id]/checkin de manière strictement idempotente", async () => {
    const duplicateId = "checkin-batch-uuid-0001";
    const batchReq = new Request(
      `http://localhost:3000/api/events/${SEED_IDS.events.ev09}/checkin`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              clientCheckinId: duplicateId,
              ageGroup: "15_24",
              gender: "female",
            },
            {
              clientCheckinId: duplicateId,
              ageGroup: "15_24",
              gender: "female",
            },
          ],
        }),
      },
    );

    const res1 = await postCheckin(batchReq, {
      params: Promise.resolve({ id: SEED_IDS.events.ev09 }),
    });
    expect(res1.status).toBe(201);
    const body1 = (await res1.json()) as {
      insertedCount: number;
      duplicateCount: number;
      totalCheckins: number;
    };
    expect(body1.insertedCount).toBe(1);
    expect(body1.duplicateCount).toBe(1);
    expect(body1.totalCheckins).toBe(1);

    // Rejeu complet de la même requête : 0 insertion, 2 doublons ignorés
    const replayReq = new Request(
      `http://localhost:3000/api/events/${SEED_IDS.events.ev09}/checkin`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              clientCheckinId: duplicateId,
              ageGroup: "15_24",
              gender: "female",
            },
            {
              clientCheckinId: duplicateId,
              ageGroup: "15_24",
              gender: "female",
            },
          ],
        }),
      },
    );
    const res2 = await postCheckin(replayReq, {
      params: Promise.resolve({ id: SEED_IDS.events.ev09 }),
    });
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as {
      insertedCount: number;
      duplicateCount: number;
      totalCheckins: number;
    };
    expect(body2.insertedCount).toBe(0);
    expect(body2.duplicateCount).toBe(2);
    expect(body2.totalCheckins).toBe(1);
  });

  it("refuse le check-in public sur un événement non public et valide l'export CSV", async () => {
    const privateEv = await repo.createEvent(admin, {
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [],
      title: "Atelier interne réservé",
      description: "Réservé équipe",
      eventFormat: "atelier",
      eventDate: "2026-08-15T10:00:00.000Z",
      endDate: "2026-08-15T12:00:00.000Z",
      locationName: "Salle interne",
      neighborhood: "Centre-ville (IFT)",
      isPublic: false,
      status: "planned",
      checkinOpen: true,
      expectedParticipants: 10,
      forceRoomConflict: true,
    });

    const publicCheckinAttempt = await postCheckin(
      new Request(`http://localhost:3000/api/events/${privateEv.id}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientCheckinId: "public-probe-0001",
          ageGroup: "15_24",
          gender: "male",
        }),
      }),
      { params: Promise.resolve({ id: privateEv.id }) },
    );
    expect(publicCheckinAttempt.status).toBe(404);

    const badYearRes = await getImpactExport(
      new Request("http://localhost:3000/api/impact/export?format=csv&year=invalid"),
    );
    expect(badYearRes.status).toBe(422);

    const csvRes = await getImpactExport(
      new Request("http://localhost:3000/api/impact/export?format=csv"),
    );
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain("MASQUE (<5)");
  });
});
