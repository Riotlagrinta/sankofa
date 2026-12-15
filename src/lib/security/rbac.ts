import { AppError } from "@/lib/api-error";
import type { ActorContext, Community, UserRole } from "@/types/domain";

export type Permission =
  | "public:read"
  | "communities:write"
  | "proposals:create"
  | "proposals:review"
  | "events:write"
  | "reports:write"
  | "reports:validate"
  | "conventions:read"
  | "conventions:write"
  | "participants:read"
  | "checkins:read_raw"
  | "notion:read"
  | "notion:sync"
  | "audit:read"
  | "settings:read"
  | "settings:write"
  | "ai:capture"
  | "ai:impact_summary"
  | "notifications:read";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  admin: new Set<Permission>([
    "public:read",
    "communities:write",
    "proposals:create",
    "proposals:review",
    "events:write",
    "reports:write",
    "reports:validate",
    "conventions:read",
    "conventions:write",
    "participants:read",
    "checkins:read_raw",
    "notion:read",
    "notion:sync",
    "audit:read",
    "settings:read",
    "settings:write",
    "ai:capture",
    "ai:impact_summary",
    "notifications:read",
  ]),
  direction: new Set<Permission>([
    "public:read",
    "conventions:read",
    "checkins:read_raw",
    "notion:read",
    "audit:read",
    "settings:read",
    "ai:impact_summary",
    "notifications:read",
  ]),
  member: new Set<Permission>([
    "public:read",
    "proposals:create",
    "notifications:read",
  ]),
  public: new Set<Permission>(["public:read"]),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function canReadConfidential(actor: Pick<ActorContext, "role">): boolean {
  return actor.role === "admin" || actor.role === "direction";
}

export function assertRole(
  actor: ActorContext,
  allowedRoles: readonly UserRole[],
  actionLabel = "cette ressource",
  publicCode: "FORBIDDEN" | "UNAUTHORIZED" = "FORBIDDEN",
): void {
  if (allowedRoles.includes(actor.role)) {
    return;
  }

  if (actor.role === "public" && publicCode === "UNAUTHORIZED") {
    throw new AppError(
      "UNAUTHORIZED",
      `Authentification requise pour accéder à ${actionLabel}.`,
    );
  }

  throw new AppError(
    "FORBIDDEN",
    `Votre profil (${actor.role}) n'est pas autorisé à accéder à ${actionLabel}.`,
  );
}

export function assertPermission(
  actor: ActorContext,
  permission: Permission,
  actionLabel = "cette action",
  publicCode: "FORBIDDEN" | "UNAUTHORIZED" = "FORBIDDEN",
): void {
  if (hasPermission(actor.role, permission)) {
    return;
  }

  if (actor.role === "public" && publicCode === "UNAUTHORIZED") {
    throw new AppError(
      "UNAUTHORIZED",
      `Authentification requise pour ${actionLabel}.`,
    );
  }

  throw new AppError(
    "FORBIDDEN",
    `Droits insuffisants pour ${actionLabel}.`,
  );
}

export function assertCanProposeForCommunity(
  actor: ActorContext,
  communityId: string,
): void {
  if (actor.role === "admin") {
    return;
  }
  if (actor.role === "member" && actor.communityId === communityId) {
    return;
  }
  if (actor.role === "public") {
    throw new AppError(
      "UNAUTHORIZED",
      "Un lien magique de responsable est requis pour proposer une modification.",
    );
  }
  throw new AppError(
    "FORBIDDEN",
    "Vous ne pouvez soumettre des propositions que pour votre propre communauté.",
  );
}

/**
 * Masque les champs sensibles (PII contacts et actions liées aux conventions confidentielles)
 * lorsque le profil appelant n'est pas habilité (public / member).
 */
export function sanitizeCommunityForActor(
  community: Community,
  actor: Pick<ActorContext, "role">,
): Community {
  if (canReadConfidential(actor)) {
    return { ...community };
  }
  const rawAction = community.healthBreakdown.suggestedAction;
  const safeSuggestedAction =
    rawAction && /convention/i.test(rawAction) ? null : rawAction;
  const safeSummaryAi =
    community.summaryAi && /convention/i.test(community.summaryAi)
      ? null
      : community.summaryAi;

  return {
    ...community,
    summaryAi: safeSummaryAi,
    contactName: null,
    contactEmail: null,
    contactPhone: null,
    preferredChannel: null,
    notionPageId: null,
    healthBreakdown: {
      ...community.healthBreakdown,
      suggestedAction: safeSuggestedAction,
    },
  };
}
