"use client";

import React, { useMemo, useState } from "react";
import { Shield } from "lucide-react";
import type { AuditLog } from "@/types/domain";

export interface AuditLogTableProps {
  initialLogs: AuditLog[];
  totalCount: number;
}

export function AuditLogTable({ initialLogs, totalCount }: AuditLogTableProps) {
  const [logs, setLogs] = useState<AuditLog[]>(initialLogs);
  const [total, setTotal] = useState(totalCount);
  const [page, setPage] = useState(1);
  const [filterText, setFilterText] = useState("");
  const [loading, setLoading] = useState(false);

  const loadPage = async (nextPage: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/audit-logs?page=${nextPage}&limit=25`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: AuditLog[]; total?: number };
      if (data.items) {
        setLogs(data.items);
        setPage(nextPage);
        if (typeof data.total === "number") setTotal(data.total);
      }
    } finally {
      setLoading(false);
    }
  };

  const visibleLogs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.entity.toLowerCase().includes(q),
    );
  }, [filterText, logs]);

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <h3 className="m-0 font-display text-base font-bold text-[var(--txt)]">
            Journal d&apos;audit immuable ({total} entrées)
          </h3>
        </div>

        <input
          type="search"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filtrer par action, acteur ou entité..."
          aria-label="Filtrer le journal d'audit"
          className="min-h-[42px] w-full max-w-[280px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs text-[var(--txt)]"
        />
      </div>

      {visibleLogs.length === 0 ? (
        <p className="m-0 py-6 text-center text-xs text-[var(--mute)]">
          Aucune entrée d&apos;audit ne correspond à ce filtre.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                <th className="py-2 pr-3">Horodatage</th>
                <th className="py-2 pr-3">Acteur</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2">Entité</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.map((log) => (
                <tr key={log.id} className="border-b border-[var(--line)]/50">
                  <td className="py-2 pr-3 tabular-nums text-[var(--mute)]">
                    {log.createdAt.slice(0, 19).replace("T", " ")}
                  </td>
                  <td className="py-2 pr-3 font-medium text-[var(--txt)]">
                    {log.actorName}{" "}
                    <span className="text-[var(--mute)]">({log.actorRole})</span>
                  </td>
                  <td className="py-2 pr-3 font-mono text-[0.72rem] text-[#7BA4FF]">
                    {log.action}
                  </td>
                  <td className="py-2 text-[var(--mute)]">
                    {log.entity} · {log.entityId.slice(0, 8)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 text-xs">
        <span className="text-[var(--mute)]">Page {page}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => void loadPage(page - 1)}
            className="min-h-[38px] cursor-pointer rounded-lg border border-[var(--line)] px-3 text-[var(--txt)] disabled:opacity-40"
          >
            Précédent
          </button>
          <button
            type="button"
            disabled={page * 25 >= total || loading}
            onClick={() => void loadPage(page + 1)}
            className="min-h-[38px] cursor-pointer rounded-lg border border-[var(--line)] px-3 text-[var(--txt)] disabled:opacity-40"
          >
            Suivant
          </button>
        </div>
      </div>
    </section>
  );
}
