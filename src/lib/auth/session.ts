import { createHmac, timingSafeEqual } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getDemoAuthSecret, getEnv, getRuntimeCapabilities } from "@/lib/env";
import type { ActorContext, UserRole } from "@/types/domain";
import { SEED_IDS } from "@/lib/db/seed-data";

export const DEMO_COOKIE_NAME = "sankofa_demo_session";

interface SignedSessionPayload {
  userId: string | null;
  role: UserRole;
  fullName: string;
  email?: string | null;
  communityId?: string | null;
  isDemo: boolean;
  exp: number;
}

interface MagicLinkPayload {
  purpose: "magic_link";
  email: string;
  communityId: string;
  fullName: string;
  exp: number;
}

function hmacSign(data: string): string {
  return createHmac("sha256", getDemoAuthSecret())
    .update(data)
    .digest("base64url");
}

function verifySignature(data: string, sig: string): boolean {
  const expected = hmacSign(data);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function signSessionCookie(
  actor: Omit<ActorContext, "isDemo"> & { isDemo?: boolean },
  ttlSeconds = 60 * 60 * 8,
): string {
  const payload: SignedSessionPayload = {
    userId: actor.userId,
    role: actor.role,
    fullName: actor.fullName,
    email: actor.email ?? null,
    communityId: actor.communityId ?? null,
    isDemo: actor.isDemo ?? true,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacSign(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionCookie(token: string | undefined): ActorContext | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig || !verifySignature(encoded, sig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SignedSessionPayload;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!["admin", "direction", "member", "public"].includes(parsed.role)) {
      return null;
    }
    return {
      userId: parsed.userId ?? null,
      role: parsed.role,
      fullName: parsed.fullName,
      email: parsed.email ?? null,
      communityId: parsed.communityId ?? null,
      isDemo: Boolean(parsed.isDemo),
    };
  } catch {
    return null;
  }
}

export function createDemoActorForRole(
  role: UserRole,
  communityId?: string | null,
): ActorContext {
  switch (role) {
    case "admin":
      return {
        userId: "demo-admin-001",
        role: "admin",
        fullName: "Aïcha Kossi (Admin IFT)",
        email: "aicha.kossi@ift-lome.tg",
        communityId: null,
        isDemo: true,
      };
    case "direction":
      return {
        userId: "demo-direction-001",
        role: "direction",
        fullName: "Marc Lawson (Direction IFT)",
        email: "direction@ift-lome.tg",
        communityId: null,
        isDemo: true,
      };
    case "member":
      return {
        userId: "demo-member-001",
        role: "member",
        fullName: "Coordination Togolaises In Science",
        email: "contact@togolaisesinscience.org",
        communityId: communityId ?? SEED_IDS.communities.devGirls,
        isDemo: true,
      };
    case "public":
    default:
      return {
        userId: null,
        role: "public",
        fullName: "Visiteur public",
        email: null,
        communityId: null,
        isDemo: true,
      };
  }
}

export function createMagicLinkToken(params: {
  email: string;
  communityId: string;
  fullName: string;
  ttlSeconds?: number;
}): string {
  const payload: MagicLinkPayload = {
    purpose: "magic_link",
    email: params.email.trim().toLowerCase(),
    communityId: params.communityId,
    fullName: params.fullName,
    exp: Math.floor(Date.now() / 1000) + (params.ttlSeconds ?? 1800),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${hmacSign(encoded)}`;
}

export function verifyMagicLinkToken(token: string): MagicLinkPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig || !verifySignature(encoded, sig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as MagicLinkPayload;
    if (parsed.purpose !== "magic_link") return null;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookieHeader(header: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!header) return map;
  for (const part of header.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    try {
      map.set(name, decodeURIComponent(rawVal));
    } catch {
      map.set(name, rawVal);
    }
  }
  return map;
}

export async function getActorContext(request?: Request): Promise<ActorContext> {
  const caps = getRuntimeCapabilities();
  const env = getEnv();

  let rawDemoToken: string | undefined;
  let allCookiesForSupabase: Array<{ name: string; value: string }> = [];

  if (request) {
    const cookieMap = parseCookieHeader(request.headers.get("cookie"));
    rawDemoToken = cookieMap.get(DEMO_COOKIE_NAME);
    allCookiesForSupabase = Array.from(cookieMap.entries()).map(([name, value]) => ({
      name,
      value,
    }));
  } else {
    try {
      const store = await cookies();
      rawDemoToken = store.get(DEMO_COOKIE_NAME)?.value;
      allCookiesForSupabase = store.getAll().map((c) => ({ name: c.name, value: c.value }));
    } catch {
      // Hors contexte requête HTTP (ex: build statique / test unitaire)
    }
  }

  // 1. Session Supabase Auth si configurée
  if (
    caps.dbMode === "supabase" &&
    env.NEXT_PUBLIC_SUPABASE_URL &&
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    allCookiesForSupabase.some((c) => c.name.startsWith("sb-"))
  ) {
    try {
      const supabase = createServerClient(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        {
          cookies: {
            getAll() {
              return allCookiesForSupabase;
            },
            setAll() {
              // Lecture seule dans getActorContext
            },
          },
        },
      );
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, full_name, email, community_id")
          .eq("id", user.id)
          .maybeSingle<{
            role: UserRole;
            full_name: string;
            email: string;
            community_id: string | null;
          }>();

        if (profile) {
          return {
            userId: user.id,
            role: profile.role,
            fullName: profile.full_name,
            email: profile.email,
            communityId: profile.community_id,
            isDemo: false,
          };
        }
      }
    } catch {
      // Fallback propre vers session signée / public
    }
  }

  // 2. Cookie signé HMAC (session démo ou lien magique membre)
  const signedActor = verifySessionCookie(rawDemoToken);
  if (signedActor) {
    if (
      !caps.demoModeEnabled &&
      (signedActor.isDemo || signedActor.role === "admin" || signedActor.role === "direction")
    ) {
      // Sécurité : si DEMO_MODE=disabled, refuse les sessions démo et toute élévation admin/direction via cookie local
      return {
        userId: null,
        role: "public",
        fullName: "Visiteur public",
        email: null,
        communityId: null,
        isDemo: false,
      };
    }
    return signedActor;
  }

  // 3. Visiteur public par défaut
  return {
    userId: null,
    role: "public",
    fullName: "Visiteur public",
    email: null,
    communityId: null,
    isDemo: caps.demoModeEnabled,
  };
}

export function getSessionCookieOptions(maxAgeSeconds = 60 * 60 * 8) {
  const env = getEnv();
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: env.NODE_ENV === "production",
    maxAge: maxAgeSeconds,
  };
}
