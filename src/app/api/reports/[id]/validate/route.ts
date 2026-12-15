import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { runIncrementalNotionSync } from "@/lib/notion/sync-service";
import { formatZodValidationError } from "@/lib/schemas/common";
import { ReportValidateSchema } from "@/lib/schemas/report";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => ({}));
    const parsed = ReportValidateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres de validation du compte rendu invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const report = await repo.validateReport(actor, id, parsed.data);

    // Pousse l'événement associé vers Notion de manière idempotente après validation humaine
    const syncResult = await runIncrementalNotionSync(actor, repo, {
      eventId: report.eventId,
      direction: "push",
    }).catch(() => null);

    return NextResponse.json({
      report,
      notionSynced: Boolean(syncResult && syncResult.errors === 0),
      syncSummary: syncResult,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
