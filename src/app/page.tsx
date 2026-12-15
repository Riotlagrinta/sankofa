import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CalendarPlus, Users } from "lucide-react";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { fr } from "@/lib/i18n/fr";
import { KpiCounter } from "@/components/charts/SvgCharts";
import { LivingNetworkGraph } from "@/components/graph/LivingNetworkGraph";
import { OpenSearchButton } from "@/components/layout/OpenSearchButton";

export const dynamic = "force-dynamic";

function formatEventDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Africa/Lome",
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatCountdown(eventIso: string, nowMs: number): string | null {
  const eventDate = new Date(eventIso);
  const nowDate = new Date(nowMs);
  if (Number.isNaN(eventDate.getTime())) return null;

  const eventDayUtc = Date.UTC(
    eventDate.getUTCFullYear(),
    eventDate.getUTCMonth(),
    eventDate.getUTCDate(),
  );
  const nowDayUtc = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate(),
  );
  const diffDays = Math.round((eventDayUtc - nowDayUtc) / 86_400_000);
  if (diffDays <= 0) return "Aujourd'hui";
  if (diffDays === 1) return "Demain";
  return `Dans ${diffDays} jours`;
}

export default async function HomePage() {
  const actor = await getActorContext();
  const repo = getRepository();

  const [communities, allEvents, impact] = await Promise.all([
    repo.listCommunities(actor),
    repo.listEvents(actor, { status: "all" }),
    repo.getImpactSummary(actor),
  ]);

  const upcomingEvents = allEvents
    .filter((ev) => ev.status === "planned")
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .slice(0, 6);

  const featuredCommunities = communities.slice(0, 6);
  const referenceNowDate = new Date();
  const referenceNowIso = referenceNowDate.toISOString();
  const referenceNowMs = referenceNowDate.getTime();

  return (
    <div className="space-y-10 pb-8">
      {/* Hero éditorial + Moment signature « Carte vivante » */}
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[0.92fr_1.15fr]">
        <div className="space-y-5">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-[var(--mute)]">
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-[var(--gold)]" />
              <span className="h-2 w-2 rounded-full bg-[var(--palme)]" />
            </span>
            <span>Institut français du Togo · Lomé</span>
          </p>
          <h1 className="font-display text-[clamp(2rem,4.6vw,3.45rem)] font-extrabold tracking-tight text-[var(--txt)]">
            La mémoire vivante des communautés tech de Lomé
          </h1>
          <p className="max-w-[46ch] text-base leading-relaxed text-[var(--mute)] sm:text-[1.06rem]">
            Retrouvez chaque partenaire, chaque événement et chaque convention de
            l&apos;Institut français du Togo, et mesurez ce que cela change pour les
            jeunes.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/agenda"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-[var(--accent-dark)]"
            >
              <span>Explorer l&apos;agenda</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <OpenSearchButton label="Poser une question" />
          </div>
        </div>

        <LivingNetworkGraph
          communities={communities}
          events={allEvents}
          referenceNowIso={referenceNowIso}
        />
      </section>

      {/* Bande des 4 KPIs fidèle à 2.html */}
      <section
        aria-label="Indicateurs clés"
        className="grid grid-cols-2 border-y border-[var(--line)] md:grid-cols-4"
      >
        <div className="border-r border-b border-[var(--line)] p-5 md:border-b-0">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter value={impact.kpi.activeCommunities} label="communautés actives" />
          </b>
          <span className="text-sm text-[var(--mute)]">communautés actives</span>
        </div>

        <div className="border-b border-[var(--line)] p-5 md:border-r md:border-b-0">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter value={impact.kpi.completedEvents} label="événements réalisés" />
          </b>
          <span className="text-sm text-[var(--mute)]">événements réalisés</span>
        </div>

        <div className="border-r border-[var(--line)] p-5">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter value={impact.kpi.totalParticipants} label="participants" />
          </b>
          <span className="text-sm text-[var(--mute)]">participants</span>
        </div>

        <div className="p-5">
          <b className="block font-display text-[clamp(1.9rem,3.6vw,2.7rem)] font-extrabold text-[var(--txt)]">
            <KpiCounter
              value={impact.kpi.youth1530Pct}
              suffix=" %"
              label="de jeunes de 15 à 30 ans"
            />
          </b>
          <span className="text-sm text-[var(--mute)]">de jeunes de 15 à 30 ans</span>
        </div>
      </section>

      {/* Ruban Prochains événements avec .ics + /agenda */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--txt)]">
              Prochains événements
            </h2>
            <p className="m-0 text-sm text-[var(--mute)]">
              Ajoutez un événement à votre agenda en un clic.
            </p>
          </div>
          <Link
            href="/agenda"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent)] no-underline hover:underline"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>Tout l&apos;agenda</span>
          </Link>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] p-8 text-center text-sm text-[var(--mute)]">
            Aucun événement planifié pour le moment.{" "}
            <Link href="/agenda" className="font-semibold text-[var(--accent)] underline">
              Consulter les archives de l&apos;agenda
            </Link>
          </div>
        ) : (
          <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
            {upcomingEvents.map((ev, index) => {
              const community = communities.find((c) => c.id === ev.communityId);
              const accentColor = community?.colorHex ?? "var(--accent)";
              const isFeatured = index === 0;
              const countdownLabel = isFeatured
                ? formatCountdown(ev.eventDate, referenceNowMs)
                : null;

              return (
                <article
                  key={ev.id}
                  style={{ borderTopColor: accentColor, borderTopWidth: "5px" }}
                  className={`sankofa-card flex snap-start flex-col justify-between gap-3 rounded-2xl border p-4 ${
                    isFeatured
                      ? "min-w-[300px] flex-[0_0_310px] border-[var(--card-border-top)] bg-[var(--card-elevated)] sm:min-w-[360px] sm:flex-[0_0_380px] sm:p-5"
                      : "min-w-[265px] flex-[0_0_275px] border-[var(--line)] bg-[var(--card)]"
                  }`}
                >
                  <div className="space-y-2">
                    {isFeatured ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-[var(--gold)] px-2.5 py-0.5 text-[0.72rem] font-bold text-[#0B1F4B]">
                          À la une
                        </span>
                        {countdownLabel ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palme)]/45 bg-[var(--palme)]/15 px-2.5 py-0.5 text-[0.72rem] font-semibold text-[var(--txt)]">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-[var(--palme)]"
                            />
                            {countdownLabel}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    <time
                      dateTime={ev.eventDate}
                      className="block font-display text-xs font-bold"
                      style={{ color: accentColor }}
                    >
                      {formatEventDate(ev.eventDate)}
                    </time>
                    <h3
                      className={`font-display font-bold text-[var(--txt)] ${
                        isFeatured ? "text-lg leading-snug" : "text-base"
                      }`}
                    >
                      {ev.title}
                    </h3>
                    <p className="m-0 text-xs text-[var(--mute)]">
                      {community?.name ?? "IFT Lomé"} · {ev.locationName}
                    </p>
                    {isFeatured && ev.description ? (
                      <p className="m-0 line-clamp-2 text-xs leading-relaxed text-[var(--mute)]">
                        {ev.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`/api/events/${ev.id}/ics`}
                      download={`${ev.slug}.ics`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)] no-underline transition-colors hover:border-[var(--accent)]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ajouter (.ics)</span>
                    </a>
                    <Link
                      href={`/agenda?event=${ev.slug}`}
                      className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-xs font-semibold text-[var(--accent)] no-underline hover:underline"
                    >
                      Détails
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Aperçu communautés */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--txt)]">
              Communautés partenaires
            </h2>
            <p className="m-0 text-sm text-[var(--mute)]">
              Le score de santé reflète la régularité et l&apos;impact des 12 derniers mois.
            </p>
          </div>
          <Link
            href="/communautes"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent)] no-underline hover:underline"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Toutes les communautés ({communities.length})</span>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredCommunities.map((com) => {
            const statusBg =
              com.status === "conventioned"
                ? "var(--palme)"
                : com.status === "paused"
                  ? "var(--orange)"
                  : "var(--accent)";
            const initials = com.name
              .split(" ")
              .map((w) => w[0] ?? "")
              .join("")
              .slice(0, 2)
              .toUpperCase();

            return (
              <article
                key={com.id}
                className="sankofa-card flex flex-col justify-between gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--card)] p-4"
              >
                <div className="flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold text-white"
                    style={{ backgroundColor: com.colorHex }}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-bold text-[var(--txt)]">
                      {com.name}
                    </h3>
                    <p className="m-0 truncate text-xs text-[var(--mute)]">
                      {com.domainLabel}
                    </p>
                  </div>
                  <span
                    className="ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold text-white"
                    style={{ backgroundColor: statusBg }}
                  >
                    {fr.communityStatus[com.status]}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--line)] pt-3 text-xs">
                  <span className="text-[var(--mute)]">Score de santé</span>
                  <span
                    className={`font-display font-bold tabular-nums ${
                      com.healthScore < 40 ? "text-[#FF6B6B]" : "text-[var(--txt)]"
                    }`}
                  >
                    {com.healthScore} / 100{" "}
                    {com.healthTrend === "up"
                      ? "↗"
                      : com.healthTrend === "down"
                        ? "↘"
                        : "→"}
                  </span>
                </div>

                <Link
                  href={`/communautes/${com.slug}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
                >
                  Ouvrir le passeport
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
