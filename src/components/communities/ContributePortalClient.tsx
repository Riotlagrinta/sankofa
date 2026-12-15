"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useSession, useToast } from "@/components/providers/AppProviders";
import type { Community, CommunityProposal, ProposalType } from "@/types/domain";

export interface ContributePortalClientProps {
  communities: Community[];
  initialSlug?: string;
  tokenFromUrl?: string;
  connectedFromUrl?: boolean;
}

export function ContributePortalClient({
  communities,
  initialSlug,
  tokenFromUrl,
  connectedFromUrl,
}: ContributePortalClientProps) {
  const { actor, refreshSession } = useSession();
  const { toast } = useToast();

  const defaultSlug =
    communities.find((c) => c.slug === initialSlug)?.slug ??
    communities.find((c) => c.id === actor.communityId)?.slug ??
    communities[0]?.slug ??
    "";

  const [selectedSlug, setSelectedSlug] = useState(defaultSlug);
  const [magicEmail, setMagicEmail] = useState("");
  const [magicStatus, setMagicStatus] = useState<
    "idle" | "loading" | "sent" | "error"
  >("idle");
  const [magicError, setMagicError] = useState<string | null>(null);
  const [previewMagicUrl, setPreviewMagicUrl] = useState<string | null>(null);
  const [tokenValidating, setTokenValidating] = useState(Boolean(tokenFromUrl));
  const [tokenMessage, setTokenMessage] = useState<string | null>(
    connectedFromUrl ? "Connexion par lien magique confirmée." : null,
  );

  // Formulaire de proposition
  const [proposalType, setProposalType] = useState<ProposalType>("profile_update");
  const [description, setDescription] = useState("");
  const [memberCount, setMemberCount] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventLocation, setEventLocation] = useState("Médiathèque de l'IFT");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedProposal, setSubmittedProposal] =
    useState<CommunityProposal | null>(null);

  const [proposals, setProposals] = useState<CommunityProposal[]>([]);
  const [loadingProposals, setLoadingProposals] = useState(false);

  const selectedCommunity = useMemo(
    () => communities.find((c) => c.slug === selectedSlug) ?? null,
    [communities, selectedSlug],
  );

  const canPropose = actor.role === "member" || actor.role === "admin";

  // Validation automatique si ?token= présent dans l'URL
  useEffect(() => {
    if (!tokenFromUrl) return;
    let active = true;
    const verify = async () => {
      try {
        setTokenValidating(true);
        const res = await fetch(
          `/api/auth/magic-link?token=${encodeURIComponent(tokenFromUrl)}`,
          {
            method: "GET",
            headers: { Accept: "application/json" },
            cache: "no-store",
          },
        );
        if (!active) return;
        if (!res.ok) {
          setTokenMessage("Ce lien magique est invalide ou a expiré. Demandez-en un nouveau.");
          return;
        }
        await refreshSession();
        setTokenMessage("Session membre activée avec succès.");
        toast("Connexion membre validée.");
      } catch {
        if (active) {
          setTokenMessage("Erreur réseau lors de la validation du lien magique.");
        }
      } finally {
        if (active) setTokenValidating(false);
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [refreshSession, toast, tokenFromUrl]);

  // Chargement des propositions de la communauté si connecté
  useEffect(() => {
    if (!canPropose || !selectedSlug) {
      return;
    }
    let active = true;
    const load = async () => {
      try {
        setLoadingProposals(true);
        const res = await fetch(
          `/api/communities/${encodeURIComponent(selectedSlug)}/proposals`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          if (active) setProposals([]);
          return;
        }
        const data = (await res.json()) as { proposals?: CommunityProposal[] };
        if (active) setProposals(data.proposals ?? []);
      } catch {
        if (active) setProposals([]);
      } finally {
        if (active) setLoadingProposals(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [canPropose, selectedSlug, submittedProposal]);

  const handleRequestMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (magicStatus === "loading") return;
    setMagicStatus("loading");
    setMagicError(null);
    setPreviewMagicUrl(null);

    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: magicEmail.trim(),
          communitySlug: selectedSlug || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        previewMagicLink?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setMagicStatus("error");
        setMagicError(
          data?.error?.message ?? "Impossible de préparer le lien de connexion.",
        );
        return;
      }

      setMagicStatus("sent");
      if (data?.previewMagicLink) {
        setPreviewMagicUrl(data.previewMagicLink);
      }
      toast(data?.message ?? "Lien magique préparé.");
    } catch {
      setMagicStatus("error");
      setMagicError("Connexion réseau indisponible.");
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlug || submitting) return;
    setSubmitError(null);

    let payload: Record<string, unknown> = {};
    if (proposalType === "profile_update") {
      if (!description.trim() && !memberCount.trim()) {
        setSubmitError("Renseignez une description ou un nouvel effectif de membres.");
        return;
      }
      payload = {
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(memberCount.trim() ? { memberCount: Number(memberCount) } : {}),
      };
    } else if (proposalType === "new_event") {
      if (eventTitle.trim().length < 3 || !eventDate) {
        setSubmitError("Indiquez un titre (3 caractères min) et une date d'événement.");
        return;
      }
      payload = {
        title: eventTitle.trim(),
        eventDate,
        locationName: eventLocation.trim() || "IFT Lomé",
        description: description.trim(),
      };
    } else {
      if (!photoUrl.trim() || !photoCaption.trim()) {
        setSubmitError("Indiquez l'URL de la photo et sa légende.");
        return;
      }
      if (!consentConfirmed) {
        setSubmitError(
          "Confirmez le consentement à l'image des personnes photographiées avant envoi.",
        );
        return;
      }
      payload = {
        url: photoUrl.trim(),
        caption: photoCaption.trim(),
        consentConfirmed: true,
      };
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/communities/${encodeURIComponent(selectedSlug)}/proposals`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ proposalType, payload }),
        },
      );
      const data = (await res.json().catch(() => null)) as {
        proposal?: CommunityProposal;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.proposal) {
        setSubmitError(
          data?.error?.message ?? "Impossible d'envoyer cette proposition.",
        );
        return;
      }

      setSubmittedProposal(data.proposal);
      setDescription("");
      setMemberCount("");
      setEventTitle("");
      setPhotoUrl("");
      setPhotoCaption("");
      setConsentConfirmed(false);
      toast("Proposition envoyée à l'équipe IFT pour validation.");
    } catch {
      setSubmitError("Erreur réseau lors de l'envoi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.15fr]">
      {/* Colonne 1 : Authentification Lien Magique */}
      <section className="space-y-4 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
            Accès responsable par lien magique
          </h2>
        </div>

        <p className="m-0 text-xs leading-relaxed text-[var(--mute)]">
          Connectez-vous sans mot de passe pour proposer une mise à jour de fiche,
          un événement ou une photo pour votre communauté.
        </p>

        {tokenValidating ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 p-3 text-xs text-[var(--txt)]">
            Validation du lien magique en cours...
          </div>
        ) : null}

        {tokenMessage ? (
          <div className="rounded-xl border border-[var(--palme)]/45 bg-[var(--palme)]/15 p-3 text-xs text-[#6EE7B7]">
            {tokenMessage}
          </div>
        ) : null}

        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--txt)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Session active : {actor.fullName}</span>
          </div>
          <p className="m-0 mt-1 text-[var(--mute)]">
            Rôle : <strong>{actor.role}</strong>
            {actor.email ? ` · ${actor.email}` : ""}
          </p>
        </div>

        <form onSubmit={(e) => void handleRequestMagicLink(e)} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="magic-community"
              className="block text-xs font-semibold text-[var(--txt)]"
            >
              Communauté concernée
            </label>
            <select
              id="magic-community"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
            >
              {communities.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} ({c.domainLabel})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="magic-email"
              className="block text-xs font-semibold text-[var(--txt)]"
            >
              Courriel du responsable
            </label>
            <input
              id="magic-email"
              type="email"
              required
              value={magicEmail}
              onChange={(e) => setMagicEmail(e.target.value)}
              placeholder={selectedCommunity?.contactEmail ?? "contact@communaute.tg"}
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)] placeholder:text-[var(--mute)]"
            />
          </div>

          <button
            type="submit"
            disabled={magicStatus === "loading"}
            className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>
              {magicStatus === "loading"
                ? "Préparation du lien..."
                : "Recevoir un lien de connexion"}
            </span>
          </button>
        </form>

        {magicStatus === "error" && magicError ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/15 p-3 text-xs text-[#FCA5A5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{magicError}</span>
          </div>
        ) : null}

        {magicStatus === "sent" ? (
          <div className="space-y-2 rounded-xl border border-[var(--palme)]/45 bg-[var(--palme)]/15 p-3 text-xs text-[#6EE7B7]">
            <p className="m-0 font-semibold">Lien de connexion généré (valable 30 min).</p>
            {previewMagicUrl ? (
              <a
                href={previewMagicUrl}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--palme)] px-3 py-1.5 font-semibold text-white no-underline"
              >
                Activer ma session membre maintenant →
              </a>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Colonne 2 : Formulaire de proposition */}
      <section className="space-y-4 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
            Soumettre une proposition à l&apos;IFT
          </h2>
          {selectedCommunity ? (
            <Link
              href={`/communautes/${selectedCommunity.slug}`}
              className="text-xs font-semibold text-[var(--accent)] no-underline hover:underline"
            >
              Voir fiche {selectedCommunity.name}
            </Link>
          ) : null}
        </div>

        {!canPropose ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)]/40 p-5 text-sm text-[var(--mute)]">
            Connectez-vous via le lien magique ci-contre (ou sélectionnez le rôle{" "}
            <strong className="text-[var(--txt)]">Membre communauté</strong> dans la barre
            démo) pour envoyer une proposition.
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmitProposal(e)} className="space-y-4">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Type de proposition"
            >
              {(
                [
                  { value: "profile_update", label: "Mise à jour fiche" },
                  { value: "new_event", label: "Proposer un événement" },
                  { value: "photo_upload", label: "Déposer une photo" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setProposalType(item.value)}
                  aria-pressed={proposalType === item.value}
                  className={`min-h-[42px] cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    proposalType === item.value
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {proposalType === "profile_update" ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="prop-desc"
                    className="block text-xs font-semibold text-[var(--txt)]"
                  >
                    Nouvelle description / actualités de la communauté
                  </label>
                  <textarea
                    id="prop-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Décrivez vos nouveaux axes, projets ou partenariats..."
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-sm text-[var(--txt)] placeholder:text-[var(--mute)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="prop-members"
                    className="block text-xs font-semibold text-[var(--txt)]"
                  >
                    Effectif estimé des membres (optionnel)
                  </label>
                  <input
                    id="prop-members"
                    type="number"
                    min={1}
                    max={50000}
                    value={memberCount}
                    onChange={(e) => setMemberCount(e.target.value)}
                    placeholder="Ex. 180"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
                  />
                </div>
              </div>
            ) : null}

            {proposalType === "new_event" ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="prop-ev-title"
                    className="block text-xs font-semibold text-[var(--txt)]"
                  >
                    Titre de l&apos;événement proposé
                  </label>
                  <input
                    id="prop-ev-title"
                    type="text"
                    required
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="Ex. Atelier initiation Python & IA"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="prop-ev-date"
                      className="block text-xs font-semibold text-[var(--txt)]"
                    >
                      Date souhaitée
                    </label>
                    <input
                      id="prop-ev-date"
                      type="datetime-local"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="prop-ev-loc"
                      className="block text-xs font-semibold text-[var(--txt)]"
                    >
                      Lieu envisagé
                    </label>
                    <input
                      id="prop-ev-loc"
                      type="text"
                      value={eventLocation}
                      onChange={(e) => setEventLocation(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="prop-ev-desc"
                    className="block text-xs font-semibold text-[var(--txt)]"
                  >
                    Format & besoins matériels
                  </label>
                  <textarea
                    id="prop-ev-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Public visé, intervenants, besoin vidéoprojecteur..."
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-sm text-[var(--txt)]"
                  />
                </div>
              </div>
            ) : null}

            {proposalType === "photo_upload" ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="prop-photo-url"
                    className="block text-xs font-semibold text-[var(--txt)]"
                  >
                    URL de la photo (ou lien dossier partagé)
                  </label>
                  <input
                    id="prop-photo-url"
                    type="url"
                    required
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="prop-photo-caption"
                    className="block text-xs font-semibold text-[var(--txt)]"
                  >
                    Légende & événement associé
                  </label>
                  <input
                    id="prop-photo-caption"
                    type="text"
                    required
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Atelier du 5 décembre à la Médiathèque"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--txt)]"
                  />
                </div>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 p-3 text-xs text-[var(--txt)]">
                  <input
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => setConsentConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    Je confirme avoir recueilli le consentement explicite des
                    personnes visibles sur cette image pour sa publication par l&apos;IFT.
                  </span>
                </label>
              </div>
            ) : null}

            {submitError ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/15 p-3 text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            {submittedProposal ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--palme)]/50 bg-[var(--palme)]/15 p-3 text-xs text-[#6EE7B7]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Proposition enregistrée (#{submittedProposal.id.slice(0, 8)}) en attente
                  de validation par l&apos;équipe IFT.
                </span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "Envoi en cours..." : "Envoyer la proposition"}</span>
            </button>
          </form>
        )}

        {/* Historique des propositions */}
        {canPropose ? (
          <div className="border-t border-[var(--line)] pt-4">
            <h3 className="m-0 mb-2 font-display text-sm font-bold text-[var(--txt)]">
              Propositions récentes pour {selectedCommunity?.name}
            </h3>
            {loadingProposals ? (
              <p className="m-0 text-xs text-[var(--mute)]">Chargement...</p>
            ) : proposals.length === 0 ? (
              <p className="m-0 text-xs text-[var(--mute)]">
                Aucune proposition soumise pour cette communauté pour le moment.
              </p>
            ) : (
              <ul className="m-0 list-none space-y-2 p-0 text-xs">
                {proposals.slice(0, 5).map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 px-3 py-2"
                  >
                    <span className="font-medium text-[var(--txt)]">
                      {p.proposalType === "profile_update"
                        ? "Mise à jour fiche"
                        : p.proposalType === "new_event"
                          ? "Nouvel événement"
                          : "Photo soumise"}
                    </span>
                    <span className="rounded-full border border-[var(--line)] px-2 py-0.5 text-[0.7rem] text-[var(--mute)]">
                      {p.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
