import { AppError } from "@/lib/api-error";

export interface RateLimitConfig {
  capacity: number;
  refillPerSecond: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

interface BucketState {
  tokens: number;
  lastRefillMs: number;
}

const globalRateStore = globalThis as typeof globalThis & {
  __sankofaRateBuckets?: Map<string, BucketState>;
  __sankofaRateSweepAt?: number;
};

function getBucketMap(): Map<string, BucketState> {
  if (!globalRateStore.__sankofaRateBuckets) {
    globalRateStore.__sankofaRateBuckets = new Map<string, BucketState>();
  }
  return globalRateStore.__sankofaRateBuckets;
}

function sweepStaleBuckets(nowMs: number): void {
  const lastSweep = globalRateStore.__sankofaRateSweepAt ?? 0;
  if (nowMs - lastSweep < 60_000) {
    return;
  }
  globalRateStore.__sankofaRateSweepAt = nowMs;
  const map = getBucketMap();
  for (const [key, bucket] of map.entries()) {
    if (nowMs - bucket.lastRefillMs > 15 * 60_000) {
      map.delete(key);
    }
  }
}

export function consumeRateLimit(
  key: string,
  config: RateLimitConfig,
  cost = 1,
): RateLimitResult {
  const nowMs = Date.now();
  sweepStaleBuckets(nowMs);
  const buckets = getBucketMap();
  const existing = buckets.get(key);

  const elapsedSec = existing ? Math.max(0, (nowMs - existing.lastRefillMs) / 1000) : 0;
  const currentTokens = existing
    ? Math.min(config.capacity, existing.tokens + elapsedSec * config.refillPerSecond)
    : config.capacity;

  if (currentTokens < cost) {
    const deficit = cost - currentTokens;
    const retryAfterSeconds = Math.max(1, Math.ceil(deficit / Math.max(config.refillPerSecond, 0.01)));
    buckets.set(key, { tokens: currentTokens, lastRefillMs: nowMs });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      limit: config.capacity,
    };
  }

  const nextTokens = currentTokens - cost;
  buckets.set(key, { tokens: nextTokens, lastRefillMs: nowMs });
  return {
    allowed: true,
    remaining: Math.floor(nextTokens),
    retryAfterSeconds: 0,
    limit: config.capacity,
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function enforceRateLimit(
  request: Request,
  routeKey: string,
  config: RateLimitConfig,
): RateLimitResult {
  const ip = getClientIp(request);
  const result = consumeRateLimit(`${routeKey}:${ip}`, config);
  if (!result.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      `Trop de requêtes. Réessayez dans ${result.retryAfterSeconds} seconde(s).`,
      { retryAfterSeconds: result.retryAfterSeconds },
    );
  }
  return result;
}
