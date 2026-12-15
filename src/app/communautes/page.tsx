import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Send } from "lucide-react";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { CommunitiesDirectoryClient } from "@/components/communities/CommunitiesDirectoryClient";
import { buildCommunitySparkline12m } from "@/components/communities/community-helpers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Communautés partenaires",
  description:
    "Annuaire vivant des communautés tech partenaires de l'Institut français du Togo à Lomé, scores de santé et passeports historiques.",
};

export default async function CommunitiesPage() {
  const actor = await getActorContext();
  const repo = getRepository();

  const [communities, events] = await Promise.all([
    repo.listCommunities(actor),
    repo.listEvents(actor, { status: "all" }),
  ]);

  const sparklinesByCommunityId: Record<string, number[]> = {};
  for (const com of communities) {
    sparklinesByCommunityId[com.id] = buildCommunitySparkline12m(com, events);
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="m-0 font-display text-3xl font-extrabold text-[var(--txt)]">
            Communautés partenaires
          </h1>
          <p className="m-0 text-sm text-[var(--mute)]">
            Le score de santé résume la régularité, la participation et les conventions des 12 derniers mois.
          </p>
        </div>

        <Link
          href="/contribuer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
        >
          <Send className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span>Espace membre · Contribuer</span>
        </Link>
      </div>

      <CommunitiesDirectoryClient
        communities={communities}
        sparklinesByCommunityId={sparklinesByCommunityId}
      />
    </div>
  );
}
