"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { m } from "motion/react";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CalendarPlus,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  Megaphone,
  QrCode,
  Rss,
  UserPlus,
  X,
} from "lucide-react";
import { useSession, useToast } from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";
import type {
  Community,
  CommunityDomain,
  EventItem,
  Registration,
} from "@/types/domain";
import { AnnouncementGeneratorModal } from "./AnnouncementGeneratorModal";
import { EventCard } from "./EventCard";

type AgendaMode = "cards" | "calendar" | "timeline";
type DomainFilter = "all" | CommunityDomain;
type StatusFilter = "all" | "planned" | "completed";

const DOMAIN_OPTIONS: Array<{ value: DomainFilter; label: string }> = [
  { value: "all", label: fr.domains.all },
  { value: "ia", label: fr.domains.ia },
  { value: "web", label: fr.domains.web },
  { value: "design", label: fr.domains.design },
  { value: "cyber", label: fr.domains.cyber },
  { value: "entre", label: fr.domains.entre },
  { value: "impact", label: fr.domains.impact },
];

function formatMonthLabel(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, monthIndex, 1)));
}

function formatDayShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Africa/Lome",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export interface AgendaViewsProps {
  events: EventItem[];
  communities: Community[];
  initialEventSlug?: string;
}

export function AgendaViews({
  events,
  communities,
  initialEventSlug,
}: AgendaViewsProps) {
  const { actor } = useSession();
  const { toast } = useToast();
  const isAdmin = actor.role === "admin";

  const [mode, setMode] = useState<AgendaMode>("cards");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Mois actif pour la vue calendrier mensuel (par défaut mois du prochain événement planifié ou courant)
  const defaultCalendarDate = useMemo(() => {
    const firstPlanned = events.find((e) => e.status === "planned") ?? events[0];
    const d = firstPlanned ? new Date(firstPlanned.eventDate) : new Date();
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  }, [events]);

  const [calYear, setCalYear] = useState(defaultCalendarDate.year);
  const [calMonth, setCalMonth] = useState(defaultCalendarDate.month);

  // Modale d'inscription publique
  const [registerEvent, setRegisterEvent] = useState<EventItem | null>(null);
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regConsent, setRegConsent] = useState(false);
  const [regWebsiteHoneypot, setRegWebsiteHoneypot] = useState("");
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regResult, setRegResult] = useState<Registration | null>(null);

  // Modale générateur d'annonces
  const [announcementEvent, setAnnouncementEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    if (!registerEvent) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRegisterEvent(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [registerEvent]);

  const communityMap = useMemo(
    () => new Map(communities.map((c) => [c.id, c])),
    [communities],
  );

  const filteredEvents = useMemo(() => {
    return events
      .filter((ev) => {
        if (statusFilter !== "all" && ev.status !== statusFilter) return false;
        if (domainFilter !== "all") {
          const com = communityMap.get(ev.communityId);
          if (!com || com.domain !== domainFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === "planned" && b.status !== "planned") return -1;
        if (a.status !== "planned" && b.status === "planned") return 1;
        return a.status === "planned"
          ? a.eventDate.localeCompare(b.eventDate)
          : b.eventDate.localeCompare(a.eventDate);
      });
  }, [communityMap, domainFilter, events, statusFilter]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(calYear, calMonth, 1));
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    // Lundi = 0 ... Dimanche = 6
    const startOffset = (firstDay.getUTCDay() + 6) % 7;
    const cells: Array<{ day: number | null; items: EventItem[] }> = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ day: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const items = filteredEvents.filter((ev) => {
        const dt = new Date(ev.eventDate);
        return (
          dt.getUTCFullYear() === calYear &&
          dt.getUTCMonth() === calMonth &&
          dt.getUTCDate() === d
        );
      });
      cells.push({ day: d, items });
    }
    return cells;
  }, [calMonth, calYear, filteredEvents]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(dt.getUTCFullYear());
    setCalMonth(dt.getUTCMonth());
  };

  const openRegistrationModal = (ev: EventItem) => {
    setRegisterEvent(ev);
    setRegName("");
    setRegEmail("");
    setRegConsent(false);
    setRegWebsiteHoneypot("");
    setRegError(null);
    setRegResult(null);
  };

  const submitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerEvent || regSubmitting) return;
    if (!regConsent) {
      setRegError(
        "Veuillez accepter le traitement de vos coordonnées pour finaliser l'inscription.",
      );
      return;
    }
    setRegError(null);
    setRegSubmitting(true);

    try {
      const res = await fetch(
        `/api/events/${encodeURIComponent(registerEvent.id)}/register`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: regName.trim(),
            email: regEmail.trim(),
            consentAccepted: regConsent,
            website: regWebsiteHoneypot,
          }),
        },
      );
      const data = (await res.json().catch(() => null)) as {
        registration?: Registration;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.registration) {
        setRegError(
          data?.error?.message ?? "Impossible de finaliser l'inscription pour le moment.",
        );
        return;
      }

      setRegResult(data.registration);
      toast(
        data.registration.status === "waitlist"
          ? "Inscription placée sur liste d'attente."
          : "Inscription confirmée !",
      );
    } catch {
      setRegError("Connexion réseau indisponible.");
    } finally {
      setRegSubmitting(false);
    }
  };

  const icalFeedHref =
    domainFilter === "all"
      ? "/api/events/ical"
      : `/api/events/ical?domain=${encodeURIComponent(domainFilter)}`;

  return (
    <div className="space-y-6">
      {/* Barre d'outils : vues, statut, abonnement iCal */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-full border border-[var(--line)] bg-[var(--card)] p-1"
          role="group"
          aria-label="Mode d'affichage de l'agenda"
        >
          {(
            [
              { id: "cards", label: "Cartes", Icon: LayoutGrid },
              { id: "calendar", label: "Calendrier mensuel", Icon: CalendarIcon },
              { id: "timeline", label: "Chronologie", Icon: List },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                aria-pressed={active}
                className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border-0 px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border border-[var(--line)] bg-[var(--card)] p-1"
            role="group"
            aria-label="Filtrer par statut"
          >
            {(
              [
                { value: "all", label: "Tous" },
                { value: "planned", label: "À venir" },
                { value: "completed", label: "Passés" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                aria-pressed={statusFilter === opt.value}
                className={`min-h-[36px] cursor-pointer rounded-full border-0 px-3 text-xs font-semibold transition-colors ${
                  statusFilter === opt.value
                    ? "bg-[var(--accent)] text-white"
                    : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <a
            href={icalFeedHref}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
          >
            <Rss className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Flux iCal (.ics)</span>
          </a>
        </div>
      </div>

      {/* Filtres domaines */}
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filtrer l'agenda par domaine"
      >
        {DOMAIN_OPTIONS.map((opt) => {
          const active = domainFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDomainFilter(opt.value)}
              aria-pressed={active}
              className={`min-h-[38px] cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--line)] bg-transparent text-[var(--mute)] hover:border-[var(--accent)] hover:text-[var(--txt)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* État vide */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] p-8 text-center">
          <p className="m-0 font-display text-base font-bold text-[var(--txt)]">
            Aucun événement pour ce filtre
          </p>
          <p className="m-0 mt-1 text-sm text-[var(--mute)]">
            Changez de domaine ou affichez tous les statuts pour retrouver les archives.
          </p>
          <button
            type="button"
            onClick={() => {
              setDomainFilter("all");
              setStatusFilter("all");
            }}
            className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : null}

      {/* Vue Cartes */}
      {filteredEvents.length > 0 && mode === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              community={communityMap.get(ev.communityId)}
              highlighted={Boolean(initialEventSlug && ev.slug === initialEventSlug)}
              isAdmin={isAdmin}
              onRegister={openRegistrationModal}
              onOpenAnnouncement={setAnnouncementEvent}
            />
          ))}
        </div>
      ) : null}

      {/* Vue Calendrier mensuel */}
      {filteredEvents.length > 0 && mode === "calendar" ? (
        <section className="space-y-4 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-display text-lg font-bold capitalize text-[var(--txt)]">
              {formatMonthLabel(calYear, calMonth)}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="min-h-[40px] cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3 text-xs font-semibold text-[var(--txt)] hover:border-[var(--accent)]"
              >
                ← Mois précédent
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="min-h-[40px] cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3 text-xs font-semibold text-[var(--txt)] hover:border-[var(--accent)]"
              >
                Mois suivant →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[0.7rem] font-semibold text-[var(--mute)]">
            {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
            {calendarCells.map((cell, idx) => (
              <div
                key={idx}
                className={`min-h-[96px] rounded-xl border p-2 ${
                  cell.day === null
                    ? "hidden border-transparent sm:block"
                    : "border-[var(--line)] bg-[var(--bg)]/40"
                }`}
              >
                {cell.day !== null ? (
                  <>
                    <div className="mb-1 text-xs font-bold tabular-nums text-[var(--mute)]">
                      {cell.day}
                    </div>
                    <div className="space-y-1">
                      {cell.items.map((ev) => {
                        const com = communityMap.get(ev.communityId);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() =>
                              ev.status === "planned"
                                ? openRegistrationModal(ev)
                                : isAdmin
                                  ? setAnnouncementEvent(ev)
                                  : undefined
                            }
                            style={{ borderLeftColor: com?.colorHex ?? "var(--accent)" }}
                            className="block w-full cursor-pointer rounded-md border border-[var(--line)] border-l-4 bg-[var(--card)] px-1.5 py-1 text-left text-[0.7rem] font-semibold text-[var(--txt)] hover:border-[var(--accent)]"
                          >
                            <span className="line-clamp-2">{ev.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Vue Chronologie */}
      {filteredEvents.length > 0 && mode === "timeline" ? (
        <ol className="m-0 list-none space-y-3 border-l-2 border-[var(--line)] pl-5">
          {filteredEvents.map((ev) => {
            const com = communityMap.get(ev.communityId);
            const color = com?.colorHex ?? "var(--accent)";
            return (
              <li
                key={ev.id}
                className="relative rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-5 -left-[29px] h-4 w-4 rounded-full border-2 border-[var(--bg)]"
                  style={{ backgroundColor: color }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold" style={{ color }}>
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <time dateTime={ev.eventDate}>{formatDayShort(ev.eventDate)}</time>
                  </div>
                  <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[0.7rem] text-[var(--mute)]">
                    {ev.status === "planned" ? "À venir" : "Terminé"} · {fr.eventFormat[ev.eventFormat]}
                  </span>
                </div>

                <h3 className="m-0 mt-1.5 font-display text-base font-bold text-[var(--txt)]">
                  {ev.title}
                </h3>
                <p className="m-0 mt-1 text-xs text-[var(--mute)]">
                  {com?.name ?? "IFT Lomé"} · {ev.locationName} ({ev.neighborhood})
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {ev.status === "planned" ? (
                    <button
                      type="button"
                      onClick={() => openRegistrationModal(ev)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-white"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>S&apos;inscrire</span>
                    </button>
                  ) : null}
                  <a
                    href={`/api/events/${ev.id}/ics`}
                    download={`${ev.slug}.ics`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)] no-underline"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>.ics</span>
                  </a>
                  {isAdmin ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setAnnouncementEvent(ev)}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)]"
                      >
                        <Megaphone className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>Générer annonce</span>
                      </button>
                      <Link
                        href={`/checkin/${ev.qrToken}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--palme)]/50 px-3 text-xs font-semibold text-[#3DD598] no-underline"
                      >
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Check-in QR</span>
                      </Link>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}

      {/* Modale d'inscription publique avec honeypot invisible */}
      {registerEvent ? (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRegisterEvent(null);
          }}
        >
          <m.div
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={`Inscription à ${registerEvent.title}`}
            className="w-full max-w-[480px] rounded-[20px] border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="m-0 font-display text-lg font-bold text-white">
                  Inscription · {registerEvent.title}
                </h2>
                <p className="m-0 mt-1 text-xs text-[#AEBBDD]">
                  {formatDayShort(registerEvent.eventDate)} · {registerEvent.locationName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRegisterEvent(null)}
                aria-label="Fermer la fenêtre d'inscription"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {regResult ? (
              <div className="space-y-4">
                <div
                  className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
                    regResult.status === "waitlist"
                      ? "border-[var(--orange)]/50 bg-[var(--orange)]/15 text-[#FDE68A]"
                      : "border-[var(--palme)]/50 bg-[var(--palme)]/15 text-[#6EE7B7]"
                  }`}
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <strong className="block">
                      {regResult.status === "waitlist"
                        ? "Vous êtes sur liste d'attente"
                        : "Place confirmée !"}
                    </strong>
                    <span className="text-xs opacity-90">
                      {regResult.status === "waitlist"
                        ? "La capacité maximale est atteinte ; vous serez notifié(e) si une place se libère."
                        : `Merci ${regResult.fullName}. Ajoutez cet événement à votre agenda ci-dessous.`}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/events/${registerEvent.id}/ics`}
                    download={`${registerEvent.slug}.ics`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white no-underline"
                  >
                    <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Télécharger .ics</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setRegisterEvent(null)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void submitRegistration(e)} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-white">
                    Nom complet
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    minLength={2}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Ex. Ama Mensah"
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white placeholder:text-[#AEBBDD]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-white">
                    Adresse courriel
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="ama@exemple.tg"
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white placeholder:text-[#AEBBDD]"
                  />
                </div>

                {/* Champ honeypot anti-robot invisible */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                >
                  <label htmlFor="reg-website">Site web</label>
                  <input
                    id="reg-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={regWebsiteHoneypot}
                    onChange={(e) => setRegWebsiteHoneypot(e.target.value)}
                  />
                </div>

                <div className="flex min-h-[44px] items-start gap-2.5 rounded-xl border border-white/15 bg-white/5 p-3 text-xs leading-relaxed text-[#D8E5FF]">
                  <input
                    id="reg-consent"
                    type="checkbox"
                    required
                    checked={regConsent}
                    onChange={(e) => setRegConsent(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-[var(--accent)]"
                  />
                  <label htmlFor="reg-consent" className="cursor-pointer">
                    J&apos;accepte que mes coordonnées (nom et courriel) soient utilisées
                    uniquement pour gérer ma participation à cet événement, conformément au
                    RGPD et à la loi togolaise n° 2019-014.{" "}
                    <Link
                      href="/confidentialite"
                      className="font-semibold text-[#9DBBFF] underline hover:text-white"
                    >
                      En savoir plus
                    </Link>
                  </label>
                </div>

                {regError ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/20 p-3 text-xs text-[#FCA5A5]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{regError}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={regSubmitting}
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {regSubmitting ? "Inscription en cours..." : "Confirmer mon inscription"}
                  </span>
                </button>
              </form>
            )}
          </m.div>
        </div>
      ) : null}

      <AnnouncementGeneratorModal
        event={announcementEvent}
        onClose={() => setAnnouncementEvent(null)}
      />
    </div>
  );
}
