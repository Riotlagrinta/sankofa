import type { SankofaRepository } from "@/lib/db/repository";
import { canReadConfidential } from "@/lib/security/rbac";
import type { ActorContext, ForgetAlertItem, NotificationSeverity } from "@/types/domain";

const SEVERITY_RANK: Record<NotificationSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

export async function detectForgets(
  actor: ActorContext,
  repo: SankofaRepository,
): Promise<ForgetAlertItem[]> {
  const now = new Date();
  const nowMs = now.getTime();
  const staff = canReadConfidential(actor);

  const [communities, events, reports, conventions] = await Promise.all([
    repo.listCommunities(actor),
    repo.listEvents(actor),
    repo.listReports(actor),
    staff ? repo.listConventions(actor) : Promise.resolve([]),
  ]);

  const comMap = new Map(communities.map((c) => [c.id, c]));
  const reportByEventId = new Map(reports.map((r) => [r.eventId, r]));
  const alerts: ForgetAlertItem[] = [];

  // 1. Conventions (staff uniquement : admin & direction)
  if (staff) {
    for (const conv of conventions) {
      if (conv.computedStatus === "archived") continue;

      if (conv.computedStatus === "expired") {
        alerts.push({
          id: `forget-conv-exp-${conv.id}`,
          type: "convention_expired",
          severity: "critical",
          title: `Convention expirée : ${conv.communityName ?? conv.title}`,
          subtitle: `Expirée depuis ${Math.abs(conv.daysRemaining)} jour(s) (${conv.expiresAt}).`,
          entity: "convention",
          entityId: conv.id,
          actionLabel: "Relancer le responsable",
          actionHref: `/admin?tab=conventions&convention=${conv.id}`,
          dueAt: `${conv.expiresAt}T18:00:00.000Z`,
        });
      } else if (
        conv.computedStatus === "expiring_soon" ||
        (conv.daysRemaining >= 0 && conv.daysRemaining <= 60)
      ) {
        const isUrgent = conv.daysRemaining <= 15;
        alerts.push({
          id: `forget-conv-soon-${conv.id}`,
          type: "convention_expiring",
          severity: isUrgent ? "critical" : "warning",
          title: `Convention ${conv.communityName ?? conv.title}`,
          subtitle: `Expire dans ${conv.daysRemaining} jour(s) (${conv.expiresAt}).`,
          entity: "convention",
          entityId: conv.id,
          actionLabel: "Préparer la relance",
          actionHref: `/admin?tab=conventions&convention=${conv.id}`,
          dueAt: `${conv.expiresAt}T18:00:00.000Z`,
        });
      }

      if (!conv.documentPath) {
        alerts.push({
          id: `forget-conv-pdf-${conv.id}`,
          type: "convention_missing_pdf",
          severity: "warning",
          title: `PDF manquant : ${conv.communityName ?? conv.title}`,
          subtitle: "Aucun document PDF signé n'est joint à cette convention.",
          entity: "convention",
          entityId: conv.id,
          actionLabel: "Joindre le PDF",
          actionHref: `/admin?tab=conventions&convention=${conv.id}`,
          dueAt: null,
        });
      }
    }
  }

  // 2. Communautés silencieuses ou sans contact joignable
  for (const com of communities) {
    if (com.status === "archived") continue;

    if (com.healthScore < 40 || com.status === "paused") {
      alerts.push({
        id: `forget-com-inactive-${com.id}`,
        type: "community_inactive",
        severity: "critical",
        title: `${com.name} est silencieuse`,
        subtitle: `Score de santé ${com.healthScore}/100 — ${com.healthBreakdown.suggestedAction ?? "relance recommandée."}`,
        entity: "community",
        entityId: com.id,
        actionLabel: "Contacter le responsable",
        actionHref: `/communautes/${com.slug}`,
        dueAt: null,
      });
    }

    if (!com.contactEmail && !com.contactPhone) {
      alerts.push({
        id: `forget-com-contact-${com.id}`,
        type: "community_missing_contact",
        severity: "warning",
        title: `Contact manquant : ${com.name}`,
        subtitle: "Aucun courriel ni numéro de téléphone renseigné pour cette communauté.",
        entity: "community",
        entityId: com.id,
        actionLabel: "Compléter la fiche",
        actionHref: `/communautes/${com.slug}`,
        dueAt: null,
      });
    }
  }

  // 3. Événements (CR manquants, effectifs incomplets, date passée non clôturée, erreur Notion)
  for (const ev of events) {
    if (ev.status === "cancelled") continue;
    const evTime = new Date(ev.eventDate).getTime();
    const comName = comMap.get(ev.communityId)?.name ?? "IFT";

    if (ev.status === "planned" && evTime < nowMs) {
      alerts.push({
        id: `forget-ev-past-${ev.id}`,
        type: "past_event_planned",
        severity: "warning",
        title: `Événement passé non clôturé : ${ev.title}`,
        subtitle: `Date passée (${ev.eventDate.slice(0, 10)}) toujours au statut « planifié ».`,
        entity: "event",
        entityId: ev.id,
        actionLabel: "Marquer terminé",
        actionHref: `/admin?tab=events&event=${ev.id}`,
        dueAt: ev.eventDate,
      });
    }

    if (ev.status === "completed") {
      const report = reportByEventId.get(ev.id);
      if (!report) {
        alerts.push({
          id: `forget-ev-report-${ev.id}`,
          type: "missing_report",
          severity: "warning",
          title: `Compte rendu manquant : ${ev.title}`,
          subtitle: `${comName} · ${ev.locationName} (${ev.eventDate.slice(0, 10)}).`,
          entity: "event",
          entityId: ev.id,
          actionLabel: "Rédiger avec l'IA",
          actionHref: `/admin?tab=capture&event=${ev.id}`,
          dueAt: ev.eventDate,
        });
      }

      if (
        ev.actualParticipants === null ||
        ev.youth1530Count === null ||
        ev.womenCount === null
      ) {
        alerts.push({
          id: `forget-ev-att-${ev.id}`,
          type: "missing_attendance",
          severity: "warning",
          title: `Effectifs incomplets : ${ev.title}`,
          subtitle: `Renseignez présents, jeunes 15-30 ans et femmes pour ${comName}.`,
          entity: "event",
          entityId: ev.id,
          actionLabel: "Saisir les effectifs",
          actionHref: `/admin?tab=events&event=${ev.id}`,
          dueAt: ev.eventDate,
        });
      }
    }

    if (staff && (ev.syncStatus === "error" || ev.syncStatus === "conflict")) {
      alerts.push({
        id: `forget-ev-notion-${ev.id}`,
        type: "notion_sync_error",
        severity: ev.syncStatus === "conflict" ? "critical" : "warning",
        title: `Synchronisation Notion à résoudre : ${ev.title}`,
        subtitle: "Divergence détectée entre le portail IFT et la base Notion.",
        entity: "event",
        entityId: ev.id,
        actionLabel: "Résoudre le conflit",
        actionHref: `/admin?tab=notion&event=${ev.id}`,
        dueAt: ev.updatedAt,
      });
    }
  }

  return alerts.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
