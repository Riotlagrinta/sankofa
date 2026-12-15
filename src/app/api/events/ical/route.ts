import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { buildCalendarFeedIcs } from "@/lib/services/ics-generator";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const url = new URL(request.url);
    const domain = url.searchParams.get("domain") ?? undefined;

    const repo = getRepository();
    const [events, communities] = await Promise.all([
      repo.listEvents(actor, domain && domain !== "all" ? { domain } : undefined),
      repo.listCommunities(actor),
    ]);

    const comNames = new Map(communities.map((c) => [c.id, c.name]));
    const ics = buildCalendarFeedIcs(events, comNames);

    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="ift-sankofa-agenda.ics"',
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
