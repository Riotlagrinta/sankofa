import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { createDemoActorForRole, getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { getEnv } from "@/lib/env";
import { generateWeeklyBriefing } from "@/lib/services/weekly-briefing";

function isAuthorizedCron(request: Request): boolean {
  const env = getEnv();
  const secret = env.CRON_SECRET;

  if (!secret) {
    return env.NODE_ENV !== "production";
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() ?? "";
  const candidate = bearer || headerSecret;

  if (!candidate) return false;
  const a = Buffer.from(secret, "utf8");
  const b = Buffer.from(candidate, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function handleWeeklyBriefing(request: Request) {
  try {
    const actor = await getActorContext(request);
    const cronOk = isAuthorizedCron(request);

    if (!cronOk && actor.role !== "admin") {
      throw new AppError("UNAUTHORIZED", "Jeton Cron invalide ou manquant.");
    }

    const effectiveActor =
      actor.role === "admin"
        ? actor
        : {
            ...createDemoActorForRole("admin"),
            userId: "cron-weekly-briefing",
            fullName: "Briefing Hebdomadaire Automatique",
            isDemo: false,
          };

    const repo = getRepository();
    await repo.recomputeAllHealthScores();
    const briefing = await generateWeeklyBriefing(effectiveActor, repo);

    const notification = await repo.createNotification(effectiveActor, {
      userId: null,
      targetRole: "admin",
      type: "weekly_briefing",
      severity: briefing.expiringConventions.under30Days.length > 0 ? "warning" : "info",
      title: `Briefing du lundi (${briefing.periodLabel})`,
      message: `${briefing.upcomingWeekEvents.length} événement(s) cette semaine · ${briefing.missingReports.length} CR manquant(s) · ${briefing.expiringConventions.under30Days.length} convention(s) < 30j.`,
      entity: "portal_settings",
      entityId: null,
      actionLabel: "Voir le briefing",
      actionType: "view_briefing",
      dueAt: null,
    });

    await repo.appendAuditLog(effectiveActor, {
      action: "cron.weekly_briefing",
      entity: "notification",
      entityId: notification.id,
      metadata: {
        upcomingEvents: briefing.upcomingWeekEvents.length,
        missingReports: briefing.missingReports.length,
      },
    });

    return NextResponse.json({ briefing, notificationId: notification.id });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function GET(request: Request) {
  return handleWeeklyBriefing(request);
}

export async function POST(request: Request) {
  return handleWeeklyBriefing(request);
}
