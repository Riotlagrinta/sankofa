import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError, PaginationSchema } from "@/lib/schemas/common";
import { assertPermission } from "@/lib/security/rbac";

export async function GET(request: Request) {
  try {
    const actor = await getActorContext(request);
    assertPermission(actor, "audit:read", "le journal d'audit", "FORBIDDEN");

    const url = new URL(request.url);
    const parsed = PaginationSchema.safeParse({
      page: url.searchParams.get("page") ?? 1,
      limit: url.searchParams.get("limit") ?? 50,
    });
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Paramètres de pagination invalides.",
        formatZodValidationError(parsed.error),
      );
    }

    const offset = (parsed.data.page - 1) * parsed.data.limit;
    const repo = getRepository();
    const result = await repo.listAuditLogs(actor, parsed.data.limit, offset);
    return NextResponse.json({
      items: result.items,
      total: result.total,
      page: parsed.data.page,
      limit: parsed.data.limit,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
