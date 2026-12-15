"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Community, EventItem } from "@/types/domain";

interface NeighborhoodAnchor {
  id: string;
  label: string;
  x: number;
  y: number;
  aliases: string[];
}

const LOME_NEIGHBORHOODS: NeighborhoodAnchor[] = [
  {
    id: "agoe",
    label: "Agoè",
    x: 270,
    y: 78,
    aliases: ["agoe", "agoè"],
  },
  {
    id: "adidogome",
    label: "Adidogomé",
    x: 112,
    y: 162,
    aliases: ["adidogome", "adidogomé"],
  },
  {
    id: "ul",
    label: "Université de Lomé",
    x: 215,
    y: 192,
    aliases: ["université", "universite", "campus"],
  },
  {
    id: "tokoin",
    label: "Tokoin",
    x: 318,
    y: 204,
    aliases: ["tokoin"],
  },
  {
    id: "ift",
    label: "Centre-ville · IFT",
    x: 280,
    y: 312,
    aliases: ["centre-ville", "ift", "médiathèque", "mediatheque", "conférence", "extérieur"],
  },
  {
    id: "be",
    label: "Bè",
    x: 382,
    y: 286,
    aliases: ["bè", "be"],
  },
  {
    id: "baguida",
    label: "Baguida",
    x: 478,
    y: 294,
    aliases: ["baguida"],
  },
];

function matchNeighborhood(event: EventItem): NeighborhoodAnchor {
  const hay = `${event.neighborhood} ${event.locationName}`.toLowerCase();
  for (const anchor of LOME_NEIGHBORHOODS) {
    if (anchor.aliases.some((alias) => hay.includes(alias))) {
      return anchor;
    }
  }
  return LOME_NEIGHBORHOODS[4]!;
}

export interface LomeMapViewProps {
  events: EventItem[];
  communities: Community[];
}

export function LomeMapView({ events, communities }: LomeMapViewProps) {
  const [selectedAnchorId, setSelectedAnchorId] = useState<string>("ift");

  const communityMap = useMemo(
    () => new Map(communities.map((c) => [c.id, c])),
    [communities],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    for (const anchor of LOME_NEIGHBORHOODS) {
      map.set(anchor.id, []);
    }
    for (const ev of events) {
      const anchor = matchNeighborhood(ev);
      map.get(anchor.id)?.push(ev);
    }
    return map;
  }, [events]);

  const activeAnchor =
    LOME_NEIGHBORHOODS.find((a) => a.id === selectedAnchorId) ?? LOME_NEIGHBORHOODS[4]!;
  const activeEvents = grouped.get(activeAnchor.id) ?? [];

  return (
    <div className="space-y-3">
      <svg
        viewBox="0 0 560 400"
        role="group"
        aria-label="Carte des quartiers de Lomé et des lieux d'événements tech"
        className="sankofa-net h-auto w-full rounded-[24px]"
      >
        {/* Bande côtière Golfe de Guinée au sud de Lomé */}
        <path
          d="M 0 358 Q 140 342 290 348 T 560 338 L 560 400 L 0 400 Z"
          fill="rgba(47,107,255,0.16)"
        />
        <path
          d="M 0 358 Q 140 342 290 348 T 560 338"
          fill="none"
          stroke="rgba(110,160,255,0.45)"
          strokeWidth="1.5"
        />
        <text x="435" y="380" fill="var(--mute)" fontSize="11" fontWeight="500">
          Golfe de Guinée
        </text>

        {/* Axes urbains sobres de Lomé */}
        <path
          d="M 85 168 Q 210 225 280 312 L 485 294"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <path
          d="M 270 78 L 280 312"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {LOME_NEIGHBORHOODS.map((anchor) => {
          const evList = grouped.get(anchor.id) ?? [];
          const isIft = anchor.id === "ift";
          const isSelected = anchor.id === selectedAnchorId;
          const count = evList.length;
          const radius = isIft ? 22 : count > 0 ? 15 : 10;

          return (
            <g
              key={anchor.id}
              tabIndex={0}
              role="button"
              aria-pressed={isSelected}
              aria-label={`${anchor.label} : ${count} événement(s)`}
              onClick={() => setSelectedAnchorId(anchor.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedAnchorId(anchor.id);
                }
              }}
              className="cursor-pointer"
            >
              <circle
                cx={anchor.x}
                cy={anchor.y}
                r={radius}
                fill={
                  isIft
                    ? "#FFFFFF"
                    : count > 0
                      ? "var(--accent)"
                      : "var(--card)"
                }
                stroke={isSelected ? "#FFFFFF" : "var(--accent)"}
                strokeWidth={isSelected ? 3.5 : 1.5}
              />
              <text
                x={anchor.x}
                y={anchor.y + 4}
                textAnchor="middle"
                fontSize={isIft ? "11" : "10.5"}
                fontWeight="800"
                fill={isIft ? "#0B1F4B" : "#FFFFFF"}
              >
                {count}
              </text>
              <text
                x={anchor.x}
                y={anchor.y - radius - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--txt)"
              >
                {anchor.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        className="rounded-[14px] border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display font-bold text-[var(--txt)]">
            <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{activeAnchor.label}</span>
          </div>
          <span className="text-xs text-[var(--mute)]">
            {activeEvents.length} événement(s) recensé(s)
          </span>
        </div>

        {activeEvents.length === 0 ? (
          <p className="m-0 mt-1.5 text-xs text-[var(--mute)]">
            Aucun événement enregistré dans ce quartier pour le filtre sélectionné.
          </p>
        ) : (
          <ul className="mt-2 mb-0 list-none space-y-1.5 p-0 text-xs">
            {activeEvents.slice(0, 3).map((ev) => {
              const com = communityMap.get(ev.communityId);
              return (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[var(--txt)]">
                    <strong>{ev.title}</strong> · {com?.name ?? "IFT"} ({ev.locationName})
                  </span>
                  <Link
                    href={`/agenda?event=${ev.slug}`}
                    className="font-semibold text-[var(--accent)] no-underline hover:underline"
                  >
                    Voir fiche
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
