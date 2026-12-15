import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import {
  getNotionDashboardState,
  runIncrementalNotionSync,
} from "@/lib/notion/sync-service";
import { formatZodValidationError } from "@/lib/schemas/common";
import { assertPermission } from "@/lib/security/rbac";

const NotionSyncTriggerSchema = z
  .object({
    eventId: z.uuid().optional(),
    direction: z.enum(["push", "pull", "both"]).default("both"),
  })
  .default({ direction: "both" });

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "notion:read", "l'état Notion", "FORBIDDEN");

    const repo = getRepository();
    const dashboard = await getNotionDashboardState(actor, repo);
    return NextResponse.json(dashboard);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "notion:sync", "la synchronisation Notion", "FORBIDDEN");

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = NotionSyncTriggerSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres de synchronisation invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const summary = await runIncrementalNotionSync(actor, repo, parsed.data);
    const dashboard = await getNotionDashboardState(actor, repo);
    return NextResponse.json({ summary, dashboard });
  } catch (error) {
    return toErrorResponse(error);
  }
}
