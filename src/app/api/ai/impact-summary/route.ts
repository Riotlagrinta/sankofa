import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { FallbackAIProvider } from "@/lib/ai/fallback-provider";
import { getAIProvider } from "@/lib/ai/provider";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { AIImpactSummaryRequestSchema } from "@/lib/schemas/ai";
import { formatZodValidationError } from "@/lib/schemas/common";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertPermission } from "@/lib/security/rbac";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "ai:impact-summary", {
      capacity: 12,
      refillPerSecond: 0.25,
    });

    const actor = await getActorContext(request);
    assertPermission(actor, "ai:impact_summary", "la synthèse d'impact par IA", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = AIImpactSummaryRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Période invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const impact = await repo.getImpactSummary(actor);
    const provider = getAIProvider();
    const fallback = new FallbackAIProvider();

    let result: { summary: string; model: string };
    try {
      result = await provider.impactSummary({
        periodLabel: parsed.data.periodLabel,
        impact,
      });
    } catch {
      result = await fallback.impactSummary({
        periodLabel: parsed.data.periodLabel,
        impact,
      });
    }

    const log = await repo.createAILog(actor, {
      userId: actor.userId,
      role: actor.role,
      action: "impact_summary",
      question: `Synthèse impact ${parsed.data.periodLabel}`,
      answerJson: { summary: result.summary },
      sources: [],
      model: result.model,
    });

    return NextResponse.json({
      summary: result.summary,
      model: result.model,
      logId: log.id,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
