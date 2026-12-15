import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { EventCreateSchema, EventFilterSchema } from "@/lib/schemas/event";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const url = new URL(request.url);
    const parsed = EventFilterSchema.safeParse({
      communityId: url.searchParams.get("communityId") ?? undefined,
      domain: url.searchParams.get("domain") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      year: url.searchParams.get("year") ?? undefined,
    });

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Filtres d'événements invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const events = await repo.listEvents(actor, parsed.data);
    return NextResponse.json({ events, total: events.length });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = EventCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Données d'événement invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const event = await repo.createEvent(actor, parsed.data);
    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
