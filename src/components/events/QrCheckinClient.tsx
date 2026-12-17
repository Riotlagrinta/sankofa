"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  QrCode,
  RefreshCw,
  Wifi,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";
import type { AgeGroup, Community, EventItem, Gender } from "@/types/domain";

const OFFLINE_STORAGE_KEY = "sankofa-offline-checkins";

interface QueuedCheckinRecord {
  eventId: string;
  clientCheckinId: string;
  ageGroup: AgeGroup;
  gender: Gender;
  checkedAt: string;
}

const AGE_OPTIONS: Array<{ value: AgeGroup; label: string }> = [
  { value: "under_15", label: fr.ageGroup.under_15 },
  { value: "15_24", label: fr.ageGroup["15_24"] },
  { value: "25_30", label: fr.ageGroup["25_30"] },
  { value: "over_30", label: fr.ageGroup.over_30 },
];

const GENDER_OPTIONS: Array<{ value: Gender; label: string }> = [
  { value: "female", label: fr.gender.female },
  { value: "male", label: fr.gender.male },
  { value: "non_binary", label: fr.gender.non_binary },
  { value: "prefer_not_to_say", label: fr.gender.prefer_not_to_say },
];

function createUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `chk-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function readOfflineQueue(): QueuedCheckinRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as QueuedCheckinRecord[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: QueuedCheckinRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Stockage local indisponible
  }
}

export interface QrCheckinClientProps {
  event: EventItem;
  community?: Community | null;
}

function subscribeOnline(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function QrCheckinClient({ event, community }: QrCheckinClientProps) {
  const { toast } = useToast();

  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(null);
  const [gender, setGender] = useState<Gender | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [queue, setQueue] = useState<QueuedCheckinRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<{
    kind: "success" | "offline" | "error";
    message: string;
  } | null>(null);
  const [sessionCount, setSessionCount] = useState(0);

  const eventPendingQueue = queue.filter((q) => q.eventId === event.id);

  const syncPendingQueue = useCallback(
    async (silent = false) => {
      const current = readOfflineQueue();
      const forEvent = current.filter((item) => item.eventId === event.id);
      if (forEvent.length === 0 || syncing) return;

      setSyncing(true);
      try {
        const res = await fetch(
          `/api/events/${encodeURIComponent(event.id)}/checkin`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: forEvent.map((q) => ({
                clientCheckinId: q.clientCheckinId,
                ageGroup: q.ageGroup,
                gender: q.gender,
                checkedAt: q.checkedAt,
              })),
            }),
          },
        );

        if (!res.ok) {
          if (!silent) {
            toast("Synchronisation impossible pour le moment.");
          }
          return;
        }

        const remaining = readOfflineQueue().filter((item) => item.eventId !== event.id);
        writeOfflineQueue(remaining);
        setQueue(remaining);
        setLastFeedback({
          kind: "success",
          message: `${forEvent.length} saisie(s) hors-ligne synchronisée(s) avec succès.`,
        });
        toast(`${forEvent.length} émargement(s) synchronisé(s).`);
      } catch {
        if (!silent) {
          toast("Réseau toujours indisponible.");
        }
      } finally {
        setSyncing(false);
      }
    },
    [event.id, syncing, toast],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQueue(readOfflineQueue());
    }, 0);

    const handleOnline = () => {
      void syncPendingQueue(true);
    };

    window.addEventListener("online", handleOnline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
    };
  }, [syncPendingQueue]);

  const queueOfflineRecord = (record: QueuedCheckinRecord) => {
    const updated = [...readOfflineQueue(), record];
    writeOfflineQueue(updated);
    setQueue(updated);
    setSessionCount((c) => c + 1);
    setAgeGroup(null);
    setGender(null);
    setConsentAccepted(false);
    setLastFeedback({
      kind: "offline",
      message:
        "Saisie enregistrée localement sur cet appareil. Elle sera envoyée dès le retour du réseau.",
    });
    toast("Enregistré hors-ligne.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ageGroup || !gender || !consentAccepted || submitting) return;

    const record: QueuedCheckinRecord = {
      eventId: event.id,
      clientCheckinId: createUuid(),
      ageGroup,
      gender,
      checkedAt: new Date().toISOString(),
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueOfflineRecord(record);
      return;
    }

    setSubmitting(true);
    setLastFeedback(null);

    try {
      const res = await fetch(
        `/api/events/${encodeURIComponent(event.id)}/checkin`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientCheckinId: record.clientCheckinId,
            ageGroup: record.ageGroup,
            gender: record.gender,
            checkedAt: record.checkedAt,
          }),
        },
      );

      if (res.status >= 500) {
        queueOfflineRecord(record);
        return;
      }

      const data = (await res.json().catch(() => null)) as {
        totalCheckins?: number;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setLastFeedback({
          kind: "error",
          message:
            data?.error?.message ?? "Le check-in est fermé ou impossible pour cet événement.",
        });
        return;
      }

      setSessionCount((c) => c + 1);
      setAgeGroup(null);
      setGender(null);
      setConsentAccepted(false);
      setLastFeedback({
        kind: "success",
        message: `Présence enregistrée (${data?.totalCheckins ?? sessionCount + 1} au total). Merci !`,
      });
      toast("Check-in validé !");
    } catch {
      queueOfflineRecord(record);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[560px] space-y-5">
      {/* En-tête événement */}
      <section className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-3 py-1 text-xs font-semibold text-[#7BA4FF]">
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Émargement express · 10 secondes</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isOnline
                ? "border-[var(--palme)]/40 bg-[var(--palme)]/15 text-[#3DD598]"
                : "border-[var(--orange)]/50 bg-[var(--orange)]/15 text-[#F5B041]"
            }`}
          >
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                <span>En ligne</span>
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hors-ligne</span>
              </>
            )}
          </span>
        </div>

        <h1 className="m-0 mt-3 font-display text-2xl font-extrabold text-[var(--txt)]">
          {event.title}
        </h1>
        <p className="m-0 mt-1 text-xs text-[var(--mute)]">
          {community?.name ?? "Institut français du Togo"} · {event.locationName}
        </p>
        <p className="m-0 mt-2 text-xs text-[var(--mute)]">
          Anonyme et conforme : aucune donnée nominative n&apos;est demandée lors du
          check-in rapide.
        </p>
      </section>

      {/* Bannière file hors-ligne */}
      {!isOnline || eventPendingQueue.length > 0 ? (
        <section
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--orange)]/50 bg-[var(--orange)]/15 p-4 text-xs text-[#FDE68A]"
        >
          <div className="flex items-center gap-2 font-semibold">
            <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {!isOnline
                ? `Hors-ligne : ${eventPendingQueue.length} saisie(s) en attente`
                : `${eventPendingQueue.length} saisie(s) en attente de synchronisation`}
            </span>
          </div>
          <button
            type="button"
            disabled={syncing || eventPendingQueue.length === 0 || !isOnline}
            onClick={() => void syncPendingQueue(false)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{syncing ? "Synchronisation..." : "Synchroniser"}</span>
          </button>
        </section>
      ) : null}

      {/* Formulaire 2 étapes sur un écran (cibles >= 48px) */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5"
      >
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2.5 font-display text-sm font-bold text-[var(--txt)]">
            1 · Votre tranche d&apos;âge
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            {AGE_OPTIONS.map((opt) => {
              const selected = ageGroup === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAgeGroup(opt.value)}
                  aria-pressed={selected}
                  className={`min-h-[52px] cursor-pointer rounded-xl border px-3 text-sm font-semibold transition-colors ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-[var(--bg)]/50 text-[var(--txt)] hover:border-[var(--accent)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2.5 font-display text-sm font-bold text-[var(--txt)]">
            2 · Genre
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            {GENDER_OPTIONS.map((opt) => {
              const selected = gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(opt.value)}
                  aria-pressed={selected}
                  className={`min-h-[52px] cursor-pointer rounded-xl border px-3 text-sm font-semibold transition-colors ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-[var(--bg)]/50 text-[var(--txt)] hover:border-[var(--accent)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2.5 font-display text-sm font-bold text-[var(--txt)]">
            3 · Consentement statistique anonyme
          </legend>
          <div className="flex min-h-[48px] items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)]/50 p-3.5 text-xs leading-relaxed text-[var(--txt)] transition-colors hover:border-[var(--accent)]">
            <input
              id="checkin-consent"
              type="checkbox"
              required
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-[var(--palme)]"
            />
            <label htmlFor="checkin-consent" className="cursor-pointer">
              J&apos;accepte l&apos;enregistrement anonyme de ma tranche d&apos;âge et de
              mon genre à des fins de bilan statistique (aucune donnée nominative
              conservée).{" "}
              <Link
                href="/confidentialite"
                className="font-semibold text-[var(--accent)] underline hover:opacity-80"
              >
                En savoir plus
              </Link>
            </label>
          </div>
        </fieldset>

        {lastFeedback ? (
          <div
            aria-live="polite"
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              lastFeedback.kind === "success"
                ? "border-[var(--palme)]/50 bg-[var(--palme)]/15 text-[#6EE7B7]"
                : lastFeedback.kind === "offline"
                  ? "border-[var(--orange)]/50 bg-[var(--orange)]/15 text-[#FDE68A]"
                  : "border-[var(--alert)]/50 bg-[var(--alert)]/20 text-[#FCA5A5]"
            }`}
          >
            {lastFeedback.kind === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{lastFeedback.message}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!ageGroup || !gender || !consentAccepted || submitting}
          className="inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--palme)] px-5 font-display text-base font-bold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting ? "Enregistrement..." : "Valider ma présence"}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3 text-xs text-[var(--mute)]">
          <span>Saisies validées sur cet écran : {sessionCount}</span>
          <Link href="/agenda" className="font-semibold text-[var(--accent)] no-underline hover:underline">
            Retour à l&apos;agenda
          </Link>
        </div>
      </form>
    </div>
  );
}
