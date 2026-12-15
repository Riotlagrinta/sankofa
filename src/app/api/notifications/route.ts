import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { assertPermission, canReadConfidential } from "@/lib/security/rbac";
import { detectForgets } from "@/lib/services/forget-detector";

const NotificationPatchSchema = z.object({
  id: z.uuid("Identifiant de notification invalide."),
  action: z.enum(["read", "resolve", "reopen"]),
});

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "notifications:read", "le centre de notifications", "FORBIDDEN");

    const repo = getRepository();
    const [notifications, forgets] = await Promise.all([
      repo.listNotifications(actor),
      canReadConfidential(actor) ? detectForgets(actor, repo) : Promise.resolve([]),
    ]);

    return NextResponse.json({
      notifications,
      forgets,
      unreadCount: notifications.filter((n) => !n.readAt && !n.resolvedAt).length,
      urgentCount: forgets.filter((f) => f.severity === "critical").length,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "notifications:read", "la mise à jour d'une notification", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => null);
    const parsed = NotificationPatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Action de notification invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const notification = await repo.updateNotification(
      actor,
      parsed.data.id,
      parsed.data.action,
    );
    return NextResponse.json({ notification });
  } catch (error) {
    return toErrorResponse(error);
  }
}
