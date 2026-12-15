import React from "react";
import type { Metadata } from "next";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { fr } from "@/lib/i18n/fr";
import { getNotionDashboardState } from "@/lib/notion/sync-service";
import { detectForgets } from "@/lib/services/forget-detector";
import {
  AdminDashboard,
  AdminRestrictedView,
} from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Espace administrateur",
  description:
    "Pilotage des communautés, capture terrain 2 minutes, conventions IFT, miroir Notion et audit.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ newEvent?: string }>;
}) {
  const params = await searchParams;
  const actor = await getActorContext();

  if (actor.role !== "admin" && actor.role !== "direction") {
    return (
      <div className="py-8">
        <AdminRestrictedView currentRoleLabel={fr.roles[actor.role]} />
      </div>
    );
  }

  const repo = getRepository();

  const [
    notifications,
    forgets,
    events,
    communities,
    reports,
    conventions,
    impact,
    notionDashboard,
    auditPage,
    adminSettings,
    proposals,
  ] = await Promise.all([
    repo.listNotifications(actor),
    detectForgets(actor, repo),
    repo.listEvents(actor, { status: "all" }),
    repo.listCommunities(actor),
    repo.listReports(actor),
    repo.listConventions(actor),
    repo.getImpactSummary(actor),
    getNotionDashboardState(actor, repo),
    repo.listAuditLogs(actor, 25, 0),
    repo.getAdminSettings(actor),
    repo.listProposals(actor),
  ]);

  return (
    <AdminDashboard
      initialNotifications={notifications}
      initialForgets={forgets}
      initialEvents={events}
      communities={communities}
      initialReports={reports}
      initialConventions={conventions}
      impact={impact}
      notionDashboard={notionDashboard}
      initialAuditLogs={auditPage.items}
      auditTotal={auditPage.total}
      initialSettings={adminSettings.settings}
      initialGoals={adminSettings.goals}
      initialProposals={proposals}
      openNewEventInitially={params.newEvent === "1"}
    />
  );
}
