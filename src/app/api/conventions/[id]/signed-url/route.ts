import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { assertPermission } from "@/lib/security/rbac";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    assertPermission(actor, "conventions:read", "le document PDF de convention", "FORBIDDEN");

    const repo = getRepository();
    const url = new URL(request.url);
    const isPreview = url.searchParams.get("preview") === "1";

    if (isPreview) {
      const conv = await repo.getConventionById(actor, id);
      if (!conv || !conv.documentPath) {
        throw new AppError("NOT_FOUND", "Document PDF introuvable.");
      }
      const docSummary = [
        `INSTITUT FRANÇAIS DU TOGO — DOCUMENT CONVENTIONNEL CONFIDENTIEL`,
        `================================================================`,
        `Titre : ${conv.title}`,
        `Communauté : ${conv.communityName ?? conv.communityId}`,
        `Période : ${conv.startsAt} -> ${conv.expiresAt}`,
        `Statut calculé : ${conv.computedStatus} (${conv.daysRemaining} jours restants)`,
        `Fichier archivé : ${conv.documentPath}`,
        ``,
        `Notes : ${conv.renewalNotes}`,
      ].join("\n");

      return new NextResponse(docSummary, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const signed = await repo.getConventionSignedUrl(actor, id);
    return NextResponse.json(signed);
  } catch (error) {
    return toErrorResponse(error);
  }
}
