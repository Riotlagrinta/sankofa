import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { ConventionCreateSchema } from "@/lib/schemas/convention";
import { assertPermission } from "@/lib/security/rbac";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    // Refus 403 strict pour public et member
    assertPermission(actor, "conventions:read", "les conventions partenaires", "FORBIDDEN");

    const repo = getRepository();
    const conventions = await repo.listConventions(actor);
    return NextResponse.json({ conventions, total: conventions.length });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "conventions:write", "la création d'une convention", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => null);
    const parsed = ConventionCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Données de convention invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const convention = await repo.createConvention(actor, parsed.data);
    return NextResponse.json({ convention }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
