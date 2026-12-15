import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { CommunityUpdateSchema } from "@/lib/schemas/community";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const actor = await getActorContext(request);
    const repo = getRepository();
    const passport = await repo.getCommunityPassport(actor, slug);
    if (!passport) {
      throw new AppError("NOT_FOUND", "Communauté introuvable.");
    }
    return NextResponse.json(passport);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = CommunityUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Mise à jour de communauté invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const updated = await repo.updateCommunity(actor, slug, parsed.data);
    return NextResponse.json({ community: updated });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const actor = await getActorContext(request);
    const repo = getRepository();
    const result = await repo.deleteCommunity(actor, slug);
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
