import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { CommunityPassport } from "@/components/communities/CommunityPassport";
import {
  buildCommunitySparkline12m,
  enrichPassportWithInactivityGaps,
} from "@/components/communities/community-helpers";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const actor = await getActorContext();
  const community = await getRepository().getCommunityBySlug(actor, slug);

  if (!community) {
    return {
      title: "Communauté introuvable",
      description: "Cette fiche communautaire n'est pas disponible.",
    };
  }

  const title = `${community.name} · Passeport communautaire`;
  const description =
    community.summaryAi ??
    `${community.name} (${community.domainLabel}) — ${community.memberCount} membres, score de santé ${community.healthScore}/100 au sein du réseau IFT Lomé.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      locale: "fr_TG",
      siteName: "Sankofa · Institut français du Togo",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function CommunityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const actor = await getActorContext();
  const repo = getRepository();

  const passport = await repo.getCommunityPassport(actor, slug);
  if (!passport) {
    notFound();
  }

  const enriched = enrichPassportWithInactivityGaps(passport);
  const sparkline = buildCommunitySparkline12m(enriched.community, enriched.events);

  return (
    <div className="pb-10">
      <CommunityPassport passport={enriched} sparkline12m={sparkline} />
    </div>
  );
}
