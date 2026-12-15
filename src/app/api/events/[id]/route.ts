import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { EventUpdateSchema } from "@/lib/schemas/event";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    const repo = getRepository();
    const event = await repo.getEventByIdOrSlug(actor, id);
    if (!event) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }
    return NextResponse.json({ event });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = EventUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Mise à jour d'événement invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const event = await repo.updateEvent(actor, id, parsed.data);
    return NextResponse.json({ event });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    const repo = getRepository();
    const result = await repo.deleteEvent(actor, id);
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
