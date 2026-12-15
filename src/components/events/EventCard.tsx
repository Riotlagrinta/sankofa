"use client";

import React from "react";
import Link from "next/link";
import {
  CalendarPlus,
  MapPin,
  Megaphone,
  QrCode,
  UserPlus,
  Users,
} from "lucide-react";
import { fr } from "@/lib/i18n/fr";
import type { Community, EventItem } from "@/types/domain";

function formatEventDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Africa/Lome",
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export interface EventCardProps {
  event: EventItem;
  community?: Community;
  highlighted?: boolean;
  isAdmin: boolean;
  onRegister: (event: EventItem) => void;
  onOpenAnnouncement: (event: EventItem) => void;
}

export function EventCard({
  event,
  community,
  highlighted = false,
  isAdmin,
  onRegister,
  onOpenAnnouncement,
}: EventCardProps) {
  const accentColor = community?.colorHex ?? "var(--accent)";
  const isPlanned = event.status === "planned";

  return (
    <article
      style={{ borderTopColor: accentColor, borderTopWidth: "5px" }}
      className={`flex flex-col justify-between gap-3.5 rounded-[18px] border bg-[var(--card)] p-4.5 transition-colors ${
        highlighted ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/40" : "border-[var(--line)]"
      }`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <time
            dateTime={event.eventDate}
            className="font-display text-xs font-bold"
            style={{ color: accentColor }}
          >
            {formatEventDateTime(event.eventDate)}
          </time>
          <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[0.7rem] font-semibold text-[var(--mute)]">
            {fr.eventFormat[event.eventFormat]}
          </span>
        </div>

        <h3 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
          {event.title}
        </h3>

        <p className="m-0 text-xs font-medium text-[var(--txt)]">
          {community ? (
            <Link
              href={`/communautes/${community.slug}`}
              className="text-[var(--txt)] no-underline hover:text-[var(--accent)] hover:underline"
            >
              {community.name}
            </Link>
          ) : (
            "Institut français du Togo"
          )}{" "}
          · <span className="text-[var(--mute)]">{event.locationName}</span>
        </p>

        {event.description ? (
          <p className="m-0 line-clamp-3 text-xs leading-relaxed text-[var(--mute)]">
            {event.description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--mute)]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{event.neighborhood}</span>
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {event.actualParticipants !== null
                ? `${event.actualParticipants} présent(s)`
                : event.capacity
                  ? `${event.capacity} places`
                  : `${event.expectedParticipants} attendu(s)`}
            </span>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
        {isPlanned ? (
          <button
            type="button"
            onClick={() => onRegister(event)}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>S&apos;inscrire</span>
          </button>
        ) : (
          <span className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--line)] px-2.5 text-xs font-medium text-[var(--mute)]">
            {event.status === "completed" ? "Terminé" : "Annulé"}
          </span>
        )}

        <a
          href={`/api/events/${event.id}/ics`}
          download={`${event.slug}.ics`}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>.ics</span>
        </a>

        {isAdmin ? (
          <>
            <button
              type="button"
              onClick={() => onOpenAnnouncement(event)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3 text-xs font-semibold text-[var(--txt)] hover:border-[var(--accent)]"
            >
              <Megaphone className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Générer annonce</span>
            </button>
            <Link
              href={`/checkin/${event.qrToken}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--palme)]/50 bg-[var(--palme)]/15 px-3 text-xs font-semibold text-[#3DD598] no-underline hover:bg-[var(--palme)]/25"
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Check-in QR</span>
            </Link>
          </>
        ) : null}
      </div>
    </article>
  );
}
