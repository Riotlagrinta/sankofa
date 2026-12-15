import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { AIFeedbackRequestSchema } from "@/lib/schemas/ai";
import { formatZodValidationError } from "@/lib/schemas/common";
import { enforceRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "ai:feedback", {
      capacity: 30,
      refillPerSecond: 1,
    });

    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = AIFeedbackRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Feedback IA invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const updated = await repo.updateAIFeedback(
      actor,
      parsed.data.logId,
      parsed.data.feedback,
    );
    return NextResponse.json({ log: updated });
  } catch (error) {
    return toErrorResponse(error);
  }
}
