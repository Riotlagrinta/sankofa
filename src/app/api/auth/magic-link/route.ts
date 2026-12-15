import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import {
  createDemoActorForRole,
  createMagicLinkToken,
  DEMO_COOKIE_NAME,
  getSessionCookieOptions,
  signSessionCookie,
  verifyMagicLinkToken,
} from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { getEnv, getRuntimeCapabilities } from "@/lib/env";
import { formatZodValidationError } from "@/lib/schemas/common";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import type { ActorContext } from "@/types/domain";

const MagicLinkRequestSchema = z.object({
  email: z.email("Veuillez saisir une adresse courriel valide."),
  communitySlug: z.string().trim().min(2).max(96).optional(),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "auth:magic-link:post", {
      capacity: 6,
      refillPerSecond: 0.1,
    });

    const body: unknown = await request.json().catch(() => null);
    const parsed = MagicLinkRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres du lien magique invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const repo = getRepository();
    const capabilities = getRuntimeCapabilities();
    // Lecture côté serveur pour vérifier l'adresse courriel de contact (jamais exposée au client public)
    const lookupActor = createDemoActorForRole("admin");
    const communities = await repo.listCommunities(lookupActor);

    const matched = parsed.data.communitySlug
      ? communities.find((c) => {
          if (c.slug !== parsed.data.communitySlug) return false;
          if (!capabilities.demoModeEnabled) {
            return c.contactEmail?.trim().toLowerCase() === emailNormalized;
          }
          return true;
        })
      : communities.find(
          (c) => c.contactEmail?.trim().toLowerCase() === emailNormalized,
        );

    const targetCommunity = matched ?? (capabilities.demoModeEnabled ? communities.find((c) => c.slug === "togolaises-in-science") ?? communities[0] : undefined);

    if (!targetCommunity) {
      throw new AppError(
        "NOT_FOUND",
        "Aucune communauté partenaire associée à cette adresse courriel.",
      );
    }

    const token = createMagicLinkToken({
      email: emailNormalized,
      communityId: targetCommunity.id,
      fullName: targetCommunity.contactName ?? `Responsable ${targetCommunity.name}`,
    });

    const env = getEnv();
    const consumePath = `/api/auth/magic-link?token=${encodeURIComponent(token)}`;
    const fullUrl = `${env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}${consumePath}`;

    return NextResponse.json({
      sent: true,
      communitySlug: targetCommunity.slug,
      communityName: targetCommunity.name,
      message:
        "Lien de connexion préparé pour le responsable de communauté (valable 30 minutes).",
      ...(capabilities.demoModeEnabled
        ? { previewMagicLink: consumePath, previewFullUrl: fullUrl }
        : {}),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, "auth:magic-link:get", {
      capacity: 15,
      refillPerSecond: 0.25,
    });

    const url = new URL(request.url);
    const token = url.searchParams.get("token");
    if (!token) {
      throw new AppError("VALIDATION_ERROR", "Jeton de connexion manquant.");
    }

    const payload = verifyMagicLinkToken(token);
    if (!payload) {
      throw new AppError(
        "UNAUTHORIZED",
        "Ce lien magique est invalide ou a expiré. Demandez-en un nouveau.",
      );
    }

    const actor: ActorContext = {
      userId: `member-${payload.communityId.slice(0, 8)}`,
      role: "member",
      fullName: payload.fullName,
      email: payload.email,
      communityId: payload.communityId,
      isDemo: false,
    };

    const signedCookie = signSessionCookie(actor, 60 * 60 * 12);
    const accept = request.headers.get("accept") ?? "";

    const response = accept.includes("text/html")
      ? NextResponse.redirect(new URL("/contribuer?connected=1", url.origin))
      : NextResponse.json({ authenticated: true, actor }, { status: 200 });

    response.cookies.set(
      DEMO_COOKIE_NAME,
      signedCookie,
      getSessionCookieOptions(60 * 60 * 12),
    );
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
