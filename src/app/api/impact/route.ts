import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const url = new URL(request.url);
    const yearParam = url.searchParams.get("year");
    const year = yearParam ? Number.parseInt(yearParam, 10) : undefined;
    if (yearParam && (!Number.isFinite(year) || (year ?? 0) < 2020 || (year ?? 0) > 2035)) {
      throw new AppError("VALIDATION_ERROR", "Année invalide.");
    }

    const repo = getRepository();
    const impact = await repo.getImpactSummary(actor, year);
    return NextResponse.json(impact);
  } catch (error) {
    return toErrorResponse(error);
  }
}
