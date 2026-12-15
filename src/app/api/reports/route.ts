import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { ReportUpsertSchema } from "@/lib/schemas/report";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const url = new URL(request.url);
    const eventId = url.searchParams.get("eventId") ?? undefined;
    const repo = getRepository();
    const reports = await repo.listReports(actor, eventId);
    return NextResponse.json({ reports, total: reports.length });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = ReportUpsertSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Données du compte rendu invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const report = await repo.upsertReport(actor, parsed.data);
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
