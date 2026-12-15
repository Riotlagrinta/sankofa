"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { m } from "motion/react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  Save,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import type {
  AICaptureDraft,
  Community,
  EventItem,
  EventReport,
  ReportSourceType,
} from "@/types/domain";

export interface TerrainCaptureModalProps {
  open: boolean;
  onClose: () => void;
  events: EventItem[];
  communities: Community[];
  reports: EventReport[];
  initialEventId?: string | null;
  actorName: string;
  isAdmin: boolean;
  onSaved: (report: EventReport) => void;
}

type InputMode = "text" | "voice" | "photo";

export function TerrainCaptureModal({
  open,
  onClose,
  events,
  communities,
  reports,
  initialEventId,
  actorName,
  isAdmin,
  onSaved,
}: TerrainCaptureModalProps) {
  const { toast } = useToast();

  const defaultEventId = useMemo(() => {
    if (initialEventId && events.some((e) => e.id === initialEventId)) {
      return initialEventId;
    }
    const reportedIds = new Set(reports.map((r) => r.eventId));
    const missing = events.find((e) => e.status === "completed" && !reportedIds.has(e.id));
    return missing?.id ?? events[0]?.id ?? "";
  }, [events, initialEventId, reports]);

  const [selectedEventId, setSelectedEventId] = useState("");
  const eventId =
    selectedEventId && events.some((e) => e.id === selectedEventId)
      ? selectedEventId
      : defaultEventId;
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [notes, setNotes] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);

  // Audio MediaRecorder
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);

  // Capture IA + Brouillon éditable
  const [structuring, setStructuring] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<ReportSourceType>("text");

  const [summary, setSummary] = useState("");
  const [highlightsText, setHighlightsText] = useState("");
  const [difficultiesText, setDifficultiesText] = useState("");
  const [recommendationsText, setRecommendationsText] = useState("");
  const [lessonsLearned, setLessonsLearned] = useState("");
  const [nextActionsText, setNextActionsText] = useState("");

  const [registered, setRegistered] = useState("");
  const [actualParticipants, setActualParticipants] = useState("");
  const [youth1530, setYouth1530] = useState("");
  const [womenCount, setWomenCount] = useState("");
  const [confidenceNote, setConfidenceNote] = useState<string | null>(null);

  const [savingMode, setSavingMode] = useState<"draft" | "validate" | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) return null;

  const communityMap = new Map(communities.map((c) => [c.id, c]));

  const startVoiceRecording = async () => {
    setVoiceMessage(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceMessage(
        "Microphone non supporté par ce navigateur. Saisissez ou collez vos notes directement.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size === 0) return;

        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("audio", new File([blob], "note-terrain.webm", { type: "audio/webm" }));
          const res = await fetch("/api/ai/transcribe", {
            method: "POST",
            body: fd,
          });
          const data = (await res.json().catch(() => null)) as {
            text?: string;
            fallbackRequired?: boolean;
            message?: string;
            error?: { message?: string };
          } | null;

          if (!res.ok) {
            setVoiceMessage(
              data?.error?.message ?? "Erreur lors de la transcription audio.",
            );
            return;
          }

          if (data?.fallbackRequired || !data?.text) {
            setVoiceMessage(
              data?.message ??
                "Transcription automatique indisponible : utilisez la dictée clavier ou collez vos notes.",
            );
            return;
          }

          setNotes((prev) => (prev ? `${prev}\n${data.text}` : data.text ?? ""));
          setSourceType("voice");
          toast("Note vocale transcrite !");
        } catch {
          setVoiceMessage("Erreur réseau pendant la transcription vocale.");
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      setVoiceMessage(
        "Accès au microphone refusé. Autorisez le micro ou collez vos notes en mode texte.",
      );
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setCaptureError("Image trop lourde (maximum 4 Mo).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
        setImageName(file.name);
        setSourceType("photo");
        setCaptureError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStructureWithAi = async () => {
    if (!eventId || structuring) return;
    setCaptureError(null);
    setStructuring(true);

    try {
      const res = await fetch("/api/ai/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          sourceType: inputMode,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...(inputMode === "photo" && imageDataUrl ? { imageDataUrl } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        draft?: AICaptureDraft;
        model?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.draft) {
        setCaptureError(
          data?.error?.message ?? "Impossible de structurer ces notes pour le moment.",
        );
        return;
      }

      const d = data.draft;
      setSummary(d.summary);
      setHighlightsText(d.highlights.join("\n"));
      setDifficultiesText(d.difficulties.join("\n"));
      setRecommendationsText(d.recommendations.join("\n"));
      setLessonsLearned(d.lessonsLearned);
      setNextActionsText(d.nextActions.join("\n"));
      setRegistered(
        d.detectedMetrics.registered !== undefined
          ? String(d.detectedMetrics.registered)
          : "",
      );
      setActualParticipants(
        d.detectedMetrics.actualParticipants !== undefined
          ? String(d.detectedMetrics.actualParticipants)
          : "",
      );
      setYouth1530(
        d.detectedMetrics.youth1530 !== undefined
          ? String(d.detectedMetrics.youth1530)
          : "",
      );
      setWomenCount(
        d.detectedMetrics.womenCount !== undefined
          ? String(d.detectedMetrics.womenCount)
          : "",
      );
      setConfidenceNote(d.confidenceNote);
      setAiModel(data.model ?? "IA Sankofa");
      setSourceType(inputMode);
      toast("Brouillon structuré par l'IA. Vérifiez les 4 chiffres avant validation.");
    } catch {
      setCaptureError("Connexion indisponible pendant la structuration IA.");
    } finally {
      setStructuring(false);
    }
  };

  const parseLines = (text: string): string[] =>
    text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

  const parseOptionalInt = (val: string): number | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const n = Number.parseInt(trimmed, 10);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };

  const handleSaveReport = async (andValidate: boolean) => {
    if (!isAdmin || !eventId || savingMode) return;
    if (summary.trim().length < 10) {
      setCaptureError("Le résumé doit contenir au moins 10 caractères.");
      return;
    }

    setCaptureError(null);
    setSavingMode(andValidate ? "validate" : "draft");

    const detectedMetrics = {
      ...(parseOptionalInt(registered) !== undefined
        ? { registered: parseOptionalInt(registered) }
        : {}),
      ...(parseOptionalInt(actualParticipants) !== undefined
        ? { actualParticipants: parseOptionalInt(actualParticipants) }
        : {}),
      ...(parseOptionalInt(youth1530) !== undefined
        ? { youth1530: parseOptionalInt(youth1530) }
        : {}),
      ...(parseOptionalInt(womenCount) !== undefined
        ? { womenCount: parseOptionalInt(womenCount) }
        : {}),
    };

    try {
      const upsertRes = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          summary: summary.trim(),
          highlights: parseLines(highlightsText),
          difficulties: parseLines(difficultiesText),
          recommendations: parseLines(recommendationsText),
          lessonsLearned: lessonsLearned.trim(),
          nextActions: parseLines(nextActionsText),
          detectedMetrics,
          sourceType,
          aiGenerated: Boolean(aiModel),
          aiModel,
          status: "draft",
        }),
      });
      const upsertData = (await upsertRes.json().catch(() => null)) as {
        report?: EventReport;
        error?: { message?: string };
      } | null;

      if (!upsertRes.ok || !upsertData?.report) {
        setCaptureError(
          upsertData?.error?.message ?? "Erreur lors de l'enregistrement du compte rendu.",
        );
        return;
      }

      if (!andValidate) {
        toast("Brouillon enregistré.");
        onSaved(upsertData.report);
        onClose();
        return;
      }

      const valRes = await fetch(
        `/api/reports/${encodeURIComponent(upsertData.report.id)}/validate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            publishPublic: true,
            summary: summary.trim(),
            highlights: parseLines(highlightsText),
            difficulties: parseLines(difficultiesText),
            recommendations: parseLines(recommendationsText),
            lessonsLearned: lessonsLearned.trim(),
            nextActions: parseLines(nextActionsText),
            detectedMetrics,
          }),
        },
      );
      const valData = (await valRes.json().catch(() => null)) as {
        report?: EventReport;
        notionSynced?: boolean;
        error?: { message?: string };
      } | null;

      if (!valRes.ok || !valData?.report) {
        setCaptureError(
          valData?.error?.message ?? "Brouillon enregistré, mais validation échouée.",
        );
        return;
      }

      toast(
        valData.notionSynced
          ? `Compte rendu validé par ${actorName} et poussé vers Notion.`
          : `Compte rendu validé par ${actorName}.`,
      );
      onSaved(valData.report);
      onClose();
    } catch {
      setCaptureError("Erreur réseau lors de la sauvegarde.");
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 pt-6 pb-10 backdrop-blur-xs sm:p-4 sm:pt-10"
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
        aria-label="Capture terrain en 2 minutes"
        className="w-full max-w-[760px] rounded-[22px] border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-display text-xs font-bold text-[#7BA4FF]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Capture terrain · 2 minutes</span>
            </div>
            <h2 className="m-0 mt-1 font-display text-xl font-extrabold text-white">
              Transformer vos notes en compte rendu validé
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la capture terrain"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sélection événement */}
        <div className="mb-4 space-y-1">
          <label htmlFor="cap-event" className="block text-xs font-semibold text-[#AEBBDD]">
            Événement concerné
          </label>
          <select
            id="cap-event"
            value={eventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
          >
            {events.map((ev) => {
              const com = communityMap.get(ev.communityId);
              return (
                <option key={ev.id} value={ev.id} className="bg-[#0B1F4B]">
                  {ev.title} ({com?.name ?? "IFT"} · {ev.eventDate.slice(0, 10)})
                </option>
              );
            })}
          </select>
        </div>

        {/* 3 modes de saisie terrain */}
        <div
          className="mb-3 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Mode de saisie terrain"
        >
          {(
            [
              { id: "text", label: "Coller des notes", Icon: FileText },
              { id: "voice", label: "Dicter vocal", Icon: Mic },
              { id: "photo", label: "Photo manuscrite", Icon: Camera },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={inputMode === id}
              onClick={() => setInputMode(id)}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors ${
                inputMode === id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-white/15 bg-white/5 text-[#AEBBDD] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {inputMode === "voice" ? (
          <div className="mb-3 space-y-2 rounded-2xl border border-white/15 bg-white/5 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="m-0 text-xs text-[#AEBBDD]">
                Enregistrez un mémo audio (Groq Whisper) pour remplir les notes ci-dessous.
              </p>
              {recording ? (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--alert)] px-4 text-xs font-semibold text-white"
                >
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  <span>Arrêter et transcrire</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={transcribing}
                  onClick={() => void startVoiceRecording()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--palme)] px-4 text-xs font-semibold text-white disabled:opacity-60"
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>{transcribing ? "Transcription..." : "Démarrer la dictée"}</span>
                </button>
              )}
            </div>
            {voiceMessage ? (
              <p className="m-0 text-xs text-[#FCD34D]">{voiceMessage}</p>
            ) : null}
          </div>
        ) : null}

        {inputMode === "photo" ? (
          <div className="mb-3 space-y-2 rounded-2xl border border-white/15 bg-white/5 p-3.5">
            <label
              htmlFor="cap-photo"
              className="block text-xs font-semibold text-white"
            >
              Importer une photo de feuille d&apos;émargement ou de notes manuscrites
            </label>
            <input
              id="cap-photo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePhotoChange}
              className="block w-full text-xs text-[#AEBBDD] file:mr-3 file:min-h-[40px] file:cursor-pointer file:rounded-lg file:border-0 file:bg-[var(--accent)] file:px-3 file:text-xs file:font-semibold file:text-white"
            />
            {imageName ? (
              <p className="m-0 text-xs text-[#6EE7B7]">Image prête : {imageName}</p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2">
          <label htmlFor="cap-notes" className="block text-xs font-semibold text-[#AEBBDD]">
            Notes brutes de terrain
          </label>
          <textarea
            id="cap-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex. 42 inscrits, 36 présents dont 24 jeunes 15-30 ans et 14 femmes. Très bonne participation à la Médiathèque, petit souci de vidéoprojecteur au début..."
            className="w-full rounded-xl border border-white/15 bg-white/10 p-3 text-sm text-white placeholder:text-[#AEBBDD]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#AEBBDD]">
              L&apos;IA extrait le brouillon structuré et repère les chiffres clés.
            </span>
            <button
              type="button"
              disabled={structuring || (!notes.trim() && !(inputMode === "photo" && imageDataUrl))}
              onClick={() => void handleStructureWithAi()}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{structuring ? "Structuration..." : "Structurer avec l'IA"}</span>
            </button>
          </div>
        </div>

        {captureError ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--alert)]/50 bg-[var(--alert)]/20 p-3 text-xs text-[#FCA5A5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{captureError}</span>
          </div>
        ) : null}

        {/* Brouillon structuré + 4 chiffres surlignés */}
        <div className="mt-5 space-y-4 border-t border-white/15 pt-4">
          {confidenceNote ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--palme)]/40 bg-[var(--palme)]/15 p-3 text-xs text-[#6EE7B7]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Généré avec {aiModel ?? "IA"} :</strong> {confidenceNote}
              </span>
            </div>
          ) : null}

          {/* Les 4 chiffres détectés surlignés */}
          <div className="rounded-2xl border border-[var(--gold)]/45 bg-[var(--gold)]/10 p-3.5">
            <p className="m-0 mb-2.5 text-xs font-bold text-[#FDE68A]">
              4 chiffres détectés à vérifier avant validation humaine :
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="space-y-1 text-xs">
                <span className="block text-[#FDE68A]">Inscrits</span>
                <input
                  type="number"
                  min={0}
                  value={registered}
                  onChange={(e) => setRegistered(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--gold)]/50 bg-black/30 px-2.5 font-display font-bold text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block text-[#FDE68A]">Présents réels</span>
                <input
                  type="number"
                  min={0}
                  value={actualParticipants}
                  onChange={(e) => setActualParticipants(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--gold)]/50 bg-black/30 px-2.5 font-display font-bold text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block text-[#FDE68A]">Jeunes 15–30 ans</span>
                <input
                  type="number"
                  min={0}
                  value={youth1530}
                  onChange={(e) => setYouth1530(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--gold)]/50 bg-black/30 px-2.5 font-display font-bold text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block text-[#FDE68A]">Femmes</span>
                <input
                  type="number"
                  min={0}
                  value={womenCount}
                  onChange={(e) => setWomenCount(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--gold)]/50 bg-black/30 px-2.5 font-display font-bold text-white"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="cap-summary" className="block text-xs font-semibold text-white">
              Résumé exécutif (obligatoire)
            </label>
            <textarea
              id="cap-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Synthèse claire de l'événement..."
              className="w-full rounded-xl border border-white/15 bg-white/10 p-3 text-sm text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="cap-hl" className="block text-xs font-semibold text-[#AEBBDD]">
                Points forts (1 par ligne)
              </label>
              <textarea
                id="cap-hl"
                rows={3}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/10 p-2.5 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cap-diff" className="block text-xs font-semibold text-[#AEBBDD]">
                Difficultés rencontrées (1 par ligne)
              </label>
              <textarea
                id="cap-diff"
                rows={3}
                value={difficultiesText}
                onChange={(e) => setDifficultiesText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/10 p-2.5 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cap-rec" className="block text-xs font-semibold text-[#AEBBDD]">
                Recommandations (1 par ligne)
              </label>
              <textarea
                id="cap-rec"
                rows={3}
                value={recommendationsText}
                onChange={(e) => setRecommendationsText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/10 p-2.5 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cap-next" className="block text-xs font-semibold text-[#AEBBDD]">
                Prochaines actions (1 par ligne)
              </label>
              <textarea
                id="cap-next"
                rows={3}
                value={nextActionsText}
                onChange={(e) => setNextActionsText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/10 p-2.5 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="cap-lessons" className="block text-xs font-semibold text-[#AEBBDD]">
              Leçons apprises
            </label>
            <input
              id="cap-lessons"
              type="text"
              value={lessonsLearned}
              onChange={(e) => setLessonsLearned(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white"
            />
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-[#AEBBDD]">
                Mention archivée : « généré avec l&apos;IA, validé par {actorName} »
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingMode !== null}
                  onClick={() => void handleSaveReport(false)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {savingMode === "draft" ? "Enregistrement..." : "Enregistrer brouillon"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={savingMode !== null}
                  onClick={() => void handleSaveReport(true)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--palme)] px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {savingMode === "validate"
                      ? "Validation & Notion..."
                      : "Valider et pousser vers Notion"}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <p className="m-0 rounded-xl border border-white/15 bg-white/5 p-3 text-xs text-[#AEBBDD]">
              Mode Direction (lecture seule) : la validation finale d&apos;un compte rendu est réservée à l&apos;administrateur IFT.
            </p>
          )}
        </div>
      </m.div>
    </div>
  );
}
