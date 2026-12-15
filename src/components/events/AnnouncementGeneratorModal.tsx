"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import type {
  AnnouncementBundle,
  AnnouncementLength,
  AnnouncementTone,
} from "@/lib/services/announcement-generator";
import type { EventItem } from "@/types/domain";

type ChannelTab = "whatsapp" | "social" | "email" | "poster";

export interface AnnouncementGeneratorModalProps {
  event: EventItem | null;
  onClose: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let cursorY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : (words[i] ?? "");
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line, x, cursorY);
      line = words[i] ?? "";
      cursorY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

export function AnnouncementGeneratorModal({
  event,
  onClose,
}: AnnouncementGeneratorModalProps) {
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [tone, setTone] = useState<AnnouncementTone>("youth");
  const [length, setLength] = useState<AnnouncementLength>("medium");
  const [tab, setTab] = useState<ChannelTab>("whatsapp");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bundle, setBundle] = useState<AnnouncementBundle | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadAnnouncements = useCallback(
    async (targetEvent: EventItem, nextTone: AnnouncementTone, nextLength: AnnouncementLength) => {
      setStatus("loading");
      setErrorMessage(null);
      try {
        const res = await fetch(`/api/events/${encodeURIComponent(targetEvent.id)}/announcements`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tone: nextTone, length: nextLength }),
        });
        const data = (await res.json().catch(() => null)) as {
          announcements?: AnnouncementBundle;
          error?: { message?: string };
        } | null;

        if (!res.ok || !data?.announcements) {
          setStatus("error");
          setErrorMessage(
            data?.error?.message ?? "Impossible de générer les annonces pour cet événement.",
          );
          return;
        }
        setBundle(data.announcements);
        setStatus("success");
      } catch {
        setStatus("error");
        setErrorMessage("Erreur réseau lors de la génération des annonces.");
      }
    },
    [],
  );

  useEffect(() => {
    if (!event) return undefined;
    const timer = window.setTimeout(() => {
      void loadAnnouncements(event, tone, length);
    }, 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [event, length, loadAnnouncements, onClose, tone]);

  // Dessin de l'affiche PNG sur <canvas>
  useEffect(() => {
    if (tab !== "poster" || !bundle || !canvasRef.current) return;
    let active = true;

    const renderPoster = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 900;
      const H = 1200;
      canvas.width = W;
      canvas.height = H;

      const { posterData } = bundle;
      const accent = posterData.colorHex || "#2F6BFF";

      // Fond institutionnel IFT
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#0B1F4B");
      grad.addColorStop(1, "#16327A");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Liseré couleur communauté
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, W, 18);

      // Halo graphique discret
      ctx.beginPath();
      ctx.arc(W - 90, 180, 210, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(47, 107, 255, 0.16)";
      ctx.fill();

      // Badge IFT + Communauté
      ctx.fillStyle = "#2F6BFF";
      ctx.fillRect(64, 72, 74, 74);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 24px Sora, system-ui, sans-serif";
      ctx.fillText("IFT", 80, 118);

      ctx.font = "700 22px Inter, system-ui, sans-serif";
      ctx.fillStyle = "#AEBBDD";
      ctx.fillText("INSTITUT FRANÇAIS DU TOGO · LOMÉ", 156, 102);

      // Badge communauté pill
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(156, 118, Math.min(480, ctx.measureText(posterData.communityName).width + 44), 38, 19);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 18px Inter, system-ui, sans-serif";
      ctx.fillText(posterData.communityName, 178, 143);

      // Titre événement
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 56px Sora, system-ui, sans-serif";
      const afterTitleY = wrapCanvasText(ctx, posterData.title, 64, 290, W - 128, 68);

      // Domaine
      ctx.fillStyle = "#AEBBDD";
      ctx.font = "600 24px Inter, system-ui, sans-serif";
      ctx.fillText(`Domaine : ${posterData.domainLabel}`, 64, afterTitleY + 24);

      // Carte infos date & lieu
      const boxY = Math.max(560, afterTitleY + 80);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(64, boxY, W - 128, 220, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#6EA0FF";
      ctx.font = "700 20px Inter, system-ui, sans-serif";
      ctx.fillText("DATE & HEURE", 96, boxY + 54);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 28px Sora, system-ui, sans-serif";
      ctx.fillText(posterData.dateFormatted, 96, boxY + 94);

      ctx.fillStyle = "#6EA0FF";
      ctx.font = "700 20px Inter, system-ui, sans-serif";
      ctx.fillText("LIEU", 96, boxY + 148);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 26px Inter, system-ui, sans-serif";
      ctx.fillText(`${posterData.locationName} · ${posterData.neighborhood}`, 96, boxY + 186);

      // QR Code vers l'événement
      try {
        const qrDataUrl = await QRCode.toDataURL(posterData.registrationLink, {
          width: 220,
          margin: 2,
          color: { dark: "#0B1F4B", light: "#FFFFFF" },
        });
        if (!active) return;

        const img = new window.Image();
        img.onload = () => {
          if (!active) return;
          const qrX = 64;
          const qrY = H - 300;
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(qrX, qrY, 220, 220, 18);
          ctx.fill();
          ctx.drawImage(img, qrX + 10, qrY + 10, 200, 200);

          ctx.fillStyle = "#FFFFFF";
          ctx.font = "700 26px Sora, system-ui, sans-serif";
          ctx.fillText("Scannez pour vous inscrire", qrX + 250, qrY + 86);
          ctx.fillStyle = "#AEBBDD";
          ctx.font = "500 20px Inter, system-ui, sans-serif";
          wrapCanvasText(
            ctx,
            posterData.registrationLink,
            qrX + 250,
            qrY + 126,
            W - qrX - 310,
            28,
          );
          ctx.fillText("Portail Sankofa · IFT Lomé", qrX + 250, qrY + 202);
        };
        img.src = qrDataUrl;
      } catch {
        // Ignorer si QR indisponible
      }
    };

    void renderPoster();
    return () => {
      active = false;
    };
  }, [bundle, tab]);

  if (!event) return null;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast("Texte copié dans le presse-papiers.");
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast("Copie impossible sur ce navigateur.");
    }
  };

  const downloadPosterPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `affiche-${event.slug}.png`;
    a.click();
    toast("Affiche PNG téléchargée.");
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 pt-8 pb-10 backdrop-blur-xs sm:p-4 sm:pt-12"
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
        aria-label={`Générateur d'annonces pour ${event.title}`}
        className="w-full max-w-[700px] rounded-[22px] border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#7BA4FF]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Générateur d&apos;annonces multicanal</span>
            </div>
            <h2 className="m-0 mt-1 font-display text-lg font-extrabold text-white">
              {event.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le générateur d'annonces"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sélecteurs ton & longueur */}
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="ann-tone" className="block text-xs font-semibold text-[#AEBBDD]">
              Ton éditorial
            </label>
            <select
              id="ann-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value as AnnouncementTone)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
            >
              <option value="youth" className="bg-[#0B1F4B]">
                Jeune & accessible
              </option>
              <option value="institutional" className="bg-[#0B1F4B]">
                Institutionnel IFT
              </option>
              <option value="enthusiastic" className="bg-[#0B1F4B]">
                Enthousiaste & mobilisateur
              </option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="ann-length" className="block text-xs font-semibold text-[#AEBBDD]">
              Longueur du message
            </label>
            <select
              id="ann-length"
              value={length}
              onChange={(e) => setLength(e.target.value as AnnouncementLength)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
            >
              <option value="short" className="bg-[#0B1F4B]">
                Court (flash)
              </option>
              <option value="medium" className="bg-[#0B1F4B]">
                Moyen (standard)
              </option>
              <option value="long" className="bg-[#0B1F4B]">
                Complet (détaillé)
              </option>
            </select>
          </div>
        </div>

        {/* Onglets canaux */}
        <div
          className="mb-4 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Canal de diffusion"
        >
          {(
            [
              { id: "whatsapp", label: "WhatsApp", Icon: MessageCircle },
              { id: "social", label: "LinkedIn / Réseaux", Icon: Share2 },
              { id: "email", label: "Courriel", Icon: Mail },
              { id: "poster", label: "Affiche PNG", Icon: ImageIcon },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-white/15 bg-white/5 text-[#AEBBDD] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Contenu canal */}
        <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
          {status === "loading" ? (
            <div className="space-y-2.5" aria-busy="true">
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/15" />
              <div className="h-3.5 w-full animate-pulse rounded bg-white/10" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/10" />
            </div>
          ) : null}

          {status === "error" ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-2 text-[#F5B041]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadAnnouncements(event, tone, length)}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Réessayer</span>
              </button>
            </div>
          ) : null}

          {status === "success" && bundle ? (
            <>
              {tab === "whatsapp" ? (
                <div className="space-y-3">
                  <pre className="m-0 whitespace-pre-wrap font-sans text-sm leading-relaxed text-white">
                    {bundle.whatsapp}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyText("whatsapp", bundle.whatsapp)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
                  >
                    {copiedKey === "whatsapp" ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === "whatsapp" ? "Copié !" : "Copier pour WhatsApp"}
                    </span>
                  </button>
                </div>
              ) : null}

              {tab === "social" ? (
                <div className="space-y-3">
                  <pre className="m-0 whitespace-pre-wrap font-sans text-sm leading-relaxed text-white">
                    {bundle.social}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyText("social", bundle.social)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
                  >
                    {copiedKey === "social" ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === "social" ? "Copié !" : "Copier pour LinkedIn / X"}
                    </span>
                  </button>
                </div>
              ) : null}

              {tab === "email" ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs">
                    <span className="text-[#AEBBDD]">Objet : </span>
                    <strong className="text-white">{bundle.emailSubject}</strong>
                  </div>
                  <pre className="m-0 whitespace-pre-wrap font-sans text-sm leading-relaxed text-white">
                    {bundle.emailBody}
                  </pre>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        "email",
                        `Objet : ${bundle.emailSubject}\n\n${bundle.emailBody}`,
                      )
                    }
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
                  >
                    {copiedKey === "email" ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === "email" ? "Copié !" : "Copier l'invitation courriel"}
                    </span>
                  </button>
                </div>
              ) : null}

              {tab === "poster" ? (
                <div className="space-y-4">
                  <div className="flex justify-center overflow-hidden rounded-xl border border-white/15 bg-black/30 p-2">
                    <canvas
                      ref={canvasRef}
                      aria-label={`Aperçu affiche PNG pour ${event.title}`}
                      className="max-h-[420px] w-auto rounded-lg"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="m-0 text-xs text-[#AEBBDD]">
                      Format haute définition 900 × 1200 px avec QR code d&apos;inscription.
                    </p>
                    <button
                      type="button"
                      onClick={downloadPosterPng}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--palme)] px-4 text-xs font-semibold text-white hover:opacity-90"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Télécharger l&apos;affiche (PNG)</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </m.div>
    </div>
  );
}
