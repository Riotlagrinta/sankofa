import React from "react";
import type { Metadata } from "next";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { ContributePortalClient } from "@/components/communities/ContributePortalClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Espace membre · Contribuer",
  description:
    "Espace de contribution des responsables de communautés tech de Lomé (lien magique, proposition d'événements et mises à jour).",
};

export default async function ContributePage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; token?: string; connected?: string }>;
}) {
  const params = await searchParams;
  const actor = await getActorContext();
  const communities = await getRepository().listCommunities(actor);

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <h1 className="m-0 font-display text-3xl font-extrabold text-[var(--txt)]">
          Espace Membre · Contribuer
        </h1>
        <p className="m-0 text-sm text-[var(--mute)]">
          Proposez une mise à jour de votre fiche, un prochain événement ou des photos
          validées par consentement.
        </p>
      </div>

      <ContributePortalClient
        communities={communities}
        initialSlug={params.slug}
        tokenFromUrl={params.token}
        connectedFromUrl={params.connected === "1"}
      />
    </div>
  );
}
