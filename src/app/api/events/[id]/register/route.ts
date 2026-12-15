import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { EventRegistrationCreateSchema } from "@/lib/schemas/event";
import { enforceRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    enforceRateLimit(request, "events:register", {
      capacity: 10,
      refillPerSecond: 0.2,
    });

    const { id } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = EventRegistrationCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Formulaire d'inscription invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const resolved = await repo.getEventByIdOrSlug(actor, id);
    if (!resolved) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }

    const registration = await repo.registerForEvent(actor, resolved.id, parsed.data);
    return NextResponse.json({ registration }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
