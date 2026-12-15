"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Keyboard, Map as MapIcon, Network } from "lucide-react";
import { fr } from "@/lib/i18n/fr";
import type { Community, EventItem } from "@/types/domain";
const LomeMapView = dynamic(
  () => import("./LomeMapView").then((mod) => mod.LomeMapView),
  { ssr: false },
);
import {
  buildDeterministicGraphData,
  DOMAIN_LEGEND,
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  IFT_NODE_ID,
  type DomainFilter,
  type GraphLinkData,
  type GraphNodeData,
  type YearFilter,
} from "./network-utils";
import {
  NetworkSvgDefsAndRings,
  NODE_SHEEN_GRADIENT_ID,
} from "./NetworkSvgLayers";

type ViewMode = "network" | "map" | "list";

const DOMAIN_OPTIONS: Array<{ value: DomainFilter; label: string }> = [
  { value: "all", label: fr.domains.all },
  { value: "ia", label: fr.domains.ia },
  { value: "web", label: fr.domains.web },
  { value: "design", label: fr.domains.design },
  { value: "cyber", label: fr.domains.cyber },
  { value: "entre", label: fr.domains.entre },
  { value: "impact", label: fr.domains.impact },
];

const YEAR_OPTIONS: Array<{ value: YearFilter; label: string }> = [
  { value: "all", label: "Toutes" },
  { value: "2025", label: "2025" },
  { value: "2026", label: "2026" },
];

function DeterministicSsrNetwork({
  nodes,
  links,
  selectedId,
  onSelect,
}: {
  nodes: GraphNodeData[];
  links: GraphLinkData[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const posMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <svg
      className="sankofa-net h-auto w-full rounded-[24px]"
      viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
      role="group"
      aria-label="Réseau des communautés partenaires de l'IFT"
    >
      <NetworkSvgDefsAndRings />
      <g>
        {links.map((l) => {
          const a = posMap.get(l.sourceId);
          const b = posMap.get(l.targetId);
          if (!a || !b) return null;
          const hl = selectedId === l.sourceId || selectedId === l.targetId;
          return (
            <line
              key={l.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={hl ? "#6EA0FF" : "var(--line)"}
              strokeWidth={hl ? 3 : 1.5}
              strokeDasharray={l.kind === "coorg" ? "5 4" : undefined}
            />
          );
        })}
      </g>
      {nodes.map((node) => {
        const isIft = node.id === IFT_NODE_ID;
        const isSelected = selectedId === node.id;
        const labelY = isIft
          ? node.y + 5
          : node.y > GRAPH_HEIGHT - 56
            ? node.y - node.radius - 10
            : node.y + node.radius + 16;
        return (
          <g
            key={node.id}
            className={`sankofa-node ${isSelected ? "sel" : ""} ${
              node.isDimmed ? "fade" : ""
            }`}
            tabIndex={0}
            role="button"
            aria-label={node.label}
            onClick={() => onSelect(node.id)}
          >
            {isSelected ? (
              <circle
                cx={node.x}
                cy={node.y}
                r={node.radius + 5}
                fill="none"
                stroke="var(--gold)"
                strokeWidth={1.5}
                strokeOpacity={0.55}
                pointerEvents="none"
              />
            ) : null}
            <circle
              className="sankofa-node-c"
              cx={node.x}
              cy={node.y}
              r={node.radius}
              fill={node.colorHex}
            />
            <circle
              cx={node.x}
              cy={node.y}
              r={node.radius}
              fill={`url(#${NODE_SHEEN_GRADIENT_ID})`}
              opacity={node.isDimmed ? 0.42 : 1}
              pointerEvents="none"
            />
            <text
              x={node.x}
              y={labelY}
              textAnchor="middle"
              className="cursor-pointer"
              style={
                isIft
                  ? { fill: "#0B1F4B", fontSize: "14px", fontWeight: 800 }
                  : {
                      fill: "var(--txt)",
                      fontSize: "11px",
                      fontWeight: 600,
                      paintOrder: "stroke",
                      stroke: "var(--bg)",
                      strokeWidth: "3.5px",
                      strokeLinejoin: "round",
                    }
              }
            >
              {node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const DynamicForceNetworkCanvas = dynamic(
  () => import("./ForceNetworkCanvas").then((mod) => mod.ForceNetworkCanvas),
  { ssr: false },
);

export interface LivingNetworkGraphProps {
  communities: Community[];
  events: EventItem[];
  referenceNowIso: string;
}

const emptySubscribe = () => () => {};

function subscribeMediaPrefs(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mqHover = window.matchMedia("(hover: hover) and (pointer: fine)");
  mqReduce.addEventListener("change", cb);
  mqHover.addEventListener("change", cb);
  return () => {
    mqReduce.removeEventListener("change", cb);
    mqHover.removeEventListener("change", cb);
  };
}

export function LivingNetworkGraph({
  communities,
  events,
  referenceNowIso,
}: LivingNetworkGraphProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("network");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [yearFilter, setYearFilter] = useState<YearFilter>("all");
  const [selectedId, setSelectedId] = useState<string>(IFT_NODE_ID);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeMediaPrefs,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const canHoverTilt = useSyncExternalStore(
    subscribeMediaPrefs,
    () =>
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  const referenceNowMs = useMemo(
    () => Date.parse(referenceNowIso) || 0,
    [referenceNowIso],
  );

  const graphData = useMemo(
    () =>
      buildDeterministicGraphData(
        communities,
        events,
        domainFilter,
        yearFilter,
        referenceNowMs,
      ),
    [communities, domainFilter, events, referenceNowMs, yearFilter],
  );

  const selectedNode = useMemo(
    () =>
      graphData.nodes.find((n) => n.id === selectedId) ??
      graphData.nodes.find((n) => n.id === IFT_NODE_ID) ??
      null,
    [graphData.nodes, selectedId],
  );

  const filteredEvents = useMemo(() => {
    const visibleComIds = new Set(graphData.nodes.map((n) => n.id));
    return events.filter((ev) => {
      if (yearFilter !== "all" && String(new Date(ev.eventDate).getUTCFullYear()) !== yearFilter) {
        return false;
      }
      if (domainFilter !== "all" && !visibleComIds.has(ev.communityId)) {
        return false;
      }
      return true;
    });
  }, [domainFilter, events, graphData.nodes, yearFilter]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHoverTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 4.5).toFixed(2)),
      ry: Number((nx * 5.5).toFixed(2)),
    });
  };

  return (
    <div className="grid gap-3">
      {/* Barre de bascule 3 vues + filtres année */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-full border border-[var(--line)] bg-[var(--card)] p-1"
          role="group"
          aria-label="Mode d'affichage du réseau"
        >
          <button
            type="button"
            onClick={() => setViewMode("network")}
            aria-pressed={viewMode === "network"}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 text-xs font-semibold transition-colors ${
              viewMode === "network"
                ? "bg-[var(--accent)] text-white"
                : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
            }`}
          >
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Réseau</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("map")}
            aria-pressed={viewMode === "map"}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 text-xs font-semibold transition-colors ${
              viewMode === "map"
                ? "bg-[var(--accent)] text-white"
                : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Carte de Lomé</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 text-xs font-semibold transition-colors ${
              viewMode === "list"
                ? "bg-[var(--accent)] text-white"
                : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Liste clavier</span>
          </button>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] p-1"
          role="group"
          aria-label="Filtrer par année"
        >
          {YEAR_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setYearFilter(opt.value)}
              aria-pressed={yearFilter === opt.value}
              className={`min-h-[34px] cursor-pointer rounded-full border-0 px-2.5 text-xs font-semibold transition-colors ${
                yearFilter === opt.value
                  ? "bg-[var(--accent)] text-white"
                  : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filtres domaines */}
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filtrer le réseau par domaine"
      >
        {DOMAIN_OPTIONS.map((opt) => {
          const active = domainFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDomainFilter(opt.value)}
              aria-pressed={active}
              className={`min-h-[36px] cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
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

      {/* Zone visuelle principale */}
      {viewMode === "network" ? (
        <div
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
          style={
            canHoverTilt
              ? {
                  transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transition: "transform 180ms var(--ease-sortie)",
                }
              : undefined
          }
        >
          {mounted ? (
            <DynamicForceNetworkCanvas
              nodes={graphData.nodes}
              links={graphData.links}
              selectedId={selectedId}
              onSelect={setSelectedId}
              reducedMotion={reducedMotion}
            />
          ) : (
            <DeterministicSsrNetwork
              nodes={graphData.nodes}
              links={graphData.links}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}
        </div>
      ) : null}

      {viewMode === "map" ? (
        <LomeMapView events={filteredEvents} communities={communities} />
      ) : null}

      {viewMode === "list" ? (
        <div className="rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-4">
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
            {graphData.nodes.map((node) => {
              const isSelected = selectedId === node.id;
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--txt)]"
                        : "border-[var(--line)] bg-[var(--bg)]/40 text-[var(--txt)] hover:border-[var(--accent)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <span
                        aria-hidden="true"
                        className="inline-block h-3 w-3 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: node.colorHex }}
                      />
                      <span>{node.label}</span>
                    </span>
                    <span className="tabular-nums text-[var(--mute)]">
                      {node.id === IFT_NODE_ID ? "Centre" : `${node.healthScore}/100`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {viewMode === "network" ? (
        <div
          aria-label="Légende des domaines et statuts du réseau"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-[11px] text-[var(--mute)]"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {DOMAIN_LEGEND.map((item) => (
              <span
                key={item.domain}
                className="inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.colorHex }}
                />
                <span>{item.shortLabel}</span>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--accent)] bg-[var(--accent)]/35 ring-2 ring-[var(--accent)]/25"
              />
              <span>Événement à venir</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--mute)] opacity-40"
              />
              <span>En pause</span>
            </span>
          </div>
        </div>
      ) : null}

      {/* Panneau #info accessible aria-live="polite" */}
      <div
        id="info"
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm"
      >
        {selectedNode && selectedNode.id !== IFT_NODE_ID ? (
          <>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <b className="font-display text-[var(--txt)]">{selectedNode.label}</b>
                <span className="text-xs text-[var(--mute)]">
                  · {selectedNode.domainLabel} · {selectedNode.statusLabel}
                </span>
              </div>
              <p className="m-0 text-xs text-[var(--mute)]">
                Score de santé :{" "}
                <strong
                  className={
                    selectedNode.healthScore < 40 ? "text-[#FF6B6B]" : "text-[var(--txt)]"
                  }
                >
                  {selectedNode.healthScore}/100
                </strong>
                {" · "}
                {selectedNode.memberCount} membres
                {" · "}
                {selectedNode.nextEventTitle
                  ? `Prochain événement : ${selectedNode.nextEventTitle} (${selectedNode.nextEventDateLabel})`
                  : "Aucun événement planifié"}
              </p>
            </div>
            {selectedNode.slug ? (
              <Link
                href={`/communautes/${selectedNode.slug}`}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)]/50 px-3 py-1.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
              >
                <span>Ouvrir la fiche</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </>
        ) : (
          <div className="space-y-0.5">
            <b className="font-display text-[var(--txt)]">
              Institut français du Togo (IFT)
            </b>
            <p className="m-0 text-xs text-[var(--mute)]">
              Au centre du réseau · {Math.max(0, graphData.nodes.length - 1)} communauté(s)
              affichée(s). Sélectionnez une bulle pour consulter son score de santé et son
              prochain événement.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
