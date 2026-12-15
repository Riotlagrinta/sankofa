import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { CheckinSubmissionSchema } from "@/lib/schemas/event";
import { anonymizeDemographicCells, scopeDemographicCellsForRole } from "@/lib/security/anonymization";
import { enforceRateLimit } from "@/lib/security/rate-limit";

import { assertPermission } from "@/lib/security/rbac";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    assertPermission(actor, "checkins:read_raw", "les données de présence terrain", "FORBIDDEN");

    const repo = getRepository();
    const resolved = await repo.getEventByIdOrSlug(actor, id);
    const targetEventId = resolved?.id ?? id;
    const checkins = await repo.listCheckins(actor, targetEventId);
    const cells = scopeDemographicCellsForRole(
      anonymizeDemographicCells(checkins),
      actor.role,
    );

    return NextResponse.json({
      eventId: targetEventId,
      totalCheckins: checkins.length,
      demographics: cells,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    enforceRateLimit(request, "events:checkin", {
      capacity: 40,
      refillPerSecond: 1,
    });

    const { id } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = CheckinSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Données de check-in invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const items = "items" in parsed.data ? parsed.data.items : [parsed.data];
    const repo = getRepository();

    // Autorise aussi la résolution par qrToken ou slug si passé en paramètre [id]
    const resolved = await repo.getEventByIdOrSlug(actor, id);
    if (!resolved) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    const targetEventId = resolved.id;

    const result = await repo.submitCheckins(actor, targetEventId, items);
    return NextResponse.json(
      {
        eventId: targetEventId,
        insertedCount: result.insertedCount,
        duplicateCount: result.duplicateCount,
        totalCheckins: result.totalCheckins,
      },
      { status: result.insertedCount > 0 ? 201 : 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
