import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { AnnouncementRequestSchema } from "@/lib/schemas/event";
import { assertPermission } from "@/lib/security/rbac";
import { generateAnnouncements } from "@/lib/services/announcement-generator";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    assertPermission(actor, "events:write", "la génération d'annonces multicanal");

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = AnnouncementRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres d'annonce invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const event = await repo.getEventByIdOrSlug(actor, id);
    if (!event) {
      throw new AppError("NOT_FOUND", "Événement introuvable.");
    }

    const communities = await repo.listCommunities(actor);
    const community = communities.find((c) => c.id === event.communityId);
    if (!community) {
      throw new AppError("NOT_FOUND", "Communauté associée introuvable.");
    }

    const bundle = generateAnnouncements(event, community, parsed.data);
    return NextResponse.json({ announcements: bundle });
  } catch (error) {
    return toErrorResponse(error);
  }
}
