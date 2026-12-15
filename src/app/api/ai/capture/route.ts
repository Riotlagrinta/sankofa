import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { orchestrateAICapture } from "@/lib/ai/guardrails";
import { getAIProvider } from "@/lib/ai/provider";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { AICaptureRequestSchema } from "@/lib/schemas/ai";
import { formatZodValidationError } from "@/lib/schemas/common";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertPermission } from "@/lib/security/rbac";

const ExtendedCaptureSchema = AICaptureRequestSchema.extend({
  notes: z.string().trim().max(12000).optional(),
  imageDataUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|jpg|webp);base64,/i, "Format image non supporté.")
    .max(6_000_000)
    .optional(),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "ai:capture", {
      capacity: 15,
      refillPerSecond: 0.25,
    });

    const actor = await getActorContext(request);
    assertPermission(actor, "ai:capture", "la capture terrain par IA", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => null);
    const parsed = ExtendedCaptureSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Données de capture invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    let notesText = parsed.data.notes?.trim() ?? "";

    // Optionnel : OCR de photo manuscrite via Groq Vision si imageDataUrl fournie
    if (!notesText && parsed.data.imageDataUrl) {
      const ev = await repo.getEventByIdOrSlug(actor, parsed.data.eventId);
      if (!ev) throw new AppError("NOT_FOUND", "Événement introuvable.");
      const provider = getAIProvider();
      if (provider.extractNotesFromImage) {
        try {
          const ocr = await provider.extractNotesFromImage(parsed.data.imageDataUrl, ev.title);
          notesText = ocr.text;
        } catch {
          notesText = "";
        }
      }
      if (!notesText) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Reconnaissance photo indisponible sans clé Groq Vision : veuillez saisir ou coller les notes manuscrites.",
        );
      }
    }

    if (notesText.length < 10) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Ajoutez au moins 10 caractères de notes terrain pour générer le compte rendu.",
      );
    }

    const result = await orchestrateAICapture(actor, repo, {
      eventId: parsed.data.eventId,
      notes: notesText,
      sourceType: parsed.data.sourceType,
    });

    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
