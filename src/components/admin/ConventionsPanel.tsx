"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  Copy,
  FileDown,
  Mail,
  Plus,
  X,
} from "lucide-react";
import { ConventionProgressBar } from "@/components/charts/SvgCharts";
import { useToast } from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";
import type {
  Community,
  Convention,
  ConventionOverrideStatus,
} from "@/types/domain";

export interface ConventionsPanelProps {
  conventions: Convention[];
  communities: Community[];
  isAdmin: boolean;
  onConventionsChange: (next: Convention[]) => void;
}

export function ConventionsPanel({
  conventions,
  communities,
  isAdmin,
  onConventionsChange,
}: ConventionsPanelProps) {
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<"list" | "timeline">("list");
  const [showCreate, setShowCreate] = useState(false);

  // Formulaire nouvelle convention
  const [communityId, setCommunityId] = useState(communities[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState(() => {
    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [renewalNotes, setRenewalNotes] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Aperçu courriel de relance
  const [reminderPreview, setReminderPreview] = useState<{
    to: string | null;
    phone: string | null;
    subject: string;
    body: string;
  } | null>(null);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...conventions].sort((a, b) => a.daysRemaining - b.daysRemaining),
    [conventions],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || creating) return;
    setCreateError(null);
    setCreating(true);

    try {
      const res = await fetch("/api/conventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communityId,
          title: title.trim(),
          startsAt,
          expiresAt,
          renewalNotes: renewalNotes.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        convention?: Convention;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.convention) {
        setCreateError(data?.error?.message ?? "Impossible de créer la convention.");
        return;
      }

      onConventionsChange([data.convention, ...conventions]);
      setTitle("");
      setRenewalNotes("");
      setShowCreate(false);
      toast("Convention ajoutée.");
    } catch {
      setCreateError("Erreur réseau lors de la création.");
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (
    conv: Convention,
    statusOverride: ConventionOverrideStatus,
  ) => {
    if (!isAdmin || busyId) return;
    setBusyId(conv.id);
    try {
      const res = await fetch(`/api/conventions/${encodeURIComponent(conv.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOverride }),
      });
      const data = (await res.json().catch(() => null)) as {
        convention?: Convention;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.convention) {
        toast(data?.error?.message ?? "Mise à jour impossible.");
        return;
      }

      onConventionsChange(
        conventions.map((c) => (c.id === conv.id ? data.convention! : c)),
      );
      toast(`Statut mis à jour : ${fr.conventionStatus[data.convention.computedStatus]}.`);
    } catch {
      toast("Erreur réseau.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSignedPdf = async (conv: Convention) => {
    setBusyId(conv.id);
    try {
      const res = await fetch(
        `/api/conventions/${encodeURIComponent(conv.id)}/signed-url`,
        { cache: "no-store" },
      );
      const data = (await res.json().catch(() => null)) as {
        url?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.url) {
        toast(data?.error?.message ?? "Aucun document PDF rattaché à cette convention.");
        return;
      }

      window.open(data.url, "_blank", "noopener,noreferrer");
      toast("Lien signé généré (accès journalisé dans l'audit).");
    } catch {
      toast("Erreur réseau lors de la récupération du PDF.");
    } finally {
      setBusyId(null);
    }
  };

  const handlePrepareReminder = async (conv: Convention) => {
    if (!isAdmin || busyId) return;
    setBusyId(conv.id);
    try {
      const res = await fetch(`/api/conventions/${encodeURIComponent(conv.id)}/remind`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => null)) as {
        convention?: Convention;
        emailDraft?: {
          to: string | null;
          phone: string | null;
          subject: string;
          body: string;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.emailDraft) {
        toast(data?.error?.message ?? "Impossible de préparer la relance.");
        return;
      }

      if (data.convention) {
        onConventionsChange(
          conventions.map((c) => (c.id === conv.id ? data.convention! : c)),
        );
      }
      setReminderPreview(data.emailDraft);
      setCopiedReminder(false);
      toast("Courriel de relance prêt à copier/envoyer.");
    } catch {
      toast("Erreur réseau lors de la préparation de la relance.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-full border border-[var(--line)] bg-[var(--card)] p-1"
          role="group"
          aria-label="Vue des conventions"
        >
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`min-h-[38px] cursor-pointer rounded-full border-0 px-3.5 text-xs font-semibold ${
              viewMode === "list"
                ? "bg-[var(--accent)] text-white"
                : "bg-transparent text-[var(--mute)]"
            }`}
          >
            Liste &amp; Actions
          </button>
          <button
            type="button"
            onClick={() => setViewMode("timeline")}
            aria-pressed={viewMode === "timeline"}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border-0 px-3.5 text-xs font-semibold ${
              viewMode === "timeline"
                ? "bg-[var(--accent)] text-white"
                : "bg-transparent text-[var(--mute)]"
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Frise des échéances 12 mois</span>
          </button>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{showCreate ? "Fermer le formulaire" : "Nouvelle convention"}</span>
          </button>
        ) : null}
      </div>

      {showCreate && isAdmin ? (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-3 rounded-2xl border border-[var(--accent)]/40 bg-[var(--card)] p-4"
        >
          <h3 className="m-0 font-display text-base font-bold text-[var(--txt)]">
            Enregistrer une nouvelle convention IFT
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="conv-com" className="block text-xs font-semibold text-[var(--txt)]">
                Communauté partenaire
              </label>
              <select
                id="conv-com"
                value={communityId}
                onChange={(e) => setCommunityId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
              >
                {communities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-title" className="block text-xs font-semibold text-[var(--txt)]">
                Intitulé de la convention
              </label>
              <input
                id="conv-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Convention annuelle IFT × Lomé Dev Girls"
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-start" className="block text-xs font-semibold text-[var(--txt)]">
                Date de début
              </label>
              <input
                id="conv-start"
                type="date"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-end" className="block text-xs font-semibold text-[var(--txt)]">
                Date d&apos;expiration
              </label>
              <input
                id="conv-end"
                type="date"
                required
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="conv-notes" className="block text-xs font-semibold text-[var(--txt)]">
              Notes de suivi
            </label>
            <input
              id="conv-notes"
              type="text"
              value={renewalNotes}
              onChange={(e) => setRenewalNotes(e.target.value)}
              placeholder="Conditions d'accès salle, engagements..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
            />
          </div>
          {createError ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/15 p-3 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{createError}</span>
            </div>
          ) : null}
          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-[var(--palme)] px-5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {creating ? "Création..." : "Créer la convention"}
          </button>
        </form>
      ) : null}

      {/* Vue Frise 12 mois */}
      {viewMode === "timeline" ? (
        <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5">
          <h3 className="m-0 font-display text-base font-bold text-[var(--txt)]">
            Horizon des échéances sur 12 mois (365 jours)
          </h3>
          <div className="space-y-4">
            {sorted.map((conv) => {
              const clamped = Math.max(0, Math.min(365, conv.daysRemaining));
              const pct = Math.round((clamped / 365) * 100);
              const tone =
                conv.computedStatus === "expired" || conv.daysRemaining <= 15
                  ? "red"
                  : conv.computedStatus === "expiring_soon" ||
                      conv.computedStatus === "negotiating"
                    ? "orange"
                    : "green";

              return (
                <div key={conv.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <strong className="text-[var(--txt)]">
                      {conv.communityName ?? conv.title}
                    </strong>
                    <span className="tabular-nums text-[var(--mute)]">
                      {conv.daysRemaining < 0
                        ? `Expirée depuis ${Math.abs(conv.daysRemaining)} j`
                        : `${conv.daysRemaining} j restant(s)`}{" "}
                      · {fr.conventionStatus[conv.computedStatus]}
                    </span>
                  </div>
                  <ConventionProgressBar
                    percentage={pct}
                    tone={tone}
                    label={`${conv.title} : ${conv.daysRemaining} jours restants`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Liste détaillée */}
      {viewMode === "list" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {sorted.map((conv) => {
            const pct = Math.max(4, Math.min(100, Math.round((conv.daysRemaining / 365) * 100)));
            const tone =
              conv.computedStatus === "expired" || conv.daysRemaining <= 15
                ? "red"
                : conv.computedStatus === "expiring_soon" ||
                    conv.computedStatus === "negotiating"
                  ? "orange"
                  : "green";

            return (
              <article
                key={conv.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="m-0 font-display text-base font-bold text-[var(--txt)]">
                        {conv.title}
                      </h3>
                      <p className="m-0 text-xs text-[var(--mute)]">
                        {conv.communityName ?? "Partenaire IFT"} · {conv.startsAt} → {conv.expiresAt}
                      </p>
                    </div>
                    <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[0.7rem] font-semibold text-[var(--txt)]">
                      {fr.conventionStatus[conv.computedStatus]}
                    </span>
                  </div>

                  <ConventionProgressBar
                    percentage={pct}
                    tone={tone}
                    label={`Progression échéance ${conv.title}`}
                  />

                  <p className="m-0 text-xs text-[var(--mute)]">
                    {conv.daysRemaining < 0
                      ? `⚠ Expirée depuis ${Math.abs(conv.daysRemaining)} jour(s).`
                      : `Échéance dans ${conv.daysRemaining} jour(s).`}{" "}
                    {conv.renewalNotes}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
                  <button
                    type="button"
                    disabled={busyId === conv.id}
                    onClick={() => void handleSignedPdf(conv)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3 text-xs font-semibold text-[var(--txt)] hover:border-[var(--accent)]"
                  >
                    <FileDown className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>Télécharger PDF sécurisé</span>
                  </button>

                  {isAdmin ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === conv.id}
                        onClick={() => void handlePrepareReminder(conv)}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Préparer relance</span>
                      </button>

                      <select
                        aria-label={`Changer le statut manuel de ${conv.title}`}
                        value={conv.statusOverride ?? "auto"}
                        disabled={busyId === conv.id}
                        onChange={(e) => {
                          const val = e.target.value;
                          void handleStatusChange(
                            conv,
                            val === "auto" ? null : (val as ConventionOverrideStatus),
                          );
                        }}
                        className="min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 text-xs text-[var(--txt)]"
                      >
                        <option value="auto">Calcul auto</option>
                        <option value="negotiating">En négociation</option>
                        <option value="archived">Archivée</option>
                      </select>
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {/* Modale aperçu courriel de relance */}
      {reminderPreview ? (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReminderPreview(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Aperçu du courriel de relance de convention"
            className="w-full max-w-[560px] space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 font-display text-base font-bold text-white">
                Courriel de relance prêt à envoyer
              </h3>
              <button
                type="button"
                onClick={() => setReminderPreview(null)}
                aria-label="Fermer l'aperçu de relance"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-xs">
              <div>
                <span className="text-[#AEBBDD]">Destinataire : </span>
                <strong>{reminderPreview.to ?? "Contact partenaire"}</strong>
                {reminderPreview.phone ? ` · ${reminderPreview.phone}` : ""}
              </div>
              <div className="mt-1">
                <span className="text-[#AEBBDD]">Objet : </span>
                <strong>{reminderPreview.subject}</strong>
              </div>
            </div>

            <pre className="m-0 max-h-[260px] overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/15 bg-black/25 p-3 font-sans text-xs leading-relaxed text-white">
              {reminderPreview.body}
            </pre>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `Objet : ${reminderPreview.subject}\n\n${reminderPreview.body}`,
                    );
                    setCopiedReminder(true);
                    toast("Message de relance copié.");
                  } catch {
                    toast("Copie impossible.");
                  }
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white"
              >
                {copiedReminder ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copiedReminder ? "Copié !" : "Copier le message"}</span>
              </button>
              {reminderPreview.to ? (
                <a
                  href={`mailto:${encodeURIComponent(reminderPreview.to)}?subject=${encodeURIComponent(reminderPreview.subject)}&body=${encodeURIComponent(reminderPreview.body)}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white no-underline"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Ouvrir dans Messagerie</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
