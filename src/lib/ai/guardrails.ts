import { AppError } from "@/lib/api-error";
import type { SankofaRepository } from "@/lib/db/repository";
import { fr } from "@/lib/i18n/fr";
import { AIAnswerSchema, CaptureDraftSchema } from "@/lib/schemas/ai";
import { assertPermission, canReadConfidential } from "@/lib/security/rbac";
import type {
  ActorContext,
  AIAnswerResponse,
  AICaptureDraft,
  GroundedSource,
} from "@/types/domain";
import { FallbackAIProvider } from "./fallback-provider";
import { getAIProvider, type AIContextBundle } from "./provider";

export function sanitizeUntrustedNotes(rawNotes: string): string {
  const cleaned = rawNotes
    .replace(/<\/?untrusted_notes>/gi, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
    .trim()
    .slice(0, 12000);

  return `<untrusted_notes>\n${cleaned}\n</untrusted_notes>`;
}

export async function buildScopedAIContext(
  actor: ActorContext,
  repo: SankofaRepository,
): Promise<AIContextBundle> {
  const staff = canReadConfidential(actor);

  const [communities, events, reports, conventions, impact] = await Promise.all([
    repo.listCommunities(actor),
    repo.listEvents(actor),
    repo.listReports(actor),
    // Sécurité critique : les conventions ne sont JAMAIS injectées dans le contexte RAG de public/member
    staff ? repo.listConventions(actor) : Promise.resolve([]),
    repo.getImpactSummary(actor),
  ]);

  const allowedSources = new Map<string, GroundedSource>();

  for (const com of communities) {
    allowedSources.set(com.id, {
      id: com.id,
      entity: "community",
      title: com.name,
      href: `/communautes/${com.slug}`,
      dateLabel: `${com.healthScore}/100`,
    });
  }

  for (const ev of events) {
    allowedSources.set(ev.id, {
      id: ev.id,
      entity: "event",
      title: ev.title,
      href: `/agenda?event=${ev.slug}`,
      dateLabel: ev.eventDate.slice(0, 10),
    });
  }

  for (const rep of reports) {
    const linkedEv = events.find((e) => e.id === rep.eventId);
    allowedSources.set(rep.id, {
      id: rep.id,
      entity: "report",
      title: linkedEv ? `CR : ${linkedEv.title}` : "Compte rendu d'événement",
      href: linkedEv ? `/agenda?event=${linkedEv.slug}` : "/agenda",
      dateLabel: (rep.validatedAt ?? rep.updatedAt).slice(0, 10),
    });
  }

  if (staff) {
    for (const conv of conventions) {
      allowedSources.set(conv.id, {
        id: conv.id,
        entity: "convention",
        title: `Convention : ${conv.communityName ?? conv.title}`,
        href: `/admin?tab=conventions&convention=${conv.id}`,
        dateLabel: conv.expiresAt,
      });
    }
  }

  return {
    actorRole: actor.role,
    canReadConfidential: staff,
    communities,
    events,
    reports,
    conventions,
    impact,
    allowedSources,
  };
}

export function verifyGroundedAnswer(
  candidate: Omit<AIAnswerResponse, "logId">,
  allowedSources: ReadonlyMap<string, GroundedSource>,
): Omit<AIAnswerResponse, "logId"> {
  const validSources: GroundedSource[] = [];
  for (const src of candidate.sources) {
    const registered = allowedSources.get(src.id);
    if (registered && !validSources.some((x) => x.id === registered.id)) {
      validSources.push(registered);
    }
  }

  const validClaims = candidate.claims
    .map((claim) => ({
      statement: claim.statement,
      sourceIds: claim.sourceIds.filter((id) => allowedSources.has(id)),
    }))
    .filter((claim) => claim.sourceIds.length > 0);

  // Si l'IA prétend être ancrée mais qu'aucune source réelle du contexte n'est citée -> refus sécurisé
  if (candidate.grounded && validSources.length === 0) {
    return {
      answer: fr.ai.noData,
      grounded: false,
      suggestedCreateHref: "/admin",
      claims: [],
      sources: [],
      reliability: {
        sourceCount: 0,
        freshnessLabel: candidate.reliability.freshnessLabel,
        provider: candidate.reliability.provider,
      },
    };
  }

  return {
    ...candidate,
    claims: validClaims,
    sources: validSources,
    reliability: {
      ...candidate.reliability,
      sourceCount: validSources.length,
    },
  };
}

export async function orchestrateAIAsk(
  actor: ActorContext,
  repo: SankofaRepository,
  question: string,
): Promise<AIAnswerResponse> {
  const context = await buildScopedAIContext(actor, repo);
  const primary = getAIProvider();
  const fallback = new FallbackAIProvider();

  let rawResult: Omit<AIAnswerResponse, "logId">;
  let modelUsed = primary.modelName;

  // Garde-fou strict : aucune requête public/member portant sur les conventions ne doit être transmise à un LLM
  if (
    !context.canReadConfidential &&
    /convention|échéance.*convention|echeance.*convention|renouvel.*convention/i.test(question)
  ) {
    rawResult = await fallback.ask({ question, context });
    modelUsed = fallback.modelName;
  } else {
    try {
      rawResult = await primary.ask({ question, context });
      if (rawResult.grounded && rawResult.sources.length === 0) {
        console.warn("[ai:ask] repli fallback : aucune source valide citée par", primary.name);
        // Repli vers le moteur déterministe si le LLM n'a pas cité d'ID valide
        rawResult = await fallback.ask({ question, context });
        modelUsed = fallback.modelName;
      }
    } catch (err) {
      console.warn(
        "[ai:ask] repli fallback :",
        err instanceof Error ? err.message : "erreur inconnue",
      );
      rawResult = await fallback.ask({ question, context });
      modelUsed = fallback.modelName;
    }
  }

  const verified = verifyGroundedAnswer(rawResult, context.allowedSources);

  const log = await repo.createAILog(actor, {
    userId: actor.userId,
    role: actor.role,
    action: "ask",
    question,
    answerJson: verified as unknown as Record<string, unknown>,
    sources: verified.sources,
    model: modelUsed,
  });

  const fullResponse: AIAnswerResponse = {
    ...verified,
    logId: log.id,
  };

  return AIAnswerSchema.parse(fullResponse);
}

export async function orchestrateAICapture(
  actor: ActorContext,
  repo: SankofaRepository,
  input: {
    eventId: string;
    notes: string;
    sourceType: "text" | "voice" | "photo";
  },
): Promise<{ draft: AICaptureDraft; model: string; logId: string }> {
  assertPermission(actor, "ai:capture", "la structuration de notes terrain par l'IA");

  const event = await repo.getEventByIdOrSlug(actor, input.eventId);
  if (!event) {
    throw new AppError("NOT_FOUND", "Événement introuvable pour la capture terrain.");
  }

  const communities = await repo.listCommunities(actor);
  const communityName =
    communities.find((c) => c.id === event.communityId)?.name ?? "Communauté IFT";
  const sanitizedNotes = sanitizeUntrustedNotes(input.notes);

  const primary = getAIProvider();
  const fallback = new FallbackAIProvider();

  let draft: AICaptureDraft;
  let modelUsed = primary.modelName;

  try {
    draft = await primary.capture({
      event,
      communityName,
      sanitizedNotes,
      sourceType: input.sourceType,
    });
  } catch {
    draft = await fallback.capture({
      event,
      communityName,
      sanitizedNotes,
      sourceType: input.sourceType,
    });
    modelUsed = fallback.modelName;
  }

  const validatedDraft = CaptureDraftSchema.parse(draft);

  const log = await repo.createAILog(actor, {
    userId: actor.userId,
    role: actor.role,
    action: "capture",
    question: `Capture terrain (${input.sourceType}) : ${event.title}`,
    answerJson: validatedDraft as unknown as Record<string, unknown>,
    sources: [
      {
        id: event.id,
        entity: "event",
        title: event.title,
        href: `/agenda?event=${event.slug}`,
      },
    ],
    model: modelUsed,
  });

  return {
    draft: validatedDraft,
    model: modelUsed,
    logId: log.id,
  };
}
