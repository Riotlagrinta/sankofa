import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { getRuntimeCapabilities } from "@/lib/env";

export async function POST(request: Request) {
  try {
    const capabilities = getRuntimeCapabilities();
    if (!capabilities.demoModeEnabled) {
      throw new AppError("FORBIDDEN", "La simulation démo est désactivée.");
    }

    const actor = await getActorContext(request);
    const repo = getRepository();
    const result = await repo.simulateDemoEvent(actor);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
