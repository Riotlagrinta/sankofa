"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComparisonChartSeries, KpiMonthlyPoint } from "@/types/domain";

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
}

function useInViewportOnce(ref: React.RefObject<Element | null>, threshold = 0.25): boolean {
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return visible;
}

/* ==========================================================================
   1. KpiCounter — Compteur animé tabular-nums au scroll
   ========================================================================== */
export interface KpiCounterProps {
  value: number;
  suffix?: string;
  label?: string;
  className?: string;
}

export function KpiCounter({ value, suffix = "", label, className = "" }: KpiCounterProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInViewportOnce(ref, 0.25);
  const reduced = usePrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    if (!inView || reduced) return;

    let rafId = 0;
    const duration = 1200;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, reduced, value]);

  const effectiveValue = reduced || !inView ? value : displayValue;
  const formatted = `${effectiveValue.toLocaleString("fr-FR")}${suffix}`;

  return (
    <span ref={ref} className={`tabular-nums ${className}`} aria-label={label ? `${formatted} ${label}` : formatted}>
      {formatted}
    </span>
  );
}

/* ==========================================================================
   2. SparklineBars — Mini barres d'activité sur 12 mois (SVG + scaleY)
   ========================================================================== */
export interface SparklineBarsProps {
  values: number[];
  color?: string;
  label?: string;
  height?: number;
}

export function SparklineBars({
  values,
  color = "var(--accent)",
  label = "Activité sur 12 mois",
  height = 36,
}: SparklineBarsProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const inView = useInViewportOnce(svgRef, 0.2);
  const reduced = usePrefersReducedMotion();

  const normalized = useMemo(() => {
    const safeValues = values.length > 0 ? values.slice(0, 12) : [0];
    const maxVal = Math.max(...safeValues, 1);
    return safeValues.map((v) => Math.max(0.08, Math.min(1, v / maxVal)));
  }, [values]);

  const width = 180;
  const count = normalized.length;
  const gap = 3;
  const barWidth = Math.max(4, (width - gap * (count - 1)) / count);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="block h-9 w-full overflow-visible"
      preserveAspectRatio="none"
    >
      <title>{label}</title>
      {normalized.map((ratio, idx) => {
        const x = idx * (barWidth + gap);
        const barH = Math.max(4, Math.round(ratio * (height - 4)));
        const y = height - barH;
        const activeScale = inView || reduced ? 1 : 0.1;

        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={barWidth}
            height={barH}
            rx={2}
            fill={color}
            fillOpacity={0.85}
            style={{
              transformBox: "fill-box",
              transformOrigin: "bottom",
              transform: `scaleY(${activeScale})`,
              transition: reduced
                ? "none"
                : `transform 420ms var(--ease-sortie) ${idx * 25}ms`,
            }}
          />
        );
      })}
    </svg>
  );
}

/* ==========================================================================
   3. InclusionRingGauge — Jauge circulaire SVG animée (stroke-dashoffset)
   ========================================================================== */
export interface InclusionRingGaugeProps {
  percentage: number;
  target: number;
  label: string;
  color?: string;
}

export function InclusionRingGauge({
  percentage,
  target,
  label,
  color = "var(--palme)",
}: InclusionRingGaugeProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewportOnce(wrapperRef, 0.25);
  const reduced = usePrefersReducedMotion();

  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const reached = clamped >= target;

  const size = 96;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const activeRatio = inView || reduced ? clamped / 100 : 0;
  const dashOffset = circumference * (1 - activeRatio);

  return (
    <div ref={wrapperRef} className="flex items-center gap-4">
      <div className="relative h-24 w-24 shrink-0">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={`${label} : ${clamped} % pour un objectif de ${target} %`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--line)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: reduced
                ? "none"
                : "stroke-dashoffset 900ms var(--ease-sortie)",
            }}
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="font-display text-lg font-extrabold tabular-nums text-[var(--txt)]">
            {clamped} %
          </span>
        </div>
      </div>

      <div className="min-w-0 space-y-1">
        <p className="m-0 font-display text-sm font-bold text-[var(--txt)]">{label}</p>
        <p className="m-0 text-xs text-[var(--mute)]">
          Objectif : {target} % ·{" "}
          <span
            className={
              reached ? "font-semibold text-[#3DD598]" : "font-semibold text-[var(--orange)]"
            }
          >
            {reached ? "Seuil atteint" : `Encore ${Math.max(0, target - clamped)} pts`}
          </span>
        </p>
      </div>
    </div>
  );
}

/* ==========================================================================
   4. ConventionProgressBar — Barre sémantique animée via scaleX
   ========================================================================== */
export interface ConventionProgressBarProps {
  percentage: number;
  tone: "green" | "orange" | "red" | "neutral";
  label: string;
}

export function ConventionProgressBar({
  percentage,
  tone,
  label,
}: ConventionProgressBarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewportOnce(barRef, 0.2);
  const reduced = usePrefersReducedMotion();

  const clamped = Math.max(4, Math.min(100, Math.round(percentage)));
  const scale = inView || reduced ? clamped / 100 : 0;

  const toneColor =
    tone === "red"
      ? "var(--alert)"
      : tone === "orange"
        ? "var(--orange)"
        : tone === "green"
          ? "var(--palme)"
          : "var(--accent)";

  return (
    <div
      ref={barRef}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--line)]"
    >
      <div
        className="h-full w-full rounded-full"
        style={{
          backgroundColor: toneColor,
          transformOrigin: "left",
          transform: `scaleX(${scale})`,
          transition: reduced ? "none" : "transform 850ms var(--ease-sortie)",
        }}
      />
    </div>
  );
}

/* ==========================================================================
   5. MonthlyComparisonChart — Comparatif SVG 2025 vs 2026
   ========================================================================== */
export interface MonthlyComparisonChartProps {
  title: string;
  series: ComparisonChartSeries[];
}

export function MonthlyComparisonChart({ title, series }: MonthlyComparisonChartProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const inView = useInViewportOnce(svgRef, 0.2);
  const reduced = usePrefersReducedMotion();

  if (series.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--mute)]">
        Aucune donnée comparative disponible pour cette période.
      </div>
    );
  }

  const maxVal = Math.max(
    ...series.flatMap((s) => [s.value2025, s.value2026]),
    1,
  );

  const chartWidth = 640;
  const chartHeight = 230;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 38;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;
  const groupWidth = plotWidth / series.length;
  const barWidth = Math.min(22, Math.max(8, groupWidth * 0.28));

  return (
    <figure className="m-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="font-display text-sm font-bold text-[var(--txt)]">
          {title}
        </figcaption>
        <div className="flex items-center gap-4 text-xs text-[var(--mute)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[var(--mute)]/60" />
            2025
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[var(--accent)]" />
            2026
          </span>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label={title}
        className="h-auto w-full"
      >
        {/* Lignes repères */}
        {[0, 0.5, 1].map((tick) => {
          const y = padTop + plotHeight * (1 - tick);
          const tickVal = Math.round(maxVal * tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke="var(--line)"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                fill="var(--mute)"
                fontSize="11"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {series.map((item, idx) => {
          const centerX = padLeft + groupWidth * idx + groupWidth / 2;
          const h2025 = Math.max(2, (item.value2025 / maxVal) * plotHeight);
          const h2026 = Math.max(2, (item.value2026 / maxVal) * plotHeight);
          const y2025 = padTop + plotHeight - h2025;
          const y2026 = padTop + plotHeight - h2026;
          const scaleY = inView || reduced ? 1 : 0.05;

          return (
            <g key={item.label}>
              <rect
                x={centerX - barWidth - 2}
                y={y2025}
                width={barWidth}
                height={h2025}
                rx={4}
                fill="var(--mute)"
                fillOpacity={0.55}
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "bottom",
                  transform: `scaleY(${scaleY})`,
                  transition: reduced
                    ? "none"
                    : `transform 460ms var(--ease-sortie) ${idx * 35}ms`,
                }}
              >
                <title>{`${item.label} (2025) : ${item.value2025}`}</title>
              </rect>
              <rect
                x={centerX + 2}
                y={y2026}
                width={barWidth}
                height={h2026}
                rx={4}
                fill="var(--accent)"
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "bottom",
                  transform: `scaleY(${scaleY})`,
                  transition: reduced
                    ? "none"
                    : `transform 520ms var(--ease-sortie) ${idx * 35 + 60}ms`,
                }}
              >
                <title>{`${item.label} (2026) : ${item.value2026}`}</title>
              </rect>
              <text
                x={centerX}
                y={chartHeight - 12}
                textAnchor="middle"
                fill="var(--mute)"
                fontSize="11"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/* ==========================================================================
   6. ActivityHeatmap — Carte thermique SVG mois × lieu IFT
   ========================================================================== */
export interface ActivityHeatmapProps {
  points: KpiMonthlyPoint[];
  year?: number;
}

const MONTH_SHORT = [
  "Jan",
  "Fév",
  "Mar",
  "Avr",
  "Mai",
  "Juin",
  "Juil",
  "Août",
  "Sep",
  "Oct",
  "Nov",
  "Déc",
];

export function ActivityHeatmap({ points, year }: ActivityHeatmapProps) {
  const filtered = useMemo(
    () => (year ? points.filter((p) => p.year === year) : points),
    [points, year],
  );

  const locations = useMemo(() => {
    const set = new Set<string>();
    for (const p of filtered) {
      set.add(p.locationName);
    }
    return Array.from(set);
  }, [filtered]);

  const matrix = useMemo(() => {
    const map = new Map<string, { events: number; participants: number }>();
    let maxParticipants = 1;

    for (const p of filtered) {
      const key = `${p.locationName}::${p.month}`;
      const existing = map.get(key) ?? { events: 0, participants: 0 };
      const next = {
        events: existing.events + p.eventsCount,
        participants: existing.participants + p.participantsCount,
      };
      map.set(key, next);
      if (next.participants > maxParticipants) {
        maxParticipants = next.participants;
      }
    }

    return { map, maxParticipants };
  }, [filtered]);

  if (locations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--mute)]">
        Pas encore de données d&apos;activité par lieu sur cette période.
      </div>
    );
  }

  const labelWidth = 158;
  const cellW = 38;
  const cellH = 30;
  const gap = 4;
  const padTop = 28;
  const svgWidth = labelWidth + 12 * (cellW + gap) + 12;
  const svgHeight = padTop + locations.length * (cellH + gap) + 16;

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 font-display text-sm font-bold text-[var(--txt)]">
          Intensité par lieu IFT et par mois
        </h3>
        <div className="flex items-center gap-2 text-xs text-[var(--mute)]">
          <span>Faible</span>
          <span className="inline-block h-3 w-3 rounded-xs bg-[var(--accent)]/15" />
          <span className="inline-block h-3 w-3 rounded-xs bg-[var(--accent)]/45" />
          <span className="inline-block h-3 w-3 rounded-xs bg-[var(--accent)]/75" />
          <span className="inline-block h-3 w-3 rounded-xs bg-[var(--palme)]" />
          <span>Forte</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        role="img"
        aria-label="Carte thermique d'activité par mois et par lieu de l'IFT"
        className="h-auto min-w-[600px] w-full"
      >
        {MONTH_SHORT.map((mLabel, mIdx) => (
          <text
            key={mLabel}
            x={labelWidth + mIdx * (cellW + gap) + cellW / 2}
            y={16}
            textAnchor="middle"
            fill="var(--mute)"
            fontSize="11"
          >
            {mLabel}
          </text>
        ))}

        {locations.map((loc, rowIdx) => {
          const y = padTop + rowIdx * (cellH + gap);
          const shortLoc = loc.length > 22 ? `${loc.slice(0, 21)}…` : loc;

          return (
            <g key={loc}>
              <text
                x={labelWidth - 10}
                y={y + cellH / 2 + 4}
                textAnchor="end"
                fill="var(--txt)"
                fontSize="11.5"
                fontWeight="500"
              >
                {shortLoc}
              </text>

              {MONTH_SHORT.map((mLabel, mIdx) => {
                const monthNumber = mIdx + 1;
                const cell = matrix.map.get(`${loc}::${monthNumber}`);
                const participants = cell?.participants ?? 0;
                const events = cell?.events ?? 0;
                const ratio = participants / matrix.maxParticipants;

                let fill = "var(--line)";
                let fillOpacity = 0.45;
                if (participants > 0) {
                  if (ratio > 0.75) {
                    fill = "var(--palme)";
                    fillOpacity = 0.95;
                  } else if (ratio > 0.45) {
                    fill = "var(--accent)";
                    fillOpacity = 0.85;
                  } else if (ratio > 0.2) {
                    fill = "var(--accent)";
                    fillOpacity = 0.52;
                  } else {
                    fill = "var(--accent)";
                    fillOpacity = 0.28;
                  }
                }

                const x = labelWidth + mIdx * (cellW + gap);

                return (
                  <g key={`${loc}-${monthNumber}`}>
                    <rect
                      x={x}
                      y={y}
                      width={cellW}
                      height={cellH}
                      rx={6}
                      fill={fill}
                      fillOpacity={fillOpacity}
                    >
                      <title>
                        {`${loc} · ${mLabel} : ${events} événement(s), ${participants} participant(s)`}
                      </title>
                    </rect>
                    {participants > 0 ? (
                      <text
                        x={x + cellW / 2}
                        y={y + cellH / 2 + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        {participants}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
