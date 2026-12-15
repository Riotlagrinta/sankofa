import { describe, expect, it } from "vitest";
import {
  computeCommunityHealthScore,
  getHealthStatusColor,
} from "@/lib/health-score";
import type { EventItem, EventReport } from "@/types/domain";

function makeCompletedEvent(overrides: Partial<EventItem> = {}): EventItem {
  const iso = overrides.eventDate ?? "2026-06-10T10:00:00.000Z";
  return {
    id: overrides.id ?? "ev-1",
    slug: "ev-1",
    communityId: "com-1",
    coOrganizerIds: [],
    title: "Atelier test",
    description: "",
    eventFormat: "atelier",
    eventDate: iso,
    endDate: iso,
    locationName: "Médiathèque de l'IFT",
    neighborhood: "Centre-ville (IFT)",
    capacity: 60,
    isPublic: true,
    status: "completed",
    recurrenceRule: null,
    qrToken: "qr-1",
    checkinOpen: false,
    coverImage: null,
    registrationUrl: null,
    onlineUrl: null,
    expectedParticipants: 40,
    actualParticipants: 45,
    youth1530Count: 30,
    womenCount: 20,
    notionPageId: null,
    notionLastEditedAt: null,
    syncStatus: "synced",
    createdAt: iso,
    updatedAt: iso,
    ...overrides,
  };
}

function makeReport(eventId: string, status: EventReport["status"] = "public"): EventReport {
  return {
    id: `rep-${eventId}`,
    eventId,
    version: 1,
    status,
    summary: "Compte rendu complet et validé.",
    highlights: ["Temps fort"],
    difficulties: [],
    recommendations: [],
    lessonsLearned: "Bonne coordination",
    nextActions: [],
    detectedMetrics: {},
    sourceType: "manual",
    aiGenerated: false,
    aiModel: null,
    validatedBy: "admin-1",
    validatedByName: "Admin IFT",
    validatedAt: "2026-06-11T10:00:00.000Z",
    notionPageId: null,
    createdAt: "2026-06-11T10:00:00.000Z",
    updatedAt: "2026-06-11T10:00:00.000Z",
  };
}

describe("computeCommunityHealthScore", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");

  it("respecte exactement les pondérations 40 / 25 / 15 / 10 / 10 jusqu'à un plafond de 100", () => {
    const events: EventItem[] = [
      makeCompletedEvent({ id: "ev-1", eventDate: "2026-06-10T10:00:00.000Z", actualParticipants: 60 }),
      makeCompletedEvent({ id: "ev-2", eventDate: "2026-04-10T10:00:00.000Z", actualParticipants: 50 }),
      makeCompletedEvent({ id: "ev-3", eventDate: "2026-02-10T10:00:00.000Z", actualParticipants: 55 }),
      makeCompletedEvent({ id: "ev-4", eventDate: "2025-11-10T10:00:00.000Z", actualParticipants: 50 }),
    ];
    const reports = events.map((ev) => makeReport(ev.id, "validated"));

    const result = computeCommunityHealthScore({
      communityName: "IA Lomé",
      memberCount: 100,
      events,
      reports,
      conventionStatus: "active",
      now,
    });

    expect(result.breakdown.recencyScore).toBe(40);
    expect(result.breakdown.frequencyScore).toBe(25);
    expect(result.breakdown.attendanceScore).toBe(15);
    expect(result.breakdown.reportScore).toBe(10);
    expect(result.breakdown.conventionScore).toBe(10);
    expect(result.score).toBe(100);
    expect(result.breakdown.total).toBe(100);
    expect(result.breakdown.statusColor).toBe("green");
    expect(result.breakdown.suggestedAction).toBeNull();
  });

  it("borne le score entre 0 et 100 même sans événement et suggère une relance si inactif", () => {
    const noActivity = computeCommunityHealthScore({
      communityName: "Nouvelle Communauté",
      memberCount: 0,
      events: [],
      reports: [],
      conventionStatus: "expired",
      now,
    });

    expect(noActivity.score).toBeGreaterThanOrEqual(0);
    expect(noActivity.score).toBeLessThanOrEqual(100);
    expect(noActivity.score).toBe(2);
    expect(noActivity.breakdown.statusColor).toBe("red");
    expect(noActivity.breakdown.suggestedAction).toContain("Relancer Nouvelle Communauté");

    const staleActivity = computeCommunityHealthScore({
      communityName: "Impact Jeunes",
      memberCount: 95,
      events: [
        makeCompletedEvent({
          id: "ev-old",
          eventDate: "2026-03-01T10:00:00.000Z", // > 100 jours avant le 15 juin 2026
          actualParticipants: 26,
        }),
      ],
      reports: [],
      conventionStatus: "expired",
      now,
    });

    expect(staleActivity.score).toBeLessThan(40);
    expect(staleActivity.breakdown.statusColor).toBe("red");
    expect(staleActivity.breakdown.suggestedAction).toContain("Relancer Impact Jeunes");
    expect(staleActivity.trend).toBe("down");
  });

  it("retourne les seuils de couleur vert (>= 70), orange (40..69) et rouge (< 40)", () => {
    expect(getHealthStatusColor(100)).toBe("green");
    expect(getHealthStatusColor(70)).toBe("green");
    expect(getHealthStatusColor(69)).toBe("orange");
    expect(getHealthStatusColor(40)).toBe("orange");
    expect(getHealthStatusColor(39)).toBe("red");
    expect(getHealthStatusColor(0)).toBe("red");
  });

  it("ignore les événements planifiés ou annulés et détecte les comptes rendus manquants", () => {
    const events: EventItem[] = [
      makeCompletedEvent({
        id: "ev-done",
        eventDate: "2026-06-05T10:00:00.000Z",
        actualParticipants: 20,
      }),
      makeCompletedEvent({
        id: "ev-planned",
        status: "planned",
        eventDate: "2026-06-20T10:00:00.000Z",
        actualParticipants: null,
      }),
    ];

    const result = computeCommunityHealthScore({
      communityName: "Open Source Togo",
      memberCount: 80,
      events,
      reports: [],
      conventionStatus: "none",
      now,
    });

    expect(result.breakdown.recencyScore).toBe(40);
    expect(result.breakdown.frequencyScore).toBe(10);
    expect(result.breakdown.reportScore).toBe(0);
    expect(result.breakdown.conventionScore).toBe(4);
    expect(result.score).toBeGreaterThanOrEqual(40);
    expect(result.score).toBeLessThan(70);
    expect(result.breakdown.statusColor).toBe("orange");
    expect(result.breakdown.suggestedAction).toContain("Compléter les comptes rendus");
  });
});
