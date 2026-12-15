import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { QrCheckinClient } from "@/components/events/QrCheckinClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Check-in QR terrain",
  description:
    "Émargement rapide et hors-ligne des participants lors des événements de l'Institut français du Togo.",
};

export default async function CheckinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const actor = await getActorContext();
  const repo = getRepository();

  const event = await repo.getEventByIdOrSlug(actor, token);
  if (!event) {
    notFound();
  }

  const communities = await repo.listCommunities(actor);
  const community = communities.find((c) => c.id === event.communityId) ?? null;

  return (
    <div className="pb-10 pt-2">
      <QrCheckinClient event={event} community={community} />
    </div>
  );
}
