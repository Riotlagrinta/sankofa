"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  GitMerge,
  RefreshCw,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import type { NotionDashboardState } from "@/lib/notion/types";

export interface NotionSyncPanelProps {
  initialDashboard: NotionDashboardState;
  isAdmin: boolean;
}

function formatRecordFields(record: Record<string, unknown>): Array<[string, string]> {
  return Object.entries(record).map(([k, v]) => [
    k,
    v === null || v === undefined ? "—" : String(v),
  ]);
}

export function NotionSyncPanel({
  initialDashboard,
  isAdmin,
}: NotionSyncPanelProps) {
  const { toast } = useToast();
  const [dashboard, setDashboard] = useState<NotionDashboardState>(initialDashboard);
  const [syncing, setSyncing] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleSyncNow = async () => {
    if (!isAdmin || syncing) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/notion/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction: "both" }),
      });
      const data = (await res.json().catch(() => null)) as {
        summary?: {
          pushed: number;
          skippedIdempotent: number;
          conflicts: number;
          errors: number;
          pulled: number;
        };
        dashboard?: NotionDashboardState;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.dashboard) {
        toast(data?.error?.message ?? "Synchronisation Notion impossible.");
        return;
      }

      setDashboard(data.dashboard);
      toast(
        `Sync terminée : ${data.summary?.pushed ?? 0} poussé(s), ${data.summary?.conflicts ?? 0} conflit(s).`,
      );
    } catch {
      toast("Erreur réseau pendant la synchronisation.");
    } finally {
      setSyncing(false);
    }
  };

  const handleResolveConflict = async (
    conflict: NotionDashboardState["conflicts"][number],
    resolution: "keep_portal" | "keep_notion" | "merge",
  ) => {
    if (!isAdmin || resolvingId) return;
    setResolvingId(conflict.eventId);

    const mergedFields =
      resolution === "merge"
        ? {
            title:
              typeof conflict.portal.title === "string"
                ? conflict.portal.title
                : conflict.eventTitle,
            actualParticipants:
              typeof conflict.notion.actualParticipants === "number"
                ? conflict.notion.actualParticipants
                : undefined,
            locationName:
              typeof conflict.portal.locationName === "string"
                ? conflict.portal.locationName
                : undefined,
          }
        : undefined;

    try {
      const res = await fetch("/api/notion/resolve-conflict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: conflict.eventId,
          resolution,
          ...(mergedFields ? { mergedFields } : {}),
        }),
      });
      if (!res.ok) {
        toast("Impossible de résoudre ce conflit.");
        return;
      }

      // Rafraîchit l'état Notion
      const dashRes = await fetch("/api/notion/sync", { cache: "no-store" });
      if (dashRes.ok) {
        const nextDash = (await dashRes.json()) as NotionDashboardState;
        setDashboard(nextDash);
      }
      toast("Conflit résolu et enregistré.");
    } catch {
      toast("Erreur réseau lors de la résolution.");
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* En-tête mode + bouton sync */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-3 py-0.5 text-xs font-semibold text-[#7BA4FF]">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {dashboard.mode === "live" ? "Notion Live API" : "Miroir local fidèle"}
              </span>
            </span>
            <span className="text-xs text-[var(--mute)]">
              Dernière sync : {dashboard.lastSyncedAt.slice(0, 16).replace("T", " ")}
            </span>
          </div>
          <p className="m-0 text-xs text-[var(--mute)]">
            {dashboard.pendingCount} en attente · {dashboard.conflictCount} conflit(s) ·{" "}
            {dashboard.errorCount} erreur(s)
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncNow()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{syncing ? "Synchronisation..." : "Synchroniser maintenant"}</span>
          </button>
        ) : null}
      </div>

      {/* 4 cartes bases Notion */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboard.databases.map((db) => (
          <article
            key={db.key}
            className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 font-display text-sm font-bold text-[var(--txt)]">
                {db.label}
              </h3>
              <span className="font-display text-xl font-extrabold tabular-nums text-[var(--accent)]">
                {db.count}
              </span>
            </div>
            <ul className="mt-2 mb-0 list-none space-y-1 p-0 text-xs text-[var(--mute)]">
              {db.sampleTitles.map((t) => (
                <li key={t} className="truncate">
                  · {t}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      {/* Résolution de conflits côte-à-côte */}
      {dashboard.conflicts.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#F5B041]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <span>
              Conflits ou erreurs de synchronisation à arbitrer ({dashboard.conflicts.length})
            </span>
          </div>

          {dashboard.conflicts.map((conflict) => (
            <div
              key={conflict.eventId}
              className="space-y-4 rounded-2xl border border-[var(--orange)]/50 bg-[var(--card)] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="m-0 font-display text-base font-bold text-[var(--txt)]">
                  {conflict.eventTitle}
                </h4>
                <span className="rounded-full bg-[var(--orange)]/20 px-2.5 py-0.5 text-xs font-semibold text-[#F5B041]">
                  Conflit détecté
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg)]/50 p-3.5">
                  <div className="mb-2 text-xs font-bold text-[#7BA4FF]">
                    Version Portail Sankofa
                  </div>
                  <dl className="m-0 space-y-1 text-xs">
                    {formatRecordFields(conflict.portal).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <dt className="text-[var(--mute)]">{k}</dt>
                        <dd className="m-0 font-medium text-[var(--txt)]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="rounded-xl border border-white/20 bg-[var(--bg)]/50 p-3.5">
                  <div className="mb-2 text-xs font-bold text-[#FDE68A]">
                    Version Notion
                  </div>
                  <dl className="m-0 space-y-1 text-xs">
                    {formatRecordFields(conflict.notion).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <dt className="text-[var(--mute)]">{k}</dt>
                        <dd className="m-0 font-medium text-[var(--txt)]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              {isAdmin ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={resolvingId === conflict.eventId}
                    onClick={() => void handleResolveConflict(conflict, "keep_portal")}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Garder Portail</span>
                  </button>
                  <button
                    type="button"
                    disabled={resolvingId === conflict.eventId}
                    onClick={() => void handleResolveConflict(conflict, "keep_notion")}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 px-3.5 text-xs font-semibold text-[var(--txt)]"
                  >
                    <span>Garder Notion</span>
                  </button>
                  <button
                    type="button"
                    disabled={resolvingId === conflict.eventId}
                    onClick={() => void handleResolveConflict(conflict, "merge")}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--palme)] px-3.5 text-xs font-semibold text-white"
                  >
                    <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Fusionner</span>
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </section>
      ) : (
        <div className="rounded-2xl border border-[var(--palme)]/40 bg-[var(--palme)]/10 p-4 text-xs text-[#6EE7B7]">
          Aucun conflit détecté entre le portail Sankofa et Notion.
        </div>
      )}

      {/* Journal sync_logs */}
      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
        <h3 className="m-0 font-display text-base font-bold text-[var(--txt)]">
          Journal des synchronisations (sync_logs)
        </h3>
        {dashboard.recentLogs.length === 0 ? (
          <p className="m-0 text-xs text-[var(--mute)]">
            Aucune synchronisation récente enregistrée.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Entité</th>
                  <th className="py-2 pr-3">Sens</th>
                  <th className="py-2 pr-3">Statut</th>
                  <th className="py-2">Détail</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.recentLogs.map((log) => (
                  <tr key={log.id} className="border-b border-[var(--line)]/50">
                    <td className="py-2 pr-3 tabular-nums text-[var(--mute)]">
                      {log.createdAt.slice(0, 16).replace("T", " ")}
                    </td>
                    <td className="py-2 pr-3 font-medium text-[var(--txt)]">
                      {log.entity}
                    </td>
                    <td className="py-2 pr-3 text-[var(--mute)]">{log.direction}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[0.68rem] font-semibold ${
                          log.status === "success"
                            ? "bg-[var(--palme)]/20 text-[#3DD598]"
                            : log.status === "conflict"
                              ? "bg-[var(--orange)]/20 text-[#F5B041]"
                              : "bg-[var(--alert)]/20 text-[#FCA5A5]"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2 text-[var(--mute)]">
                      {log.errorMessage ?? log.idempotencyKey.slice(0, 14)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
