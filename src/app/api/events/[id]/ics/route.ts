import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { buildEventIcs } from "@/lib/services/ics-generator";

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

    const communities = await repo.listCommunities(actor);
    const communityName = communities.find((c) => c.id === event.communityId)?.name;
    const ics = buildEventIcs(event, communityName);

    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
        "Cache-Control": event.isPublic ? "public, max-age=300" : "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
