import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getAIProvider } from "@/lib/ai/provider";
import { getActorContext } from "@/lib/auth/session";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertPermission } from "@/lib/security/rbac";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "ai:transcribe", {
      capacity: 10,
      refillPerSecond: 0.2,
    });

    const actor = await getActorContext(request);
    assertPermission(actor, "ai:capture", "la transcription vocale", "FORBIDDEN");

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      throw new AppError("VALIDATION_ERROR", "Requête multipart/form-data attendue.");
    }

    const candidate = formData.get("audio") ?? formData.get("file");
    if (!(candidate instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Aucun fichier audio fourni.");
    }
    if (candidate.size === 0 || candidate.size > MAX_AUDIO_BYTES) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Taille audio invalide (maximum 15 Mo).",
      );
    }

    const provider = getAIProvider();
    if (!provider.transcribeAudio) {
      return NextResponse.json({
        text: "",
        model: "fallback-manual",
        fallbackRequired: true,
        message:
          "Transcription automatique Whisper (Groq) inactive sans clé GROQ_API_KEY : veuillez coller ou dicter via votre clavier mobile.",
      });
    }

    try {
      const result = await provider.transcribeAudio(candidate);
      return NextResponse.json({
        text: result.text,
        model: result.model,
        fallbackRequired: false,
      });
    } catch {
      return NextResponse.json({
        text: "",
        model: "fallback-manual",
        fallbackRequired: true,
        message:
          "Le service de transcription est momentanément indisponible. Vous pouvez saisir vos notes directement.",
      });
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
