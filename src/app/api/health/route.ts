import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { getRuntimeCapabilities } from "@/lib/env";

export async function GET() {
  const startedAt = performance.now();
  const capabilities = getRuntimeCapabilities();

  let dbReachable = true;
  try {
    const repo = getRepository();
    await repo.getPublicSettings();
  } catch {
    dbReachable = false;
  }

  const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;

  return NextResponse.json(
    {
      status: dbReachable ? "ok" : "degraded",
      modes: {
        db: capabilities.dbMode,
        notion: capabilities.notionMode,
        ai: capabilities.aiProvider,
        demoModeEnabled: capabilities.demoModeEnabled,
      },
      latencyMs,
      timezone: "Africa/Lome",
      timestamp: new Date().toISOString(),
    },
    { status: dbReachable ? 200 : 503 },
  );
}
