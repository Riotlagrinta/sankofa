import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { assertPermission } from "@/lib/security/rbac";

const ResolveConflictSchema = z.object({
  eventId: z.uuid("Identifiant d'événement invalide."),
  resolution: z.enum(["keep_portal", "keep_notion", "merge"]),
  mergedFields: z
    .object({
      title: z.string().trim().min(3).max(160).optional(),
      actualParticipants: z.coerce.number().int().min(0).max(5000).optional(),
      locationName: z.string().trim().min(2).max(160).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "notion:sync", "la résolution de conflit Notion", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => null);
    const parsed = ResolveConflictSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres de résolution de conflit invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const result = await repo.resolveSyncConflict(
      actor,
      parsed.data.eventId,
      parsed.data.resolution,
      parsed.data.mergedFields,
    );

    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
