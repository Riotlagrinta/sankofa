import { describe, expect, it } from "vitest";
import { createDemoActorForRole } from "@/lib/auth/session";
import { getLocalRepository } from "@/lib/db/local-repository";
import { buildCalendarFeedIcs, buildEventIcs } from "@/lib/services/ics-generator";
import type { EventItem } from "@/types/domain";

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: overrides.id ?? "ev-ics-1",
    slug: overrides.slug ?? "atelier-ia-lome",
    communityId: overrides.communityId ?? "com-ia",
    coOrganizerIds: [],
    title: overrides.title ?? "Atelier IA, Data; Sécurité \\ Web",
    description:
      overrides.description ?? "Première ligne\nDeuxième ligne avec virgule, point-virgule; et backslash \\.",
    eventFormat: "atelier",
    eventDate: overrides.eventDate ?? "2026-07-10T09:00:00.000Z",
    endDate: overrides.endDate ?? "2026-07-10T12:00:00.000Z",
    locationName: overrides.locationName ?? "Médiathèque de l'IFT, Hall A; Salle 2",
    neighborhood: "Centre-ville (IFT)",
    capacity: 50,
    isPublic: overrides.isPublic ?? true,
    status: overrides.status ?? "planned",
    recurrenceRule: null,
    qrToken: "qr-ics-1",
    checkinOpen: false,
    coverImage: null,
    registrationUrl: null,
    onlineUrl: null,
    expectedParticipants: 40,
    actualParticipants: null,
    youth1530Count: null,
    womenCount: null,
    notionPageId: null,
    notionLastEditedAt: null,
    syncStatus: "synced",
    createdAt: "2026-07-01T08:00:00.000Z",
    updatedAt: "2026-07-01T08:00:00.000Z",
    ...overrides,
  };
}

describe("Générateur iCalendar RFC 5545 (Africa/Lome)", () => {
  it("produit un VCALENDAR conforme RFC 5545 avec TZID=Africa/Lome et échappement", () => {
    const ev = makeEvent();
    const ics = buildEventIcs(ev, "IA Lomé");

    // Fins de ligne CRLF RFC 5545
    expect(ics.endsWith("\r\n")).toBe(true);
    const lines = ics.split("\r\n").filter(Boolean);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(75);
    }

    // Dépliage des lignes RFC 5545 pour vérifier le contenu logique
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("BEGIN:VCALENDAR");
    expect(unfolded).toContain("VERSION:2.0");
    expect(unfolded).toContain("BEGIN:VTIMEZONE");
    expect(unfolded).toContain("TZID:Africa/Lome");
    expect(unfolded).toContain("DTSTART;TZID=Africa/Lome:20260710T090000");
    expect(unfolded).toContain("DTEND;TZID=Africa/Lome:20260710T120000");
    expect(unfolded).toContain("SUMMARY:Atelier IA\\, Data\\; Sécurité \\\\ Web — IA Lomé");
    expect(unfolded).toContain("DESCRIPTION:Première ligne\\nDeuxième ligne avec virgule\\, point-virgule\\; et backslash \\\\.");
    expect(unfolded).toContain("END:VEVENT");
    expect(unfolded).toContain("END:VCALENDAR");
  });

  it("exclut les événements privés ou annulés et permet le filtrage par domaine", async () => {
    const repo = getLocalRepository();
    const publicActor = createDemoActorForRole("public");
    await repo.resetDemo(createDemoActorForRole("admin"));

    const [iaEvents, communities] = await Promise.all([
      repo.listEvents(publicActor, { domain: "ia" }),
      repo.listCommunities(publicActor),
    ]);

    const iaCommunityIds = new Set(communities.filter((c) => c.domain === "ia").map((c) => c.id));
    expect(iaEvents.length).toBeGreaterThan(0);
    expect(iaEvents.every((e) => iaCommunityIds.has(e.communityId))).toBe(true);

    const syntheticEvents: EventItem[] = [
      ...iaEvents,
      makeEvent({ id: "ev-cancelled", title: "Annulé", status: "cancelled", isPublic: true }),
      makeEvent({ id: "ev-private", title: "Réunion interne privée", status: "planned", isPublic: false }),
    ];

    const namesMap = new Map(communities.map((c) => [c.id, c.name]));
    const feed = buildCalendarFeedIcs(syntheticEvents, namesMap, "Agenda IA Lomé");

    expect(feed).toContain("Agenda IA Lomé");
    expect(feed).not.toContain("ev-cancelled@sankofa.ift-lome.tg");
    expect(feed).not.toContain("ev-private@sankofa.ift-lome.tg");
    expect(feed).toContain(`${iaEvents[0]!.id}@sankofa.ift-lome.tg`);
  });
});
