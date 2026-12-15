"use client";

import React, { useEffect, useState } from "react";
import { m } from "motion/react";
import { AlertTriangle, CalendarPlus, X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import type { Community, EventFormat, EventItem } from "@/types/domain";

export interface EventCreateModalProps {
  open: boolean;
  onClose: () => void;
  communities: Community[];
  onCreated: (event: EventItem) => void;
}

export function EventCreateModal({
  open,
  onClose,
  communities,
  onCreated,
}: EventCreateModalProps) {
  const { toast } = useToast();

  const [communityId, setCommunityId] = useState(communities[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [eventFormat, setEventFormat] = useState<EventFormat>("atelier");
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86_400_000);
    return `${d.toISOString().slice(0, 10)}T09:00`;
  });
  const [locationName, setLocationName] = useState("Médiathèque de l'IFT");
  const [neighborhood, setNeighborhood] = useState("Centre-ville (IFT)");
  const [capacity, setCapacity] = useState("60");
  const [expectedParticipants, setExpectedParticipants] = useState("45");
  const [description, setDescription] = useState("");
  const [checkinOpen, setCheckinOpen] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictDetected, setConflictDetected] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) return null;

  const submitEvent = async (forceRoomConflict: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const isoDate = new Date(eventDate).toISOString();
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communityId,
          title: title.trim(),
          description: description.trim(),
          eventFormat,
          eventDate: isoDate,
          locationName: locationName.trim(),
          neighborhood: neighborhood.trim() || "Centre-ville (IFT)",
          capacity: capacity ? Number(capacity) : null,
          expectedParticipants: expectedParticipants ? Number(expectedParticipants) : 0,
          checkinOpen,
          status: "planned",
          isPublic: true,
          forceRoomConflict,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        event?: EventItem;
        error?: { code?: string; message?: string };
      } | null;

      if (res.status === 409) {
        setConflictDetected(
          data?.error?.message ??
            "Un autre événement occupe déjà cette salle sur ce créneau.",
        );
        return;
      }

      if (!res.ok || !data?.event) {
        setErrorMessage(data?.error?.message ?? "Impossible de créer cet événement.");
        return;
      }

      setConflictDetected(null);
      setTitle("");
      setDescription("");
      toast("Événement créé et publié à l'agenda.");
      onCreated(data.event);
      onClose();
    } catch {
      setErrorMessage("Erreur réseau lors de la création.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 pt-8 pb-10 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <m.div
        initial={{ opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label="Créer un nouvel événement"
        className="w-full max-w-[620px] rounded-[22px] border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <CalendarPlus className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span>Nouvel événement IFT</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitEvent(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="ev-com" className="block text-xs font-semibold text-[#AEBBDD]">
                Communauté organisatrice
              </label>
              <select
                id="ev-com"
                value={communityId}
                onChange={(e) => setCommunityId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              >
                {communities.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0B1F4B]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="ev-format" className="block text-xs font-semibold text-[#AEBBDD]">
                Format
              </label>
              <select
                id="ev-format"
                value={eventFormat}
                onChange={(e) => setEventFormat(e.target.value as EventFormat)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              >
                <option value="atelier" className="bg-[#0B1F4B]">Atelier</option>
                <option value="hackathon" className="bg-[#0B1F4B]">Hackathon</option>
                <option value="panel" className="bg-[#0B1F4B]">Panel</option>
                <option value="cine_debat" className="bg-[#0B1F4B]">Ciné-débat</option>
                <option value="conference" className="bg-[#0B1F4B]">Conférence</option>
                <option value="autre" className="bg-[#0B1F4B]">Autre</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="ev-title" className="block text-xs font-semibold text-white">
              Titre de l&apos;événement
            </label>
            <input
              id="ev-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Atelier pratique RAG & souveraineté des données"
              className="min-h-[46px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="ev-date" className="block text-xs font-semibold text-white">
                Date et heure (Lomé)
              </label>
              <input
                id="ev-date"
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ev-loc" className="block text-xs font-semibold text-white">
                Salle / Lieu
              </label>
              <input
                id="ev-loc"
                type="text"
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="ev-neigh" className="block text-xs font-semibold text-[#AEBBDD]">
                Quartier
              </label>
              <input
                id="ev-neigh"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ev-cap" className="block text-xs font-semibold text-[#AEBBDD]">
                Capacité max
              </label>
              <input
                id="ev-cap"
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ev-exp" className="block text-xs font-semibold text-[#AEBBDD]">
                Attendus
              </label>
              <input
                id="ev-exp"
                type="number"
                min={0}
                value={expectedParticipants}
                onChange={(e) => setExpectedParticipants(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="ev-desc" className="block text-xs font-semibold text-[#AEBBDD]">
              Description
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/10 p-3 text-sm text-white"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-white">
            <input
              type="checkbox"
              checked={checkinOpen}
              onChange={(e) => setCheckinOpen(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Ouvrir le check-in QR terrain dès la création</span>
          </label>

          {conflictDetected ? (
            <div className="space-y-2.5 rounded-2xl border border-[var(--orange)]/60 bg-[var(--orange)]/15 p-3.5 text-xs text-[#FDE68A]">
              <div className="flex items-start gap-2 font-semibold">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{conflictDetected}</span>
              </div>
              <p className="m-0 opacity-90">
                Changez d&apos;horaire/salle ci-dessus ou forcez la réservation si les espaces sont partagés.
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitEvent(true)}
                className="inline-flex min-h-[42px] cursor-pointer items-center rounded-xl bg-[var(--orange)] px-3.5 font-semibold text-white"
              >
                Confirmer malgré le conflit de salle
              </button>
            </div>
          ) : null}

          {errorMessage ? (
            <p className="m-0 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/20 p-3 text-xs text-[#FCA5A5]">
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
          >
            {submitting ? "Création en cours..." : "Créer l'événement"}
          </button>
        </form>
      </m.div>
    </div>
  );
}
