"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import {
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  IFT_CENTER_X,
  IFT_CENTER_Y,
  IFT_NODE_ID,
  type GraphLinkData,
  type GraphNodeData,
} from "./network-utils";
import {
  NetworkSvgDefsAndRings,
  NODE_SHEEN_GRADIENT_ID,
} from "./NetworkSvgLayers";

interface SimNode extends SimulationNodeDatum {
  id: string;
  radius: number;
  x: number;
  y: number;
}

interface SimLink extends SimulationLinkDatum<SimNode> {
  id: string;
}

export interface ForceNetworkCanvasProps {
  nodes: GraphNodeData[];
  links: GraphLinkData[];
  selectedId: string;
  onSelect: (id: string) => void;
  reducedMotion: boolean;
}

function clampCoord(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function ForceNetworkCanvas({
  nodes,
  links,
  selectedId,
  onSelect,
  reducedMotion,
}: ForceNetworkCanvasProps) {
  const previousCoordsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      map.set(n.id, { x: n.x, y: n.y });
    }
    return map;
  });

  useEffect(() => {
    const simNodes: SimNode[] = nodes.map((n) => {
      const prev = previousCoordsRef.current.get(n.id);
      const isIft = n.id === IFT_NODE_ID;
      return {
        id: n.id,
        radius: n.radius,
        x: isIft ? IFT_CENTER_X : (prev?.x ?? n.x),
        y: isIft ? IFT_CENTER_Y : (prev?.y ?? n.y),
        ...(isIft ? { fx: IFT_CENTER_X, fy: IFT_CENTER_Y } : {}),
      };
    });

    const nodeIds = new Set(simNodes.map((n) => n.id));
    const simLinks: SimLink[] = links
      .filter((l) => nodeIds.has(l.sourceId) && nodeIds.has(l.targetId))
      .map((l) => ({
        id: l.id,
        source: l.sourceId,
        target: l.targetId,
      }));

    const simulation = forceSimulation<SimNode>(simNodes)
      .force(
        "link",
        forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance((d) => {
            const sId =
              typeof d.source === "string" || typeof d.source === "number"
                ? String(d.source)
                : d.source.id;
            const tId =
              typeof d.target === "string" || typeof d.target === "number"
                ? String(d.target)
                : d.target.id;
            return sId === IFT_NODE_ID || tId === IFT_NODE_ID ? 142 : 122;
          })
          .strength(0.55),
      )
      .force("charge", forceManyBody<SimNode>().strength(-260))
      .force(
        "collide",
        forceCollide<SimNode>((d) => d.radius + 20).iterations(2),
      );

    const commitPositions = () => {
      const next = new Map<string, { x: number; y: number }>();
      for (const node of simNodes) {
        const pad = node.radius + 26;
        const cx =
          node.id === IFT_NODE_ID
            ? IFT_CENTER_X
            : clampCoord(node.x, pad, GRAPH_WIDTH - pad);
        const cy =
          node.id === IFT_NODE_ID
            ? IFT_CENTER_Y
            : clampCoord(node.y, pad, GRAPH_HEIGHT - pad);
        next.set(node.id, { x: cx, y: cy });
        previousCoordsRef.current.set(node.id, { x: cx, y: cy });
      }
      setPositions(next);
    };

    if (reducedMotion) {
      simulation.stop();
      for (let i = 0; i < 60; i += 1) {
        simulation.tick();
      }
      commitPositions();
      return () => {
        simulation.stop();
      };
    }

    simulation.alpha(0.65).alphaDecay(0.055);
    simulation.on("tick", commitPositions);

    return () => {
      simulation.stop();
    };
  }, [links, nodes, reducedMotion]);

  const coordLookup = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      map.set(n.id, positions.get(n.id) ?? { x: n.x, y: n.y });
    }
    return map;
  }, [nodes, positions]);

  return (
    <svg
      className="sankofa-net h-auto w-full rounded-[24px]"
      viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
      role="group"
      aria-label="Réseau des communautés partenaires de l'IFT. Sélectionnez un nœud pour voir sa fiche."
    >
      <NetworkSvgDefsAndRings />
      <g>
        {links.map((link) => {
          const a = coordLookup.get(link.sourceId);
          const b = coordLookup.get(link.targetId);
          if (!a || !b) return null;
          const highlighted =
            selectedId === link.sourceId || selectedId === link.targetId;
          return (
            <line
              key={link.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={
                highlighted
                  ? "#6EA0FF"
                  : link.kind === "coorg"
                    ? "rgba(110,160,255,0.4)"
                    : "var(--line)"
              }
              strokeWidth={highlighted ? 3 : link.kind === "coorg" ? 1.8 : 1.5}
              strokeDasharray={link.kind === "coorg" ? "5 4" : undefined}
              className="transition-[stroke,stroke-width] duration-200"
            />
          );
        })}
      </g>

      {nodes.map((node) => {
        const pos = coordLookup.get(node.id) ?? { x: node.x, y: node.y };
        const isIft = node.id === IFT_NODE_ID;
        const isSelected = selectedId === node.id;
        const labelY = isIft
          ? pos.y + 5
          : pos.y > GRAPH_HEIGHT - 56
            ? pos.y - node.radius - 10
            : pos.y + node.radius + 16;

        return (
          <g
            key={node.id}
            className={`sankofa-node ${isSelected ? "sel" : ""} ${
              node.isDimmed ? "fade" : ""
            }`}
            tabIndex={0}
            role="button"
            aria-pressed={isSelected}
            aria-label={
              isIft
                ? "IFT — Institut français du Togo au centre du réseau"
                : `${node.label}, ${node.domainLabel}, score de santé ${node.healthScore} sur 100`
            }
            onClick={() => onSelect(node.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(node.id);
              }
            }}
          >
            {node.isPulse && !reducedMotion ? (
              <circle
                className="sankofa-pulse"
                cx={pos.x}
                cy={pos.y}
                r={node.radius}
                fill={node.colorHex}
                pointerEvents="none"
              />
            ) : null}

            {isSelected ? (
              <circle
                cx={pos.x}
                cy={pos.y}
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
              cx={pos.x}
              cy={pos.y}
              r={node.radius}
              fill={node.colorHex}
            />

            <circle
              cx={pos.x}
              cy={pos.y}
              r={node.radius}
              fill={`url(#${NODE_SHEEN_GRADIENT_ID})`}
              opacity={node.isDimmed ? 0.42 : 1}
              pointerEvents="none"
            />

            <text
              x={pos.x}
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
