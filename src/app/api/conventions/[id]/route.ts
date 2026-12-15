import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { ConventionUpdateSchema } from "@/lib/schemas/convention";
import { assertPermission } from "@/lib/security/rbac";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    assertPermission(actor, "conventions:read", "cette convention", "FORBIDDEN");

    const repo = getRepository();
    const convention = await repo.getConventionById(actor, id);
    if (!convention) {
      throw new AppError("NOT_FOUND", "Convention introuvable.");
    }
    return NextResponse.json({ convention });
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
    assertPermission(actor, "conventions:write", "la modification d'une convention", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => null);
    const parsed = ConventionUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Mise à jour de convention invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const convention = await repo.updateConvention(actor, id, parsed.data);
    return NextResponse.json({ convention });
  } catch (error) {
    return toErrorResponse(error);
  }
}
