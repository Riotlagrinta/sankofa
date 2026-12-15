"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  Handshake,
  Info,
  Printer,
  Send,
  Sparkles,
} from "lucide-react";
import { SparklineBars } from "@/components/charts/SvgCharts";
import { fr } from "@/lib/i18n/fr";
import type { CommunityPassport as CommunityPassportType } from "@/types/domain";
import { HealthExplainModal } from "./HealthExplainModal";

function formatTimelineDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Africa/Lome",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

const TIMELINE_BADGE: Record<
  CommunityPassportType["timeline"][number]["kind"],
  { label: string; colorClass: string }
> = {
  first_contact: {
    label: "Premier contact",
    colorClass: "border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[#7BA4FF]",
  },
  convention: {
    label: "Convention",
    colorClass: "border-[var(--palme)]/40 bg-[var(--palme)]/15 text-[#3DD598]",
  },
  event: {
    label: "Événement",
    colorClass: "border-white/20 bg-[var(--card)] text-[var(--txt)]",
  },
  report: {
    label: "Compte rendu",
    colorClass: "border-[var(--gold)]/40 bg-[var(--gold)]/15 text-[var(--gold)]",
  },
  inactivity_gap: {
    label: "Période silencieuse",
    colorClass: "border-[var(--orange)]/50 bg-[var(--orange)]/15 text-[#F5B041]",
  },
};

function renderTimelineIcon(
  kind: CommunityPassportType["timeline"][number]["kind"],
) {
  switch (kind) {
    case "first_contact":
      return <Handshake className="h-4 w-4" aria-hidden="true" />;
    case "convention":
      return <FileText className="h-4 w-4" aria-hidden="true" />;
    case "event":
      return <Calendar className="h-4 w-4" aria-hidden="true" />;
    case "report":
      return <Sparkles className="h-4 w-4" aria-hidden="true" />;
    case "inactivity_gap":
      return <AlertTriangle className="h-4 w-4" aria-hidden="true" />;
  }
}

export interface CommunityPassportProps {
  passport: CommunityPassportType;
  sparkline12m: number[];
}

export function CommunityPassport({
  passport,
  sparkline12m,
}: CommunityPassportProps) {
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const { community, events, reports, conventions, timeline } = passport;

  const initials = community.name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const statusBg =
    community.status === "conventioned"
      ? "var(--palme)"
      : community.status === "paused"
        ? "var(--orange)"
        : community.status === "archived"
          ? "var(--mute)"
          : "var(--accent)";

  const summaryThreeSentences =
    community.summaryAi ??
    `${community.name} fédère environ ${community.memberCount} membres dans le domaine « ${community.domainLabel} » à Lomé. ` +
      `La communauté totalise ${events.length} événement(s) recensé(s) avec l'Institut français du Togo et ${reports.length} compte(s) rendu(s) archivé(s). ` +
      `Son score de santé actuel est de ${community.healthScore}/100 (${fr.communityStatus[community.status].toLowerCase()}).`;

  const socialEntries = [
    { key: "website", label: "Site web", url: community.links.website },
    { key: "linkedin", label: "LinkedIn", url: community.links.linkedin },
    { key: "github", label: "GitHub", url: community.links.github },
    { key: "whatsapp", label: "WhatsApp", url: community.links.whatsapp },
    { key: "facebook", label: "Facebook", url: community.links.facebook },
  ].filter((item): item is { key: string; label: string; url: string } =>
    Boolean(item.url),
  );

  return (
    <div className="space-y-6">
      {/* Navigation retour + actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/communautes"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Toutes les communautés</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/contribuer?slug=${community.slug}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
          >
            <Send className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Proposer une mise à jour</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Exporter le passeport (PDF)</span>
          </button>
        </div>
      </div>

      {/* En-tête Passeport */}
      <section className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              aria-hidden="true"
              className="grid h-16 w-16 shrink-0 place-items-center rounded-full font-display text-xl font-extrabold text-white"
              style={{ backgroundColor: community.colorHex }}
            >
              {initials}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 font-display text-2xl font-extrabold text-[var(--txt)] sm:text-3xl">
                  {community.name}
                </h1>
                <span
                  className="rounded-full px-3 py-0.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: statusBg }}
                >
                  {fr.communityStatus[community.status]}
                </span>
              </div>
              <p className="m-0 text-sm text-[var(--mute)]">
                {community.domainLabel} · {community.memberCount} membres déclarés
                {community.firstContactAt
                  ? ` · Partenaire depuis ${formatTimelineDate(`${community.firstContactAt}T09:00:00Z`)}`
                  : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHealthModalOpen(true)}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]/50 px-4 py-2 text-left transition-colors hover:border-[var(--accent)]"
          >
            <div>
              <span className="block text-[0.7rem] text-[var(--mute)]">
                Score de santé
              </span>
              <span
                className={`font-display text-lg font-extrabold tabular-nums ${
                  community.healthScore < 40 ? "text-[#FF6B6B]" : "text-[var(--txt)]"
                }`}
              >
                {community.healthScore} / 100
              </span>
            </div>
            <Info className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 mb-0 max-w-[78ch] text-sm leading-relaxed text-[var(--txt)]">
          {community.description}
        </p>

        {/* Synthèse 3 phrases */}
        <div className="mt-4 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 p-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Synthèse mémorielle (3 phrases)</span>
          </div>
          <p className="m-0 text-sm leading-relaxed text-[var(--txt)]">
            {summaryThreeSentences}
          </p>
        </div>

        {/* Réseaux + Sparkline */}
        <div className="mt-5 grid gap-4 border-t border-[var(--line)] pt-4 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--mute)]">
              Activité des 12 derniers mois
            </span>
            <SparklineBars
              values={sparkline12m}
              color={community.colorHex}
              label={`Activité mensuelle de ${community.name}`}
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--mute)]">
              Réseaux & canaux officiels
            </span>
            {socialEntries.length === 0 ? (
              <p className="m-0 text-xs text-[var(--mute)]">
                Aucun lien externe renseigné pour le moment.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {socialEntries.map((link) => (
                  <a
                    key={link.key}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3 py-1.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
                  >
                    <span>{link.label}</span>
                    <ExternalLink className="h-3 w-3 text-[var(--mute)]" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Conventions (visible uniquement pour staff autorisé si non vide) */}
      {conventions.length > 0 ? (
        <section className="rounded-[20px] border border-[var(--line)] bg-[var(--card)] p-5">
          <h2 className="m-0 mb-3 font-display text-lg font-bold text-[var(--txt)]">
            Conventions IFT associées ({conventions.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {conventions.map((conv) => (
              <div
                key={conv.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 p-3.5 text-xs"
              >
                <p className="m-0 font-display text-sm font-bold text-[var(--txt)]">
                  {conv.title}
                </p>
                <p className="m-0 mt-1 text-[var(--mute)]">
                  Statut : <strong>{fr.conventionStatus[conv.computedStatus]}</strong> ·
                  Échéance : {conv.expiresAt} ({conv.daysRemaining} j)
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Frise chronologique complète */}
      <section className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="m-0 font-display text-xl font-bold text-[var(--txt)]">
              Frise chronologique de la communauté
            </h2>
            <p className="m-0 text-xs text-[var(--mute)]">
              Premier contact, conventions, événements, comptes rendus et périodes silencieuses.
            </p>
          </div>
          <span className="text-xs font-semibold text-[var(--mute)]">
            {timeline.length} jalon(s)
          </span>
        </div>

        {timeline.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--mute)]">
            Aucun jalon chronologique enregistré pour le moment.
          </div>
        ) : (
          <ol className="m-0 list-none space-y-3 border-l-2 border-[var(--line)] pl-5">
            {timeline.map((item) => {
              const meta = TIMELINE_BADGE[item.kind];
              return (
                <li
                  key={item.id}
                  className="print-avoid-break relative rounded-2xl border border-[var(--line)] bg-[var(--bg)]/40 p-4"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-5 -left-[29px] grid h-4 w-4 place-items-center rounded-full border-2 border-[var(--bg)] bg-[var(--accent)]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.72rem] font-semibold ${meta.colorClass}`}
                    >
                      {renderTimelineIcon(item.kind)}
                      <span>{meta.label}</span>
                    </span>
                    <time dateTime={item.date} className="text-xs text-[var(--mute)]">
                      {formatTimelineDate(item.date)}
                    </time>
                  </div>

                  <h3 className="m-0 mt-2 font-display text-base font-bold text-[var(--txt)]">
                    {item.title}
                  </h3>
                  <p className="m-0 mt-1 text-xs leading-relaxed text-[var(--mute)]">
                    {item.detail}
                  </p>
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="no-print mt-2 inline-block text-xs font-semibold text-[var(--accent)] no-underline hover:underline"
                    >
                      Consulter la ressource →
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <HealthExplainModal
        community={healthModalOpen ? community : null}
        onClose={() => setHealthModalOpen(false)}
      />
    </div>
  );
}
