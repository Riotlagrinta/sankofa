import React from "react";
import type { Metadata } from "next";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { ImpactDashboard } from "@/components/impact/ImpactDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Impact & Bilan institutionnel",
  description:
    "Indicateurs d'inclusion jeunesse (15-30 ans), participation féminine, carte thermique des lieux IFT et démographie anonymisée.",
};

export default async function ImpactPage() {
  const actor = await getActorContext();
  const impact = await getRepository().getImpactSummary(actor);

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <h1 className="m-0 font-display text-3xl font-extrabold text-[var(--txt)]">
          Impact &amp; Bilan des communautés
        </h1>
        <p className="m-0 text-sm text-[var(--mute)]">
          Mesurez la portée des partenariats IFT à Lomé avec anonymisation statistique stricte.
        </p>
      </div>

      <ImpactDashboard impact={impact} />
    </div>
  );
}
