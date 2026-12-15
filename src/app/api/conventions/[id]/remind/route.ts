import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { ConventionRemindSchema } from "@/lib/schemas/convention";
import { assertPermission } from "@/lib/security/rbac";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    assertPermission(actor, "conventions:write", "la relance de convention", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = ConventionRemindSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres de relance invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const convention = await repo.recordConventionReminder(actor, id);
    const communities = await repo.listCommunities(actor);
    const com = communities.find((c) => c.id === convention.communityId);

    const recipientName = com?.contactName ?? `Bureau ${com?.name ?? "Partenaire"}`;
    const subject = `[IFT Lomé] Renouvellement de convention — ${com?.name ?? convention.title}`;
    const draftBody =
      parsed.data.customMessage ??
      [
        `Bonjour ${recipientName},`,
        "",
        `Notre convention « ${convention.title} » arrive à échéance le ${convention.expiresAt} (${convention.daysRemaining} jour(s)).`,
        "Afin d'assurer la continuité de vos ateliers et réservations à l'Institut français du Togo, nous vous proposons de préparer le renouvellement dès cette semaine.",
        "",
        "Merci de nous confirmer vos disponibilités et de nous transmettre vos bilans mis à jour.",
        "",
        "Bien cordialement,",
        "L'équipe Programmation & Partenariats — Institut français du Togo",
      ].join("\n");

    return NextResponse.json({
      convention,
      emailDraft: {
        to: com?.contactEmail ?? null,
        phone: com?.contactPhone ?? null,
        subject,
        body: draftBody,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
