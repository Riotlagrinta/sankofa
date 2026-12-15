import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import {
  CommunityCreateSchema,
  CommunityFilterSchema,
} from "@/lib/schemas/community";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const url = new URL(request.url);
    const parsedFilter = CommunityFilterSchema.safeParse({
      q: url.searchParams.get("q") ?? undefined,
      domain: url.searchParams.get("domain") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });

    if (!parsedFilter.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Filtres de recherche invalides.",
        formatZodValidationError(parsedFilter.error),
      );
    }

    const repo = getRepository();
    const communities = await repo.listCommunities(actor, parsedFilter.data);
    return NextResponse.json({ communities, total: communities.length });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = CommunityCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Données de communauté invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const created = await repo.createCommunity(actor, parsed.data);
    return NextResponse.json({ community: created }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
