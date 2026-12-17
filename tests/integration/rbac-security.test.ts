import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAuditLogs } from "@/app/api/admin/audit-logs/route";
import { POST as postAiAsk } from "@/app/api/ai/ask/route";
import { POST as postAuthDemo } from "@/app/api/auth/demo/route";
import { GET as getCommunities } from "@/app/api/communities/route";
import { GET as getConventions, POST as postConventions } from "@/app/api/conventions/route";
import { GET as getConventionSignedUrl } from "@/app/api/conventions/[id]/signed-url/route";
import { GET as getWeeklyBriefing } from "@/app/api/cron/weekly-briefing/route";
import { POST as postDemoReset } from "@/app/api/demo/reset/route";
import { POST as postDemoSimulate } from "@/app/api/demo/simulate-event/route";
import { GET as getEventCheckins } from "@/app/api/events/[id]/checkin/route";
import { POST as postEventRegister } from "@/app/api/events/[id]/register/route";
import {
  createDemoActorForRole,
  DEMO_COOKIE_NAME,
  getActorContext,
  signSessionCookie,
} from "@/lib/auth/session";
import { getLocalRepository } from "@/lib/db/local-repository";
import { SEED_IDS } from "@/lib/db/seed-data";
import { getDemoAuthSecret } from "@/lib/env";
import type { AIAnswerResponse, Community, UserRole } from "@/types/domain";

function buildRequestWithRole(
  url: string,
  role: UserRole,
  init: RequestInit = {},
): Request {
  const headers = new Headers(init.headers);
  if (role !== "public") {
    const token = signSessionCookie(createDemoActorForRole(role));
    headers.set("cookie", `${DEMO_COOKIE_NAME}=${encodeURIComponent(token)}`);
  }
  return new Request(url, { ...init, headers });
}

describe("Sécurité RBAC & Isolation des données sensibles (Route Handlers réels)", () => {
  const originalDemoMode = process.env.DEMO_MODE;
  const originalDemoSecret = process.env.DEMO_AUTH_SECRET;
  const originalCronSecret = process.env.CRON_SECRET;
  const originalAiProvider = process.env.AI_PROVIDER;

  beforeEach(async () => {
    process.env.DEMO_MODE = "enabled";
    process.env.AI_PROVIDER = "fallback";
    delete process.env.GROQ_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const repo = getLocalRepository();
    await repo.resetDemo(createDemoActorForRole("admin"));
  });

  afterEach(() => {
    if (originalDemoMode === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = originalDemoMode;

    if (originalDemoSecret === undefined) delete process.env.DEMO_AUTH_SECRET;
    else process.env.DEMO_AUTH_SECRET = originalDemoSecret;

    if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCronSecret;

    if (originalAiProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = originalAiProvider;
  });

  it("refuse 403 strict à public et member sur conventions, signed-url, audit-logs et check-ins bruts", async () => {
    for (const role of ["public", "member"] as const) {
      const convGetRes = await getConventions(
        buildRequestWithRole("http://localhost:3000/api/conventions", role),
      );
      expect(convGetRes.status).toBe(403);

      const convPostRes = await postConventions(
        buildRequestWithRole("http://localhost:3000/api/conventions", role, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            communityId: SEED_IDS.communities.ia,
            title: "Convention illégitime",
            startsAt: "2026-01-01",
            expiresAt: "2026-12-31",
          }),
        }),
      );
      expect(convPostRes.status).toBe(403);

      const signedUrlRes = await getConventionSignedUrl(
        buildRequestWithRole(
          `http://localhost:3000/api/conventions/${SEED_IDS.conventions.convCyber}/signed-url`,
          role,
        ),
        { params: Promise.resolve({ id: SEED_IDS.conventions.convCyber }) },
      );
      expect(signedUrlRes.status).toBe(403);

      const auditRes = await getAuditLogs(
        buildRequestWithRole("http://localhost:3000/api/admin/audit-logs", role),
      );
      expect(auditRes.status).toBe(403);

      const checkinRes = await getEventCheckins(
        buildRequestWithRole(
          `http://localhost:3000/api/events/${SEED_IDS.events.ev07}/checkin`,
          role,
        ),
        { params: Promise.resolve({ id: SEED_IDS.events.ev07 }) },
      );
      expect(checkinRes.status).toBe(403);
    }
  });

  it("accorde la lecture seule à direction (200 GET, 403 POST) et l'accès complet à admin", async () => {
    const dirGet = await getConventions(
      buildRequestWithRole("http://localhost:3000/api/conventions", "direction"),
    );
    expect(dirGet.status).toBe(200);
    const dirBody = (await dirGet.json()) as { conventions: unknown[] };
    expect(dirBody.conventions.length).toBeGreaterThan(0);

    const dirSigned = await getConventionSignedUrl(
      buildRequestWithRole(
        `http://localhost:3000/api/conventions/${SEED_IDS.conventions.convCyber}/signed-url`,
        "direction",
      ),
      { params: Promise.resolve({ id: SEED_IDS.conventions.convCyber }) },
    );
    expect(dirSigned.status).toBe(200);

    const dirAudit = await getAuditLogs(
      buildRequestWithRole("http://localhost:3000/api/admin/audit-logs", "direction"),
    );
    expect(dirAudit.status).toBe(200);

    const dirPost = await postConventions(
      buildRequestWithRole("http://localhost:3000/api/conventions", "direction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communityId: SEED_IDS.communities.ia,
          title: "Tentative Direction",
          startsAt: "2026-01-01",
          expiresAt: "2026-12-31",
        }),
      }),
    );
    expect(dirPost.status).toBe(403);

    const adminPost = await postConventions(
      buildRequestWithRole("http://localhost:3000/api/conventions", "admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communityId: SEED_IDS.communities.web,
          title: "Convention test admin valide",
          startsAt: "2026-02-01",
          expiresAt: "2027-02-01",
        }),
      }),
    );
    expect(adminPost.status).toBe(201);
  });

  it("empêche toute fuite de conventions ou PII contacts sur /api/ai/ask et /api/communities", async () => {
    for (const role of ["public", "member"] as const) {
      const aiRes = await postAiAsk(
        buildRequestWithRole("http://localhost:3000/api/ai/ask", role, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: "Quelles conventions expirent ce trimestre ?" }),
        }),
      );
      expect(aiRes.status).toBe(200);
      const aiData = (await aiRes.json()) as AIAnswerResponse;
      expect(aiData.grounded).toBe(false);
      expect(aiData.sources).toEqual([]);
      expect(aiData.answer).not.toMatch(/Programme Test IFT|TIDD|Python Togo|GDG Lomé/i);

      const comRes = await getCommunities(
        buildRequestWithRole("http://localhost:3000/api/communities", role),
      );
      expect(comRes.status).toBe(200);
      const comData = (await comRes.json()) as { communities: Community[] };
      expect(comData.communities.length).toBe(9);
      const demoSandbox = comData.communities.find(
        (c) => c.slug === "programme-test-ift-demo",
      );
      expect(demoSandbox).toBeDefined();
      expect(demoSandbox?.summaryAi).toBeNull();
      for (const com of comData.communities) {
        expect(com.contactEmail).toBeNull();
        expect(com.contactPhone).toBeNull();
        expect(com.contactName).toBeNull();
        expect(com.healthBreakdown.suggestedAction ?? "").not.toMatch(/convention/i);
        expect(com.summaryAi ?? "").not.toMatch(/convention/i);
      }
    }

    const adminAiRes = await postAiAsk(
      buildRequestWithRole("http://localhost:3000/api/ai/ask", "admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "Quelles conventions expirent ce trimestre ?" }),
      }),
    );
    expect(adminAiRes.status).toBe(200);
    const adminAiData = (await adminAiRes.json()) as AIAnswerResponse;
    expect(adminAiData.grounded).toBe(true);
    expect(adminAiData.sources.some((s) => s.entity === "convention")).toBe(true);
  });

  it("bloque /api/auth/demo, /api/demo/* et les cookies admin quand DEMO_MODE=disabled", async () => {
    process.env.DEMO_MODE = "disabled";
    delete process.env.DEMO_AUTH_SECRET;

    // Le secret sans DEMO_AUTH_SECRET ne doit jamais être prévisible depuis VERCEL_URL
    process.env.VERCEL_URL = "sankofa-public.vercel.app";
    const s1 = getDemoAuthSecret();
    expect(s1.length).toBeGreaterThanOrEqual(32);

    const authDemoRes = await postAuthDemo(
      new Request("http://localhost:3000/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "admin" }),
      }),
    );
    expect(authDemoRes.status).toBe(403);

    const simRes = await postDemoSimulate(
      new Request("http://localhost:3000/api/demo/simulate-event", { method: "POST" }),
    );
    expect(simRes.status).toBe(403);

    const resetRes = await postDemoReset(
      new Request("http://localhost:3000/api/demo/reset", { method: "POST" }),
    );
    expect(resetRes.status).toBe(403);

    // Un cookie démo admin signé précédemment ne doit pas conférer admin si DEMO_MODE=disabled
    const adminCookie = signSessionCookie(createDemoActorForRole("admin"));
    const req = new Request("http://localhost:3000/api/conventions", {
      headers: { cookie: `${DEMO_COOKIE_NAME}=${encodeURIComponent(adminCookie)}` },
    });
    const downgradedActor = await getActorContext(req);
    expect(downgradedActor.role).toBe("public");

    const convRes = await getConventions(req);
    expect(convRes.status).toBe(403);
  });

  it("protège /api/cron/weekly-briefing par CRON_SECRET", async () => {
    process.env.CRON_SECRET = "super-secret-cron-token-ift";

    const unauth = await getWeeklyBriefing(
      new Request("http://localhost:3000/api/cron/weekly-briefing"),
    );
    expect(unauth.status).toBe(401);

    const wrong = await getWeeklyBriefing(
      new Request("http://localhost:3000/api/cron/weekly-briefing", {
        headers: { authorization: "Bearer mauvais-jeton" },
      }),
    );
    expect(wrong.status).toBe(401);

    const valid = await getWeeklyBriefing(
      new Request("http://localhost:3000/api/cron/weekly-briefing", {
        headers: { authorization: "Bearer super-secret-cron-token-ift" },
      }),
    );
    expect(valid.status).toBe(200);
  });

  it("exige un consentement explicite (RGPD / Loi n° 2019-014) sur POST /api/events/[id]/register", async () => {
    const missingConsentRes = await postEventRegister(
      new Request(`http://localhost:3000/api/events/${SEED_IDS.events.ev09}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Afi Mensah",
          email: `test-rgpd-missing-${Date.now()}@example.tg`,
        }),
      }),
      { params: Promise.resolve({ id: SEED_IDS.events.ev09 }) },
    );
    expect(missingConsentRes.status).toBe(422);
    const missingBody = (await missingConsentRes.json()) as {
      error: { code: string; details?: { fieldErrors?: Record<string, string[]> } };
    };
    expect(missingBody.error.code).toBe("VALIDATION_ERROR");
    expect(missingBody.error.details?.fieldErrors?.consentAccepted).toBeDefined();

    const falseConsentRes = await postEventRegister(
      new Request(`http://localhost:3000/api/events/${SEED_IDS.events.ev09}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Afi Mensah",
          email: `test-rgpd-false-${Date.now()}@example.tg`,
          consentAccepted: false,
        }),
      }),
      { params: Promise.resolve({ id: SEED_IDS.events.ev09 }) },
    );
    expect(falseConsentRes.status).toBe(422);
    const falseBody = (await falseConsentRes.json()) as {
      error: { code: string; details?: { fieldErrors?: Record<string, string[]> } };
    };
    expect(falseBody.error.code).toBe("VALIDATION_ERROR");
    expect(falseBody.error.details?.fieldErrors?.consentAccepted).toBeDefined();

    const validRes = await postEventRegister(
      new Request(`http://localhost:3000/api/events/${SEED_IDS.events.ev09}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Afi Mensah",
          email: `test-rgpd-${Date.now()}@example.tg`,
          consentAccepted: true,
        }),
      }),
      { params: Promise.resolve({ id: SEED_IDS.events.ev09 }) },
    );
    expect(validRes.status).toBe(201);
    const validBody = (await validRes.json()) as {
      registration: { id: string; eventId: string; status: string };
    };
    expect(validBody.registration.eventId).toBe(SEED_IDS.events.ev09);
    expect(validBody.registration.status).toBe("confirmed");
  });
});
