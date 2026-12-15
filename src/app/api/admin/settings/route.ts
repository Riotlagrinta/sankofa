import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import { assertPermission } from "@/lib/security/rbac";

const SettingsPatchSchema = z.object({
  settings: z
    .object({
      timezone: z.string().trim().min(2).max(60).optional(),
      conventionAlertDays: z
        .array(z.coerce.number().int().min(1).max(365))
        .min(1)
        .max(6)
        .optional(),
      brandName: z.string().trim().min(2).max(120).optional(),
      tickerMessages: z
        .array(
          z.object({
            id: z.string().trim().min(1).max(40),
            text: z.string().trim().min(3).max(200),
            href: z.string().trim().min(1).max(200),
          }),
        )
        .max(12)
        .optional(),
    })
    .optional(),
  goals: z
    .array(
      z.object({
        metric: z.enum([
          "youth_15_30_pct",
          "women_pct",
          "monthly_events",
          "report_completion_pct",
        ]),
        targetValue: z.coerce.number().min(0).max(100),
      }),
    )
    .optional(),
});

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "settings:read", "les paramètres du portail", "FORBIDDEN");

    const repo = getRepository();
    const data = await repo.getAdminSettings(actor);
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "settings:write", "la modification des paramètres", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => null);
    const parsed = SettingsPatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const updated = await repo.updateAdminSettings(actor, parsed.data);
    return NextResponse.json(updated);
  } catch (error) {
    return toErrorResponse(error);
  }
}
