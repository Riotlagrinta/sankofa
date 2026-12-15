import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { orchestrateAIAsk } from "@/lib/ai/guardrails";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { AIAskRequestSchema } from "@/lib/schemas/ai";
import { formatZodValidationError } from "@/lib/schemas/common";
import { enforceRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "ai:ask", {
      capacity: 20,
      refillPerSecond: 0.4,
    });

    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = AIAskRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Question invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const answer = await orchestrateAIAsk(actor, repo, parsed.data.question);
    return NextResponse.json(answer);
  } catch (error) {
    return toErrorResponse(error);
  }
}
