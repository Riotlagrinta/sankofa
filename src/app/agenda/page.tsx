import React from "react";
import type { Metadata } from "next";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { AgendaViews } from "@/components/events/AgendaViews";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agenda & Événements",
  description:
    "Calendrier des ateliers, hackathons, panels et ciné-débats des communautés tech à l'Institut français du Togo à Lomé.",
};

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const params = await searchParams;
  const actor = await getActorContext();
  const repo = getRepository();

  const [events, communities] = await Promise.all([
    repo.listEvents(actor, { status: "all" }),
    repo.listCommunities(actor),
  ]);

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <h1 className="m-0 font-display text-3xl font-extrabold text-[var(--txt)]">
          Agenda des communautés
        </h1>
        <p className="m-0 text-sm text-[var(--mute)]">
          Inscrivez-vous en un clic, exportez un rendez-vous (.ics) ou abonnez-vous au flux complet de l&apos;IFT.
        </p>
      </div>

      <AgendaViews
        events={events}
        communities={communities}
        initialEventSlug={params.event}
      />
    </div>
  );
}
