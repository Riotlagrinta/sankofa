import type { EventItem } from "@/types/domain";

const AFRICA_LOME_VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:Africa/Lome",
  "X-LIC-LOCATION:Africa/Lome",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0000",
  "TZOFFSETTO:+0000",
  "TZNAME:GMT",
  "DTSTART:19700101T000000",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcsLocalDateTime(isoString: string): string {
  const date = new Date(isoString);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");
  // Africa/Lome est à UTC+0 toute l'année (sans changement d'heure)
  return `${year}${month}${day}T${hours}${minutes}${seconds}`;
}

function formatIcsUtcStamp(isoString: string): string {
  return `${formatIcsLocalDateTime(isoString)}Z`;
}

function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const sliceLen = cursor === 0 ? 75 : 74;
    const part = line.slice(cursor, cursor + sliceLen);
    chunks.push(cursor === 0 ? part : ` ${part}`);
    cursor += sliceLen;
  }
  return chunks.join("\r\n");
}

function buildVEventLines(event: EventItem, communityName?: string): string[] {
  const startStr = formatIcsLocalDateTime(event.eventDate);
  const fallbackEnd = new Date(new Date(event.eventDate).getTime() + 2 * 3_600_000).toISOString();
  const endStr = formatIcsLocalDateTime(event.endDate ?? fallbackEnd);
  const summary = communityName ? `${event.title} — ${communityName}` : event.title;
  const description = [
    event.description,
    communityName ? `Communauté : ${communityName}` : "",
    event.neighborhood ? `Quartier : ${event.neighborhood}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.id}@sankofa.ift-lome.tg`,
    `DTSTAMP:${formatIcsUtcStamp(event.updatedAt || event.createdAt)}`,
    `DTSTART;TZID=Africa/Lome:${startStr}`,
    `DTEND;TZID=Africa/Lome:${endStr}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(`${event.locationName}, Lomé, Togo`)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `STATUS:${event.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
  ];

  return lines.map(foldIcsLine);
}

export function buildEventIcs(event: EventItem, communityName?: string): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IFT Lome//Sankofa Portail Communautes//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(event.title)}`,
    "X-WR-TIMEZONE:Africa/Lome",
    ...AFRICA_LOME_VTIMEZONE,
    ...buildVEventLines(event, communityName),
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

export function buildCalendarFeedIcs(
  events: readonly EventItem[],
  communityNamesById?: ReadonlyMap<string, string>,
  calendarName = "Agenda Communautés IFT Lomé",
): string {
  const vevents = events
    .filter((ev) => ev.status !== "cancelled" && ev.isPublic)
    .flatMap((ev) => buildVEventLines(ev, communityNamesById?.get(ev.communityId)));

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IFT Lome//Sankofa Portail Communautes//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    "X-WR-TIMEZONE:Africa/Lome",
    ...AFRICA_LOME_VTIMEZONE,
    ...vevents,
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}
