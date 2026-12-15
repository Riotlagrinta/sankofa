import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import {
  createDemoActorForRole,
  DEMO_COOKIE_NAME,
  getActorContext,
  getSessionCookieOptions,
  signSessionCookie,
} from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { getRuntimeCapabilities } from "@/lib/env";
import { formatZodValidationError } from "@/lib/schemas/common";

const DemoSwitchSchema = z.object({
  role: z.enum(["admin", "direction", "member", "public"]),
  communityId: z.uuid().optional(),
});

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    const capabilities = getRuntimeCapabilities();
    return NextResponse.json({
      actor,
      capabilities: {
        dbMode: capabilities.dbMode,
        notionMode: capabilities.notionMode,
        aiProvider: capabilities.aiProvider,
        demoModeEnabled: capabilities.demoModeEnabled,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const capabilities = getRuntimeCapabilities();
    if (!capabilities.demoModeEnabled) {
      throw new AppError("FORBIDDEN", "Le mode démonstration est désactivé sur cet environnement.");
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = DemoSwitchSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Rôle de démonstration invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const { role, communityId } = parsed.data;
    const actor = createDemoActorForRole(role, communityId);

    const response = NextResponse.json({ actor }, { status: 200 });
    if (role === "public") {
      response.cookies.delete(DEMO_COOKIE_NAME);
    } else {
      const signed = signSessionCookie(actor);
      response.cookies.set(DEMO_COOKIE_NAME, signed, getSessionCookieOptions());
    }

    if (role === "admin" || role === "direction") {
      const repo = getRepository();
      await repo.appendAuditLog(actor, {
        action: "auth.demo_switched",
        entity: "session",
        entityId: actor.userId ?? role,
        metadata: { role },
      });
    }

    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  try {
    const capabilities = getRuntimeCapabilities();
    const publicActor = createDemoActorForRole("public");
    publicActor.isDemo = capabilities.demoModeEnabled;
    const response = NextResponse.json({ actor: publicActor }, { status: 200 });
    response.cookies.delete(DEMO_COOKIE_NAME);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
