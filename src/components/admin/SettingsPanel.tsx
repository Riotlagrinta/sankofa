"use client";

import React, { useState } from "react";
import { Save, Sliders } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import type { Goal, PortalSettings } from "@/types/domain";

export interface SettingsPanelProps {
  initialSettings: PortalSettings;
  initialGoals: Goal[];
  isAdmin: boolean;
}

export function SettingsPanel({
  initialSettings,
  initialGoals,
  isAdmin,
}: SettingsPanelProps) {
  const { toast } = useToast();

  const [brandName, setBrandName] = useState(initialSettings.brandName);
  const [alertDaysText, setAlertDaysText] = useState(
    initialSettings.conventionAlertDays.join(", "),
  );
  const [youthGoal, setYouthGoal] = useState(
    String(
      initialGoals.find((g) => g.metric === "youth_15_30_pct")?.targetValue ?? 60,
    ),
  );
  const [womenGoal, setWomenGoal] = useState(
    String(initialGoals.find((g) => g.metric === "women_pct")?.targetValue ?? 40),
  );
  const [tickerLines, setTickerLines] = useState(
    initialSettings.tickerMessages.map((m) => `${m.text} | ${m.href}`).join("\n"),
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || saving) return;

    const conventionAlertDays = alertDaysText
      .split(",")
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 365);

    const tickerMessages = tickerLines
      .split(/\r?\n/)
      .map((line, idx) => {
        const [rawText, rawHref] = line.split("|").map((p) => p.trim());
        if (!rawText || rawText.length < 3) return null;
        return {
          id: initialSettings.tickerMessages[idx]?.id ?? `tk-${idx + 1}`,
          text: rawText,
          href: rawHref || "/agenda",
        };
      })
      .filter((m): m is { id: string; text: string; href: string } => m !== null);

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            brandName: brandName.trim(),
            ...(conventionAlertDays.length > 0 ? { conventionAlertDays } : {}),
            tickerMessages,
          },
          goals: [
            { metric: "youth_15_30_pct", targetValue: Number(youthGoal) },
            { metric: "women_pct", targetValue: Number(womenGoal) },
          ],
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        toast(data?.error?.message ?? "Impossible d'enregistrer les paramètres.");
        return;
      }
      toast("Paramètres et objectifs d'inclusion mis à jour.");
    } catch {
      toast("Erreur réseau.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSave(e)}
      className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5"
    >
      <div className="flex items-center gap-2">
        <Sliders className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
        <h3 className="m-0 font-display text-base font-bold text-[var(--txt)]">
          Paramètres du portail &amp; Objectifs d&apos;inclusion
        </h3>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="set-brand" className="block text-xs font-semibold text-[var(--txt)]">
            Nom du portail
          </label>
          <input
            id="set-brand"
            type="text"
            disabled={!isAdmin}
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)] disabled:opacity-60"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="set-alerts" className="block text-xs font-semibold text-[var(--txt)]">
            Seuils d&apos;alerte conventions (jours, séparés par virgule)
          </label>
          <input
            id="set-alerts"
            type="text"
            disabled={!isAdmin}
            value={alertDaysText}
            onChange={(e) => setAlertDaysText(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)] disabled:opacity-60"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="set-youth" className="block text-xs font-semibold text-[var(--txt)]">
            Objectif jeunes 15–30 ans (%)
          </label>
          <input
            id="set-youth"
            type="number"
            min={0}
            max={100}
            disabled={!isAdmin}
            value={youthGoal}
            onChange={(e) => setYouthGoal(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)] disabled:opacity-60"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="set-women" className="block text-xs font-semibold text-[var(--txt)]">
            Objectif participation féminine (%)
          </label>
          <input
            id="set-women"
            type="number"
            min={0}
            max={100}
            disabled={!isAdmin}
            value={womenGoal}
            onChange={(e) => setWomenGoal(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)] disabled:opacity-60"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="set-ticker" className="block text-xs font-semibold text-[var(--txt)]">
          Messages du bandeau d&apos;annonces (1 par ligne : Texte | /lien)
        </label>
        <textarea
          id="set-ticker"
          rows={4}
          disabled={!isAdmin}
          value={tickerLines}
          onChange={(e) => setTickerLines(e.target.value)}
          className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs text-[var(--txt)] disabled:opacity-60"
        />
      </div>

      {isAdmin ? (
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saving ? "Enregistrement..." : "Enregistrer les réglages"}</span>
        </button>
      ) : (
        <p className="m-0 text-xs text-[var(--mute)]">
          Mode Direction (lecture seule) : modification réservée à l&apos;administrateur IFT.
        </p>
      )}
    </form>
  );
}
