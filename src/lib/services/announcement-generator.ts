import { getEnv } from "@/lib/env";
import type { Community, EventItem } from "@/types/domain";

export type AnnouncementTone = "institutional" | "youth" | "enthusiastic";
export type AnnouncementLength = "short" | "medium" | "long";

export interface AnnouncementBundle {
  whatsapp: string;
  social: string;
  emailSubject: string;
  emailBody: string;
  posterData: {
    title: string;
    communityName: string;
    domainLabel: string;
    dateFormatted: string;
    locationName: string;
    neighborhood: string;
    registrationLink: string;
    qrCheckinLink: string;
    colorHex: string;
  };
}

function formatFrenchDateLome(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Africa/Lome",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export function generateAnnouncements(
  event: EventItem,
  community: Community,
  options: { tone: AnnouncementTone; length: AnnouncementLength },
): AnnouncementBundle {
  const siteUrl = getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const eventUrl = `${siteUrl}/agenda?event=${event.slug}`;
  const checkinUrl = `${siteUrl}/checkin/${event.qrToken}`;
  const dateLabel = formatFrenchDateLome(event.eventDate);

  const introByTone: Record<AnnouncementTone, string> = {
    institutional: `L'Institut français du Togo et ${community.name} ont le plaisir de vous convier à :`,
    youth: `Rendez-vous tech à Lomé avec ${community.name} !`,
    enthusiastic: `Ne manquez pas ce grand rendez-vous avec ${community.name} à l'IFT !`,
  };

  const ctaByTone: Record<AnnouncementTone, string> = {
    institutional: "Inscription gratuite et programme complet :",
    youth: "Réserve ta place en 10 secondes :",
    enthusiastic: "Inscris-toi vite et partage autour de toi :",
  };

  const extraDesc =
    options.length === "short"
      ? ""
      : options.length === "medium"
        ? `\n\n${event.description.slice(0, 180)}`
        : `\n\n${event.description}\nPublic bienvenu : jeunes, étudiant(e)s et professionnel(le)s (${community.domainLabel}).`;

  const whatsapp = [
    `*${event.title}*`,
    `${introByTone[options.tone]}`,
    `📅 ${dateLabel}`,
    `📍 ${event.locationName} (${event.neighborhood})`,
    options.length === "short" ? "" : `🤝 Organisé avec ${community.name}`,
    extraDesc.trim(),
    `👉 ${ctaByTone[options.tone]} ${eventUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  const social = [
    `${introByTone[options.tone]}`,
    ``,
    `✦ ${event.title}`,
    `📅 ${dateLabel}`,
    `📍 ${event.locationName}`,
    extraDesc.trim(),
    ``,
    `${ctaByTone[options.tone]} ${eventUrl}`,
    ``,
    `#IFTLomé #TechTogo #Lomé #${community.domain.toUpperCase()} #Sankofa`,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");

  const emailSubject =
    options.tone === "institutional"
      ? `[Invitation IFT] ${event.title} — ${community.name}`
      : `À ne pas manquer : ${event.title} (${community.name})`;

  const emailBody = [
    options.tone === "institutional" ? "Madame, Monsieur," : "Bonjour à toutes et à tous,",
    "",
    `${introByTone[options.tone]} « ${event.title} ».`,
    "",
    `Date et heure : ${dateLabel} (heure de Lomé)`,
    `Lieu : ${event.locationName} — ${event.neighborhood}`,
    `Communauté partenaire : ${community.name} (${community.domainLabel})`,
    event.capacity ? `Capacité d'accueil : ${event.capacity} places` : "",
    "",
    event.description,
    "",
    `${ctaByTone[options.tone]} ${eventUrl}`,
    "",
    "Au plaisir de vous accueillir à l'Institut français du Togo.",
    "L'équipe Programmation & Communautés — IFT Lomé",
  ]
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n");

  return {
    whatsapp,
    social,
    emailSubject,
    emailBody,
    posterData: {
      title: event.title,
      communityName: community.name,
      domainLabel: community.domainLabel,
      dateFormatted: dateLabel,
      locationName: event.locationName,
      neighborhood: event.neighborhood,
      registrationLink: eventUrl,
      qrCheckinLink: checkinUrl,
      colorHex: community.colorHex,
    },
  };
}
