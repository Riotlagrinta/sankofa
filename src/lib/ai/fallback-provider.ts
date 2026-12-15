import { fuzzyMatchesText } from "@/lib/db/local-repository";
import { fr } from "@/lib/i18n/fr";
import type {
  AIAnswerWithoutLog,
  AIConventionExtractInput,
  AIConventionExtractResult,
  AIImpactSummaryInput,
  AIProvider,
  AIAskInput,
  AICaptureInput,
} from "./provider";
import type { AICaptureDraft, GroundedSource } from "@/types/domain";

function stripWrapperTags(input: string): string {
  return input.replace(/<\/?untrusted_notes>/gi, "").trim();
}

function extractNumberNearKeywords(text: string, patterns: RegExp[]): number | undefined {
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n >= 0 && n <= 5000) return n;
    }
  }
  return undefined;
}

export class FallbackAIProvider implements AIProvider {
  public readonly name = "fallback" as const;
  public readonly modelName = "sankofa-deterministic-v1";

  public async ask({ question, context }: AIAskInput): Promise<AIAnswerWithoutLog> {
    const q = question.toLowerCase();
    const sourcesList: GroundedSource[] = [];
    const addSource = (id: string) => {
      const src = context.allowedSources.get(id);
      if (src && !sourcesList.some((s) => s.id === src.id)) {
        sourcesList.push(src);
      }
    };

    const freshnessLabel = "Données temps réel des archives";

    // 1. Questions sur les conventions (strictement admin / direction)
    if (/convention|expir|renouvel|echeance|échéance/.test(q)) {
      if (!context.canReadConfidential) {
        return {
          answer:
            "L'accès aux conventions partenaires est réservé à l'administration et à la direction de l'IFT. Connectez-vous avec un profil autorisé pour consulter les échéances.",
          grounded: false,
          claims: [],
          sources: [],
          reliability: { sourceCount: 0, freshnessLabel, provider: "fallback" },
        };
      }

      const urgent = context.conventions.filter(
        (c) =>
          c.computedStatus === "expiring_soon" ||
          c.computedStatus === "expired" ||
          c.computedStatus === "negotiating",
      );

      if (urgent.length === 0) {
        context.conventions.slice(0, 3).forEach((c) => addSource(c.id));
        return {
          answer: `Aucune convention n'expire à court terme sur les ${context.conventions.length} convention(s) suivies.`,
          grounded: true,
          claims: [
            {
              statement: `Sur ${context.conventions.length} convention(s), aucune n'est en alerte immédiate.`,
              sourceIds: sourcesList.map((s) => s.id),
            },
          ],
          sources: sourcesList,
          reliability: {
            sourceCount: sourcesList.length,
            freshnessLabel,
            provider: "fallback",
          },
        };
      }

      const parts = urgent.map((c) => {
        addSource(c.id);
        const name = c.communityName ?? c.title;
        if (c.computedStatus === "expired") {
          return `${name} (expirée depuis ${Math.abs(c.daysRemaining)} j, le ${c.expiresAt})`;
        }
        return `${name} (${c.computedStatus === "negotiating" ? "en négociation" : "à renouveler bientôt"}, ${c.daysRemaining} jours restants, le ${c.expiresAt})`;
      });

      return {
        answer: `${urgent.length} convention(s) nécessitent une attention : ${parts.join(" ; ")}.`,
        grounded: true,
        claims: urgent.map((c) => ({
          statement: `${c.communityName ?? c.title} : échéance ${c.expiresAt} (${c.daysRemaining} j).`,
          sourceIds: [c.id],
        })),
        sources: sourcesList,
        reliability: {
          sourceCount: sourcesList.length,
          freshnessLabel,
          provider: "fallback",
        },
      };
    }

    // 2. Comparaison 2025 vs 2026
    if (/2025/.test(q) && /2026/.test(q)) {
      const completed = context.events.filter((e) => e.status === "completed");
      const stats = (year: number) => {
        const list = completed.filter((e) => new Date(e.eventDate).getUTCFullYear() === year);
        list.slice(0, 3).forEach((e) => addSource(e.id));
        return {
          events: list.length,
          participants: list.reduce((s, e) => s + (e.actualParticipants ?? 0), 0),
          youth: list.reduce((s, e) => s + (e.youth1530Count ?? 0), 0),
          women: list.reduce((s, e) => s + (e.womenCount ?? 0), 0),
        };
      };
      const s2025 = stats(2025);
      const s2026 = stats(2026);

      return {
        answer: `Comparaison 2025 vs 2026 : ${s2025.events} événement(s) terminés (${s2025.participants} participants) en 2025 contre ${s2026.events} événement(s) terminés (${s2026.participants} participants, dont ${s2026.youth} jeunes de 15 à 30 ans et ${s2026.women} femmes) en 2026.`,
        grounded: true,
        claims: [
          {
            statement: `2025 : ${s2025.events} événement(s) et ${s2025.participants} participants ; 2026 : ${s2026.events} événement(s) et ${s2026.participants} participants.`,
            sourceIds: sourcesList.map((s) => s.id),
          },
        ],
        sources: sourcesList,
        comparisonChart: {
          title: "Activité comparée 2025 vs 2026",
          series: [
            { label: "Événements", value2025: s2025.events, value2026: s2026.events },
            { label: "Participants", value2025: s2025.participants, value2026: s2026.participants },
            { label: "Jeunes 15-30", value2025: s2025.youth, value2026: s2026.youth },
            { label: "Femmes", value2025: s2025.women, value2026: s2026.women },
          ],
        },
        reliability: {
          sourceCount: sourcesList.length,
          freshnessLabel,
          provider: "fallback",
        },
      };
    }

    // 3. Inclusion / jeunes / participation féminine / femmes
    if (/jeune|femme|féminin|feminin|inclusion|parit|part/.test(q)) {
      const completedWithWomen = context.events
        .filter((e) => e.status === "completed" && e.actualParticipants && e.womenCount !== null)
        .sort((a, b) => {
          const ratioB = (b.womenCount ?? 0) / Math.max(b.actualParticipants ?? 1, 1);
          const ratioA = (a.womenCount ?? 0) / Math.max(a.actualParticipants ?? 1, 1);
          return ratioB - ratioA;
        });

      const topWomenEvent = completedWithWomen[0];
      const topWomenCom = topWomenEvent
        ? context.communities.find((c) => c.id === topWomenEvent.communityId)
        : undefined;
      if (topWomenEvent) addSource(topWomenEvent.id);
      if (topWomenCom) addSource(topWomenCom.id);
      context.events
        .filter((e) => e.status === "completed")
        .slice(0, 2)
        .forEach((e) => addSource(e.id));

      const topText = topWomenEvent
        ? ` En tête pour la participation féminine : ${topWomenCom?.name ?? "une communauté partenaire"} avec « ${topWomenEvent.title} » (${topWomenEvent.womenCount}/${topWomenEvent.actualParticipants} participantes, soit ${Math.round(((topWomenEvent.womenCount ?? 0) / Math.max(topWomenEvent.actualParticipants ?? 1, 1)) * 100)} %).`
        : "";

      return {
        answer: `Sur les ${context.impact.kpi.completedEvents} événements réalisés (${context.impact.kpi.totalParticipants} participants), les jeunes de 15 à 30 ans représentent ${context.impact.kpi.youth1530Pct} % et les femmes ${context.impact.kpi.womenPct} %.${topText}`,
        grounded: sourcesList.length > 0,
        claims: [
          {
            statement: `Part des 15-30 ans : ${context.impact.kpi.youth1530Pct} % ; part féminine : ${context.impact.kpi.womenPct} %.`,
            sourceIds: sourcesList.map((s) => s.id),
          },
        ],
        sources: sourcesList,
        reliability: {
          sourceCount: sourcesList.length,
          freshnessLabel,
          provider: "fallback",
        },
      };
    }

    // 4. Communautés silencieuses / inactives / score
    if (/silenc|inactiv|pause|baisse|faible|sante|santé|relanc/.test(q)) {
      const inactive = context.communities.filter(
        (c) => c.healthScore < 40 || c.status === "paused" || c.healthTrend === "down",
      );
      if (inactive.length > 0) {
        inactive.forEach((c) => addSource(c.id));
        const desc = inactive
          .map((c) => `${c.name} (score ${c.healthScore}/100 — ${c.healthBreakdown.suggestedAction ?? c.status})`)
          .join(" ; ");
        return {
          answer: `${inactive.length} communauté(s) nécessitent une relance prioritaire : ${desc}.`,
          grounded: true,
          claims: inactive.map((c) => ({
            statement: `${c.name} affiche un score de santé de ${c.healthScore}/100.`,
            sourceIds: [c.id],
          })),
          sources: sourcesList,
          reliability: {
            sourceCount: sourcesList.length,
            freshnessLabel,
            provider: "fallback",
          },
        };
      }
    }

    // 5. Ateliers IA / records / hackathon
    if (/record|hackathon|\bia\b|intelligence artificielle/.test(q)) {
      const matchingEvents = context.events.filter((e) =>
        fuzzyMatchesText(`${e.title} ${e.description} ${e.eventFormat}`, question),
      );
      const iaCommunity = context.communities.find((c) => c.domain === "ia");
      if (iaCommunity) addSource(iaCommunity.id);

      const pool = matchingEvents.length > 0
        ? matchingEvents
        : context.events.filter((e) =>
            fuzzyMatchesText(`${e.title} ${e.description}`, "IA"),
          );

      pool.slice(0, 4).forEach((e) => addSource(e.id));
      const completedMatches = pool.filter((e) => e.status === "completed");
      const record = [...completedMatches].sort(
        (a, b) => (b.actualParticipants ?? 0) - (a.actualParticipants ?? 0),
      )[0];

      if (pool.length > 0) {
        const recordNote = record?.actualParticipants
          ? ` Le record de fréquentation revient à « ${record.title} » avec ${record.actualParticipants} participants.`
          : "";
        return {
          answer: `${pool.length} événement(s) correspondent dans les archives (${completedMatches.length} terminé(s)).${recordNote}`,
          grounded: true,
          claims: [
            {
              statement: `${pool.length} événement(s) recensés dans les archives.${recordNote}`,
              sourceIds: sourcesList.map((s) => s.id),
            },
          ],
          sources: sourcesList,
          reliability: {
            sourceCount: sourcesList.length,
            freshnessLabel,
            provider: "fallback",
          },
        };
      }
    }

    // 6. Recherche lexicale tolérante générique
    const matchedComs = context.communities.filter((c) =>
      fuzzyMatchesText(`${c.name} ${c.domainLabel} ${c.description} ${c.tags.join(" ")}`, question),
    );
    const matchedEvents = context.events.filter((e) =>
      fuzzyMatchesText(`${e.title} ${e.description} ${e.locationName} ${e.neighborhood}`, question),
    );
    const matchedReports = context.reports.filter((r) =>
      fuzzyMatchesText(`${r.summary} ${r.lessonsLearned} ${r.highlights.join(" ")}`, question),
    );

    matchedComs.slice(0, 2).forEach((c) => addSource(c.id));
    matchedEvents.slice(0, 3).forEach((e) => addSource(e.id));
    matchedReports.slice(0, 2).forEach((r) => addSource(r.id));

    if (sourcesList.length === 0) {
      return {
        answer: fr.ai.noData,
        grounded: false,
        suggestedCreateHref: "/admin",
        claims: [],
        sources: [],
        reliability: {
          sourceCount: 0,
          freshnessLabel,
          provider: "fallback",
        },
      };
    }

    const snippets: string[] = [];
    if (matchedComs[0]) {
      snippets.push(
        `Communauté ${matchedComs[0].name} (${matchedComs[0].domainLabel}, score ${matchedComs[0].healthScore}/100, ${matchedComs[0].memberCount} membres)`,
      );
    }
    if (matchedEvents[0]) {
      snippets.push(
        `Événement « ${matchedEvents[0].title} » (${matchedEvents[0].locationName}${matchedEvents[0].actualParticipants ? `, ${matchedEvents[0].actualParticipants} présents` : ""})`,
      );
    }
    if (matchedReports[0]) {
      snippets.push(`Extrait de compte rendu : ${matchedReports[0].summary}`);
    }

    return {
      answer: `${snippets.join(" · ")}.`,
      grounded: true,
      claims: [
        {
          statement: snippets.join(" · "),
          sourceIds: sourcesList.map((s) => s.id),
        },
      ],
      sources: sourcesList,
      reliability: {
        sourceCount: sourcesList.length,
        freshnessLabel,
        provider: "fallback",
      },
    };
  }

  public async capture({
    event,
    communityName,
    sanitizedNotes,
  }: AICaptureInput): Promise<AICaptureDraft> {
    const clean = stripWrapperTags(sanitizedNotes);
    const lines = clean
      .split(/\r?\n|[.;]+/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4);

    const actualParticipants = extractNumberNearKeywords(clean, [
      /(\d+)\s*(?:participants?|présents?|presents?|personnes?|auditeurs?)/i,
      /(?:présents?|participants?)\s*[:=-]?\s*(\d+)/i,
    ]);
    const registered = extractNumberNearKeywords(clean, [
      /(\d+)\s*(?:inscrits?|enregistrés?)/i,
      /(?:inscrits?)\s*[:=-]?\s*(\d+)/i,
    ]);
    const youth1530 = extractNumberNearKeywords(clean, [
      /(\d+)\s*(?:jeunes?|15[\s-]*30)/i,
      /(?:jeunes?)\s*[:=-]?\s*(\d+)/i,
    ]);
    const womenCount = extractNumberNearKeywords(clean, [
      /(\d+)\s*(?:femmes?|filles?|participantes?)/i,
      /(?:femmes?|participantes?)\s*[:=-]?\s*(\d+)/i,
    ]);

    const highlights = lines
      .filter((l) => !/probl|diffic|manqu|wifi|retard|panne/i.test(l))
      .slice(0, 3);
    const difficulties = lines
      .filter((l) => /probl|diffic|manqu|wifi|retard|panne|son|chaleur|prise/i.test(l))
      .slice(0, 3);

    const summary =
      lines.slice(0, 2).join(". ") ||
      `Compte rendu de l'événement « ${event.title} » (${communityName}) à ${event.locationName}.`;

    return {
      summary: summary.length >= 10 ? summary : `${summary} — séance tenue avec ${communityName}.`,
      highlights:
        highlights.length > 0
          ? highlights
          : [`Séance animée avec ${communityName} à ${event.locationName}`],
      difficulties,
      recommendations:
        difficulties.length > 0
          ? ["Vérifier la checklist logistique et réseau 30 min avant l'ouverture"]
          : ["Capitaliser sur le format pour la prochaine édition"],
      lessonsLearned:
        lines.find((l) => /leçon|retenir|mieux|prochaine/i.test(l)) ??
        "La préparation anticipée du matériel et du QR check-in fluidifie l'accueil.",
      nextActions: ["Relire et valider les effectifs puis synchroniser vers Notion"],
      detectedMetrics: {
        ...(registered !== undefined ? { registered } : {}),
        ...(actualParticipants !== undefined ? { actualParticipants } : {}),
        ...(youth1530 !== undefined ? { youth1530 } : {}),
        ...(womenCount !== undefined ? { womenCount } : {}),
      },
      confidenceNote:
        "Structuré localement par extraction déterministe. Vérifiez les chiffres détectés avant validation.",
    };
  }

  public async impactSummary({
    periodLabel,
    impact,
  }: AIImpactSummaryInput): Promise<{ summary: string; model: string }> {
    const top = impact.highlights[0];
    const summary =
      `Sur la période ${periodLabel}, l'Institut français du Togo a accompagné ${impact.kpi.activeCommunities} communautés tech actives à Lomé à travers ${impact.kpi.completedEvents} événements réalisés, mobilisant ${impact.kpi.totalParticipants} participants. ` +
      `Les jeunes de 15 à 30 ans représentent ${impact.kpi.youth1530Pct} % des présents et la participation féminine atteint ${impact.kpi.womenPct} %.` +
      (top
        ? ` Temps fort notable : « ${top.title} » avec ${top.communityName} (${top.actualParticipants} participants).`
        : "");
    return { summary, model: this.modelName };
  }

  public async extractConvention({
    rawText,
  }: AIConventionExtractInput): Promise<AIConventionExtractResult> {
    const dates = rawText.match(/\b(20\d{2}-\d{2}-\d{2})\b/g) ?? [];
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    return {
      ...(lines[0] ? { title: lines[0].slice(0, 140) } : {}),
      ...(dates[0] ? { startsAt: dates[0] } : {}),
      ...(dates[1] ? { expiresAt: dates[1] } : {}),
      parties: ["Institut français du Togo", "Communauté partenaire"],
      commitments: lines
        .filter((l) => /engage|mise à disposition|atelier|convention|rapport/i.test(l))
        .slice(0, 4),
      confidenceNote:
        "Extraction heuristique locale des dates et engagements. Relecture humaine obligatoire.",
    };
  }
}
